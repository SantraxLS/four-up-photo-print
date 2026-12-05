'use strict';

const priorityTiers = [
  { units: 8, label: 'Full' },
  { units: 4, label: 'Half' },
  { units: 2, label: 'Quarter' },
  { units: 1, label: 'Eighth' }
];
const quarterUnits = 2;
const quarterLayout = makeSlotLayout([2, 2, 2, 2]);

function makeSlotLayout(unitsPerPhoto) {
  let start = 0;
  return unitsPerPhoto.map((units) => {
    const column = Math.floor(start % 4 / 2);
    const row = Math.floor(start / 4) * 2 + start % 2;
    start += units;
    return {
      units, column, row,
      columns: units >= 4 ? 2 : 1,
      rows: units >= 2 ? units / (units >= 4 ? 2 : 1) : 1
    };
  });
}

function slotPixels(sheet, layout, gapPixels, framed) {
  const outside = framed ? Math.round(gapPixels / 2) : 0;
  function edges(start, span, divisions, length) {
    const end = start + span;
    const divider = (step) => Math.round(length * step / divisions - gapPixels / 2);
    return [
      start === 0 ? outside : divider(start) + gapPixels,
      end === divisions ? length - outside : divider(end)
    ];
  }
  return layout.map((slot) => {
    const [x, right] = edges(slot.column, slot.columns, 2, sheet.width);
    const [y, bottom] = edges(slot.row, slot.rows, 4, sheet.height);
    return { x, y, width: right - x, height: bottom - y };
  });
}

function packEntries(pending) {
  const prints = [];
  const open = new Set();
  for (const entry of pending) {
    let best;
    let bestCost = Infinity;
    for (const print of open) {
      if (print.space < entry.units || (best && print.space > best.space)) continue;
      const cost = Math.min(...print.costs.map((current, index) => current + entry.costs[index]))
        - Math.min(...print.costs);
      if (!best || print.space < best.space || cost < bestCost) {
        best = print;
        bestCost = cost;
      }
    }
    if (!best) {
      best = { entries: [], costs: [0, 0], space: 8 };
      prints.push(best);
      open.add(best);
    }
    best.entries.push(entry);
    best.space -= entry.units;
    best.costs = best.costs.map((cost, index) => cost + entry.costs[index]);
    if (!best.space) open.delete(best);
  }
  return prints;
}

function packPrints(entries) {
  // Power-of-two sizes fit aligned partitions when packed from largest to smallest.
  const pending = entries.map((entry) => {
    const best = entry.costs[1] < entry.costs[0] ? 1 : 0;
    return { ...entry, best, whitespace: entry.costs[best] / entry.units };
  }).sort((a, b) => b.units - a.units || a.best - b.best || a.whitespace - b.whitespace);

  const mixed = packEntries(pending);
  let byFormat = [
    ...packEntries(pending.filter((entry) => entry.best === 0)),
    ...packEntries(pending.filter((entry) => entry.best === 1))
  ];
  if (byFormat.length > mixed.length) {
    // Merge the two partial sheets when keeping them separate would add a print.
    const spill = byFormat.flatMap((print) => print.space ? print.entries : [])
      .sort((a, b) => b.units - a.units);
    byFormat = [...byFormat.filter((print) => !print.space), ...packEntries(spill)];
  }
  const sameSize = [];
  const leftover = [];
  for (const { units } of priorityTiers) {
    for (const format of [0, 1]) {
      const entries = pending.filter((entry) => entry.units === units && entry.best === format);
      const photosPerPrint = 8 / units;
      const complete = entries.length - entries.length % photosPerPrint;
      sameSize.push(...packEntries(entries.slice(0, complete)));
      leftover.push(...entries.slice(complete));
    }
  }
  sameSize.push(...packEntries(leftover));
  const whitespace = (prints) => prints.reduce((sum, print) => sum + Math.min(...print.costs), 0);
  const prints = [sameSize, byFormat, mixed].reduce((best, option) =>
    whitespace(option) < whitespace(best) - 1e-8 ? option : best);
  prints.sort((a, b) => b.entries[0].units - a.entries[0].units);
  return prints.map((print) => {
    const photos = print.entries.map((entry) => entry.photo);
    const sizes = print.entries.map((entry) => entry.units);
    // Expose unfilled partitions in the preview so you can add or move photos.
    while (print.space) {
      const { units } = priorityTiers.find((tier) => tier.units <= print.space
        && (8 - print.space) % tier.units === 0);
      photos.push(null);
      sizes.push(units);
      print.space -= units;
    }
    return { photos, layout: makeSlotLayout(sizes) };
  });
}
