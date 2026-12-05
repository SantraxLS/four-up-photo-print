'use strict';

class AutosaveConflictError extends Error {}

function openAutosaveDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('four-up-photo-print', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('workspace');
      request.result.createObjectStore('photos');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Autosave is blocked by another tab.'));
  });
}

function readAutosave(database) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['workspace', 'photos'], 'readonly');
    const lookup = transaction.objectStore('workspace').get('current');
    const files = [];
    let hasBuffers = false;
    lookup.onsuccess = () => {
      lookup.result?.keys.forEach((key, index) => {
        const request = transaction.objectStore('photos').get(key);
        request.onsuccess = () => {
          const stored = request.result;
          if (stored?.bytes instanceof ArrayBuffer) {
            hasBuffers = true;
            files[index] = new File([stored.bytes], stored.name, { type: stored.type, lastModified: stored.lastModified });
          } else {
            files[index] = stored;
          }
        };
      });
    };
    transaction.oncomplete = () => resolve({ record: lookup.result, files, hasBuffers });
    transaction.onabort = () => reject(transaction.error);
  });
}

function writeAutosave(database, expectedRevision, record, newSources) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(['workspace', 'photos'], 'readwrite');
    const workspace = transaction.objectStore('workspace');
    const photos = transaction.objectStore('photos');
    const lookup = workspace.get('current');
    let failure;
    lookup.onsuccess = () => {
      const previous = lookup.result;
      if ((previous?.revision ?? 0) !== expectedRevision) {
        failure = new AutosaveConflictError();
        transaction.abort();
        return;
      }
      try {
        for (const [key, file] of newSources) photos.put(file, key);
        const current = new Set(record.keys);
        for (const key of previous?.keys ?? []) {
          if (!current.has(key)) photos.delete(key);
        }
        workspace.put(record, 'current');
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(failure ?? transaction.error);
  });
}

function changeAutosavePhotos(database, change) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('photos', 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    change(transaction.objectStore('photos'));
  });
}

async function writeBufferedAutosave(database, expectedRevision, record, sources) {
  // Some browser builds can store bytes but cannot prepare Blob data in IndexedDB.
  // Stage one photo at a time, then publish the workspace only after all are present.
  const staged = [];
  try {
    for (const [key, file] of sources) {
      const { name, type, lastModified } = file;
      const bytes = await file.arrayBuffer();
      await changeAutosavePhotos(database, (photos) => photos.put({ bytes, name, type, lastModified }, key));
      staged.push(key);
    }
    await writeAutosave(database, expectedRevision, record, []);
  } catch (error) {
    if (staged.length) {
      await changeAutosavePhotos(database, (photos) => {
        for (const key of staged) photos.delete(key);
      }).catch(() => {});
    }
    throw error;
  }
}

function createAutosave({ capture, restore, isBusy, notify }) {
  const photoKeys = new WeakMap();
  let database;
  let revision = 0;
  let savedKeys = new Set();
  let savedState;
  let savedDirectory;
  let ready = false;
  let running = false;
  let pending = false;
  let timer;
  let useBuffers = false;

  function beforeUnload(event) {
    if (!pending && !running) return;
    if (pending && !running) void flush();
    if (!pending && !running) return;
    event.preventDefault();
    event.returnValue = true;
  }

  function protectPendingSave() {
    if (pending || running) window.addEventListener('beforeunload', beforeUnload);
    else window.removeEventListener('beforeunload', beforeUnload);
  }

  function snapshot() {
    const { entries, manifest, directory } = capture();
    const keys = entries.map((photo) => {
      if (!photoKeys.has(photo)) {
        const bytes = crypto.getRandomValues(new Uint32Array(4));
        photoKeys.set(photo, Array.from(bytes, (word) => word.toString(16).padStart(8, '0')).join(''));
      }
      return photoKeys.get(photo);
    });
    return { entries, manifest, keys, directory, state: JSON.stringify([manifest, keys]) };
  }

  async function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (!ready || !pending || running || isBusy()) return;
    pending = false;
    const { entries, manifest, keys, directory, state } = snapshot();
    if (state === savedState && directory === savedDirectory) {
      protectPendingSave();
      return;
    }

    running = true;
    notify('Autosaving…');
    try {
      const missing = keys.flatMap((key, index) => savedKeys.has(key) ? [] : [{ key, photo: entries[index] }]);
      const sources = [];
      for (let index = 0; index < missing.length; index += 8) {
        sources.push(...await Promise.all(missing.slice(index, index + 8).map(async ({ key, photo }) =>
          [key, photo.file ?? await photo.handle.getFile()]
        )));
      }
      const record = { revision: revision + 1, manifest, keys, directory };
      const write = () => useBuffers && sources.length
        ? writeBufferedAutosave(database, revision, record, sources)
        : writeAutosave(database, revision, record, sources);
      while (true) {
        try {
          await write();
          break;
        } catch (error) {
          if (error?.name === 'DataCloneError' && record.directory) {
            record.directory = null;
          } else if (error?.name === 'UnknownError' && sources.length && !useBuffers) {
            useBuffers = true;
          } else {
            throw error;
          }
        }
      }
      revision = record.revision;
      savedKeys = new Set(keys);
      savedState = state;
      savedDirectory = directory;
      notify('Autosaved on this device.');
    } catch (error) {
      if (error instanceof AutosaveConflictError) {
        ready = false;
        pending = false;
        notify('Another tab saved newer work. Save a .fourup backup or reload.');
      } else {
        notify('Autosave could not finish. Save a .fourup backup.');
      }
    } finally {
      running = false;
      protectPendingSave();
      if (pending) void flush();
    }
  }

  function schedule(delay = 0) {
    if (!ready || isBusy()) return;
    pending = true;
    protectPendingSave();
    if (delay && timer !== undefined) return;
    clearTimeout(timer);
    if (delay) timer = setTimeout(flush, delay);
    else void flush();
  }

  async function initialize() {
    try {
      database = await openAutosaveDatabase();
      database.onversionchange = () => {
        database.close();
        ready = false;
        pending = false;
        protectPendingSave();
        notify('Reload to resume autosave.');
      };
      const { record, files, hasBuffers } = await readAutosave(database);
      useBuffers = hasBuffers;
      if (record) {
        const photos = await restore(record, files);
        photos.forEach((photo, index) => photoKeys.set(photo, record.keys[index]));
        revision = record.revision;
        savedKeys = new Set(record.keys);
      }
      const baseline = snapshot();
      savedState = baseline.state;
      savedDirectory = baseline.directory;
      ready = true;
      notify(record ? 'Previous work restored.' : 'Autosave on this device.');
    } catch {
      notify('Autosave unavailable. Save a .fourup backup.');
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && pending) void flush();
  });
  return { initialize, schedule };
}
