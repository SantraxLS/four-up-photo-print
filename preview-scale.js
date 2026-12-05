(() => {
  'use strict';

  const toggle = document.getElementById('actual-size');
  const preview = document.getElementById('print-preview');
  const reviewToggle = document.getElementById('review-actual-size');
  const reviewCaption = document.getElementById('review-caption');
  const stage = preview.closest('.preview');
  const calibration = document.getElementById('print-calibration');
  const status = document.getElementById('scale-status');
  const diagonal = document.getElementById('diagonal');
  const measured = document.getElementById('line-length');
  const storageKey = 'four-up-screen-calibration';
  const baselines = new Map();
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
    const activeToggle = reviewCaption.hidden ? toggle : reviewToggle;
    const active = activeToggle.getAttribute('aria-pressed') === 'true';
    calibration.hidden = !active;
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
  document.addEventListener('previewscalechange', showCalibration);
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
  window.addEventListener('resize', update);
  window.addEventListener('focus', update);
  window.visualViewport?.addEventListener('resize', update);
  update();
})();
