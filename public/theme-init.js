(function () {
  try {
    var stored = JSON.parse(localStorage.getItem('briefready:appearance') || '{}');
    var mode = stored && (stored.mode === 'light' || stored.mode === 'dark' || stored.mode === 'system') ? stored.mode : 'system';
    var dark =
      mode === 'dark' ||
      (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.toggle('dark', dark);
    var accents = {
      lavender: true,
      sage: true,
      peach: true,
      powder: true,
      butter: true,
      rose: true,
      mono: true,
      navy: true,
      paper: true,
      charcoal: true
    };
    root.dataset.accent = stored && accents[stored.accent] ? stored.accent : 'lavender';
    if (stored && (stored.radiusMode === 'sharp' || stored.radiusMode === 'structured' || stored.radiusMode === 'rounded')) {
      root.dataset.radius = stored.radiusMode;
    }
    if (stored && (stored.motionMode === 'expressive' || stored.motionMode === 'calm')) {
      root.dataset.motion = stored.motionMode;
    }
    root.dataset.focusMode = stored && stored.focusMode === true ? 'true' : 'false';
    var size = Number(stored && stored.fontSize);
    if (Number.isFinite(size) && size >= 12 && size <= 24) {
      root.style.setProperty('--ui-size', size + 'px');
    }
    var fonts = {
      'IBM Plex Sans': "'IBM Plex Sans', system-ui, sans-serif",
      'Source Serif 4': "'Source Serif 4', Georgia, serif",
      Oswald: "'Oswald', 'Arial Narrow', sans-serif",
      'Playfair Display': "'Playfair Display', Georgia, serif",
      Inter: "'Inter', system-ui, sans-serif",
      Geist: "'Geist', system-ui, sans-serif",
      Manrope: "'Manrope', system-ui, sans-serif",
      'DM Sans': "'DM Sans', system-ui, sans-serif",
      'Space Grotesk': "'Space Grotesk', system-ui, sans-serif",
      'Instrument Serif': "'Instrument Serif', Georgia, serif",
      'Cormorant Garamond': "'Cormorant Garamond', Georgia, serif",
      Lora: "'Lora', Georgia, serif",
      Outfit: "'Outfit', system-ui, sans-serif",
      'Plus Jakarta Sans': "'Plus Jakarta Sans', system-ui, sans-serif",
      Sora: "'Sora', system-ui, sans-serif"
    };
    if (stored && fonts[stored.uiFont]) root.style.setProperty('--ui-font', fonts[stored.uiFont]);
    if (stored && fonts[stored.headingFont]) root.style.setProperty('--heading-font', fonts[stored.headingFont]);
    if (stored && fonts[stored.docFont]) root.style.setProperty('--doc-font', fonts[stored.docFont]);
    if (stored && (stored.density === 'compact' || stored.density === 'comfortable')) {
      root.style.setProperty('--space-scale', stored.density === 'compact' ? '0.84' : '1');
    }
  } catch (error) {
    /* first visit */
  }
})();
