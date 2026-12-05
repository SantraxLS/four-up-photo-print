(() => {
  'use strict';

  const toggle = document.getElementById('actual-size');
  const preview = document.getElementById('print-preview');
  const reviewToggle = document.getElementById('review-actual-size');
  const reviewCaption = document.getElementById('review-caption');
  const printCalibrate = document.getElementById('print-calibrate');
  const reviewCalibrate = document.getElementById('review-calibrate');
  const stage = preview.closest('.preview');
  const calibration = document.getElementById('print-calibration');
  const status = document.getElementById('scale-status');
  const diagonal = document.getElementById('diagonal');
  const measured = document.getElementById('line-length');
  const storageKey = 'four-up-screen-calibration';
  const baselines = new Map();
  let activeChip;
  let profiles = {};
  try {
    profiles = JSON.parse(localStorage.getItem(storageKey)) ?? {};
  } catch {
    // Local file access can have storage disabled.
  }

  function display() {
    const scale = window.devicePixelRatio * (window.visualViewport?.scale ?? 1);
    const key = [screen.width, screen.height, screen.availLeft ?? 0, screen.availTop ?? 0].join(':');
    if (!baselines.has(key)) baselines.set(key, scale);
    const profile = profiles[key];
    const pixelsPerMm = profile
      ? profile.pixelsPerMm * profile.scale / scale
      : (96 / 25.4) * baselines.get(key) / scale;
    return { key, scale, profile, pixelsPerMm };
  }

  function update() {
    const { profile, pixelsPerMm } = display();
    stage.style.setProperty('--pixels-per-mm', pixelsPerMm);
    status.textContent = profile?.calibrated
      ? 'Calibrated. The line represents 50 mm.'
      : 'Estimated. For a closer match, measure the line with a ruler and enter its length.';
  }

  function save(profile) {
    const { key, scale } = display();
    profiles[key] = { ...profile, scale };
    try {
      localStorage.setItem(storageKey, JSON.stringify(profiles));
    } catch {
      // The current page can use the scale even when it cannot save it.
    }
    update();
  }

  function showCalibration() {
    const inReview = !reviewCaption.hidden;
    const activeToggle = inReview ? reviewToggle : toggle;
    const active = activeToggle.getAttribute('aria-pressed') === 'true';
    printCalibrate.hidden = inReview || !active;
    reviewCalibrate.hidden = !inReview || !active;
    if (!active && calibration.matches(':popover-open')) calibration.hidePopover();
    if (active) {
      diagonal.value = display().profile?.diagonal ?? '';
      update();
    }
  }

  toggle.addEventListener('click', () => {
    const active = toggle.getAttribute('aria-pressed') === 'false';
    toggle.setAttribute('aria-pressed', active);
    preview.toggleAttribute('data-actual-size', active);
    showCalibration();
    document.dispatchEvent(new Event('printscalechange'));
  });
  document.addEventListener('previewscalechange', () => {
    if (calibration.matches(':popover-open')) calibration.hidePopover();
    showCalibration();
  });
  function positionPanel(chip, panel) {
    const anchor = chip.getBoundingClientRect();
    const margin = 12;
    const width = Math.min(340, window.innerWidth - 2 * margin);
    const below = window.innerHeight - anchor.bottom;
    const above = anchor.top;
    const showBelow = below >= 260 || below >= above;
    const left = anchor.left > window.innerWidth / 2 ? anchor.right - width : anchor.left;
    panel.style.left = `${Math.max(margin, Math.min(left, window.innerWidth - width - margin))}px`;
    panel.style.top = showBelow ? `${anchor.bottom + 6}px` : 'auto';
    panel.style.bottom = showBelow ? 'auto' : `${window.innerHeight - anchor.top + 6}px`;
    panel.style.maxHeight = `${Math.max(80, (showBelow ? below : above) - 18)}px`;
  }

  function panelFor(chip) {
    return document.getElementById(chip.getAttribute('popovertarget'));
  }

  function repositionOpenPanel() {
    if (!activeChip) return;
    const panel = panelFor(activeChip);
    if (panel.matches(':popover-open')) positionPanel(activeChip, panel);
  }

  for (const chip of document.querySelectorAll('.preview-actions [popovertarget]')) {
    chip.addEventListener('click', () => {
      activeChip = chip;
      positionPanel(chip, panelFor(chip));
    });
  }
  document.getElementById('ruler-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const { profile, pixelsPerMm } = display();
    save({ diagonal: profile?.diagonal, calibrated: true, pixelsPerMm: pixelsPerMm * 50 / measured.valueAsNumber });
    measured.value = 50;
  });
  document.getElementById('diagonal-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const inInches = diagonal.valueAsNumber;
    const estimated = Math.hypot(screen.width, screen.height) / (inInches * 25.4);
    save({ diagonal: inInches, calibrated: false, pixelsPerMm: estimated });
  });
  window.addEventListener('resize', () => {
    update();
    repositionOpenPanel();
  });
  window.addEventListener('scroll', repositionOpenPanel, { passive: true });
  window.addEventListener('focus', update);
  window.visualViewport?.addEventListener('resize', update);
  update();
})();
