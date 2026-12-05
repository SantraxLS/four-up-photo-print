'use strict';

function captureTimestamp(value, offset, subseconds) {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== 'string') return NaN;
  const date = value.trim();
  const exifDate = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(date);
  if (!exifDate) return Date.parse(date);
  const [, year, month, day, hour, minute, second] = exifDate;
  const fraction = /^\d+$/.test(subseconds ?? '') ? '.' + String(subseconds).slice(0, 3) : '';
  const zone = typeof offset === 'string' && /^[+-]\d{2}:?\d{2}$/.test(offset.trim()) ? offset.trim() : '';
  return Date.parse(`${year}-${month}-${day}T${hour}:${minute}:${second}${fraction}${zone}`);
}

async function photoCaptureTime(file) {
  let metadata;
  try {
    metadata = await exifr.parse(file, {
      pick: ['DateTimeOriginal', 'CreateDate', 'DateCreated', 'DateTimeDigitized',
        'OffsetTimeOriginal', 'OffsetTimeDigitized', 'SubSecTimeOriginal'],
      xmp: true,
      reviveValues: false
    });
  } catch {
    // Photos without supported metadata can still be ordered by their file time.
  }
  if (metadata) {
    const time = [
      captureTimestamp(metadata.DateTimeOriginal, metadata.OffsetTimeOriginal, metadata.SubSecTimeOriginal),
      captureTimestamp(metadata.DateTimeDigitized ?? metadata.CreateDate, metadata.OffsetTimeDigitized),
      captureTimestamp(metadata.DateCreated)
    ].find(Number.isFinite);
    if (time !== undefined) return time;
  }
  return Number.isFinite(file.lastModified) ? file.lastModified : null;
}
