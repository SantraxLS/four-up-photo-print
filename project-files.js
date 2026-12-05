'use strict';

const projectSignature = new TextEncoder().encode('FOURUP\n');
const projectHeaderSize = projectSignature.length + 4;
const maxManifestSize = 32 * 1024 * 1024;
const maxPhotoZoom = 8;

class ProjectFileError extends Error {}

function requireProject(condition, message = 'The project file is incomplete or invalid.') {
  if (!condition) throw new ProjectFileError(message);
}

function packProjectFile(manifest, sources) {
  const contents = new TextEncoder().encode(JSON.stringify({ version: 1, ...manifest }));
  requireProject(contents.byteLength <= maxManifestSize, 'The project has too many photos to save together.');
  const header = new Uint8Array(projectHeaderSize);
  header.set(projectSignature);
  new DataView(header.buffer).setUint32(projectSignature.length, contents.byteLength, true);
  return new Blob([header, contents, ...sources], { type: 'application/octet-stream' });
}

async function readProjectFile(file, formats) {
  const header = new Uint8Array(await file.slice(0, projectHeaderSize).arrayBuffer());
  requireProject(header.length === projectHeaderSize && projectSignature.every((byte, index) => byte === header[index]),
    'Choose a .fourup project saved by Four-up Photo Print.');
  const length = new DataView(header.buffer).getUint32(projectSignature.length, true);
  const payload = projectHeaderSize + length;
  requireProject(length > 0 && length <= maxManifestSize && payload <= file.size);
  const manifest = JSON.parse(await file.slice(projectHeaderSize, payload).text());
  requireProject(Array.isArray(manifest?.photos));
  let offset = payload;
  const sources = manifest.photos.map(({ name, bytes, type, lastModified }) => {
    requireProject(typeof name === 'string' && name.length > 0 && Number.isSafeInteger(bytes) && bytes >= 0
      && bytes <= file.size - offset && typeof type === 'string' && Number.isFinite(lastModified));
    const source = new File([file.slice(offset, offset + bytes)], name, { type, lastModified });
    offset += bytes;
    return source;
  });
  requireProject(offset === file.size);
  return restoreProjectManifest(manifest, sources, formats);
}

function restoreProjectManifest(manifest, sources, formats) {
  requireProject(manifest?.version === 1, 'This project version is unsupported. Try a newer copy of the app.');
  const { settings, view, photos } = manifest;
  validateProjectSettings(settings, formats);
  requireProject(Array.isArray(photos) && photos.length === sources.length);
  const instances = photos.map((descriptor, index) => {
    const file = sources[index];
    requireProject(file instanceof File && typeof descriptor?.name === 'string' && descriptor.name === file.name);
    return projectPhoto(descriptor, file);
  });

  const used = new Set();
  function resolveGroup(references, length) {
    requireProject(Array.isArray(references) && references.length === length);
    return references.map((reference) => {
      if (reference === null) return null;
      requireProject(Number.isInteger(reference) && instances[reference] && !used.has(reference));
      used.add(reference);
      return instances[reference];
    });
  }
  const manual = resolveGroup(manifest.manual, 4);
  const sourceBatch = manifest.batch;
  let batch = null;
  if (sourceBatch !== null) {
    requireProject(typeof sourceBatch?.name === 'string' && Array.isArray(sourceBatch.groups) && sourceBatch.groups.length > 0);
    const { name, groups, layouts, sizes } = sourceBatch;
    batch = { name, directory: null, chooseOutput: true };
    if (layouts !== undefined) {
      requireProject(Array.isArray(layouts) && Array.isArray(sizes)
        && layouts.length === groups.length && sizes.length === groups.length);
      batch.layouts = layouts.map(validateProjectLayout);
      batch.sizes = sizes.map((choice) => {
        const format = formats.find((option) => option.choice === choice);
        requireProject(format);
        return format;
      });
    }
    batch.groups = groups.map((group, index) => resolveGroup(group, batch.layouts?.[index].length ?? 4));
  }
  requireProject(used.size === instances.length);
  requireProject(view && Number.isInteger(view.group) && view.group >= 0 && view.group < (batch?.groups.length ?? 1)
    && typeof view.review === 'boolean' && typeof view.actualSize === 'boolean' && typeof view.printActualSize === 'boolean');
  const group = batch?.groups[view.group] ?? manual;
  requireProject(view.photo === null || (Number.isInteger(view.photo) && group[view.photo]));
  return { manual, batch, settings, view, instances };
}

function projectPhoto({ turns, units, crop, cropX, cropY, zoom, takenAt, shape }, file) {
  requireProject(turns === null || (Number.isInteger(turns) && turns >= 0 && turns <= 3));
  requireProject(slotsByPriority.has(units) && typeof crop === 'boolean'
    && [cropX, cropY].every((position) => Number.isFinite(position) && Math.abs(position) <= 100)
    && Number.isFinite(zoom) && zoom >= 1 && zoom <= maxPhotoZoom);
  requireProject(takenAt === undefined || takenAt === null || Number.isFinite(takenAt));
  requireProject(shape === undefined || shape === null
    || [shape.naturalWidth, shape.naturalHeight].every((dimension) => Number.isInteger(dimension) && dimension > 0));
  return { file, name: file.name, turns, units, crop, cropX, cropY, zoom, takenAt, shape };
}

function validateProjectLayout(layout) {
  requireProject(Array.isArray(layout) && layout.length > 0 && layout.length <= 8);
  let occupied = 0;
  const slots = layout.map(({ units, row, column, rows, columns }) => {
    const candidate = slotsByPriority.get(units)?.find(({ slot }) => slot.row === row && slot.column === column
      && slot.rows === rows && slot.columns === columns);
    requireProject(candidate && !(candidate.mask & occupied));
    occupied |= candidate.mask;
    return candidate.slot;
  });
  requireProject(occupied === 255);
  return slots;
}

function validateProjectSettings(settings, formats) {
  requireProject(settings && (settings.size === 'custom' || formats.some(({ choice }) => choice === settings.size))
    && [settings.width, settings.height].every((dimension) => Number.isFinite(dimension) && dimension >= 5 && dimension <= 40)
    && Number.isFinite(settings.gap) && settings.gap >= 0 && settings.gap <= 30
    && ['frame', 'cross'].includes(settings.border) && ['taken', 'name'].includes(settings.order)
    && typeof settings.keepOrder === 'boolean' && typeof settings.separate === 'boolean');
}
