// Panel desplegable de configuración persistente, remapeo de teclas, CRT, Fullscreen y controles táctiles
(() => {
  const SETTINGS_KEY = 'iron_viper_settings_v1';

  const DEFAULT_KEYBINDS = {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    down: 'KeyS',
    shoot: 'KeyJ',
    parry: 'KeyF',
    weaponNext: 'KeyQ'
  };

  const DEFAULTS = {
    bgmVolume: 0.42,
    sfxVolume: 1.0,
    muted: false,
    screenShake: true,
    particles: true,
    scanlines: false,
    showSplits: true,
    showStory: true,
    fpsOverlay: false,
    autoFire: false,
    touchControls: 'auto', // 'auto' | 'on' | 'off'
    keybinds: { ...DEFAULT_KEYBINDS }
  };

  function sanitizeKeybinds(raw) {
    const out = { ...DEFAULT_KEYBINDS };
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(DEFAULT_KEYBINDS)) {
        if (typeof raw[k] === 'string' && raw[k].length > 0 && raw[k].length <= 24) {
          out[k] = raw[k];
        }
      }
    }
    return out;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          bgmVolume: typeof parsed.bgmVolume === 'number' ? Math.max(0, Math.min(1, parsed.bgmVolume)) : DEFAULTS.bgmVolume,
          sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULTS.sfxVolume,
          muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULTS.muted,
          screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : DEFAULTS.screenShake,
          particles: typeof parsed.particles === 'boolean' ? parsed.particles : DEFAULTS.particles,
          scanlines: typeof parsed.scanlines === 'boolean' ? parsed.scanlines : DEFAULTS.scanlines,
          showSplits: typeof parsed.showSplits === 'boolean' ? parsed.showSplits : DEFAULTS.showSplits,
          showStory: typeof parsed.showStory === 'boolean' ? parsed.showStory : DEFAULTS.showStory,
          fpsOverlay: typeof parsed.fpsOverlay === 'boolean' ? parsed.fpsOverlay : DEFAULTS.fpsOverlay,
          autoFire: typeof parsed.autoFire === 'boolean' ? parsed.autoFire : DEFAULTS.autoFire,
          touchControls: ['auto', 'on', 'off'].includes(parsed.touchControls) ? parsed.touchControls : DEFAULTS.touchControls,
          keybinds: sanitizeKeybinds(parsed.keybinds)
        };
      }
    } catch (_) {}
    return { ...DEFAULTS, keybinds: { ...DEFAULT_KEYBINDS } };
  }

  let state = loadSettings();
  let listeningAction = null;
  let clearPbConfirmTimer = null;
  const listeners = new Set();

  function formatKeyCode(code) {
    if (!code) return '?';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    const map = {
      Space: 'SPC',
      ArrowLeft: '◀',
      ArrowRight: '▶',
      ArrowUp: '▲',
      ArrowDown: '▼',
      ShiftLeft: 'L-SHF',
      ShiftRight: 'R-SHF',
      ControlLeft: 'L-CTL',
      ControlRight: 'R-CTL',
      Enter: 'ENT',
      Tab: 'TAB'
    };
    return map[code] || code.slice(0, 6).toUpperCase();
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function applyToAudio() {
    if (!window.sfx) return;
    window.sfx.setBGMVolume(state.bgmVolume);
    window.sfx.setSFXVolume(state.sfxVolume);
    window.sfx.setMuted(state.muted);
  }

  let detectedTouchPointer = false;

  function hasTouchHardware() {
    return Boolean(
      detectedTouchPointer ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      ('ontouchstart' in window && navigator.maxTouchPoints > 0)
    );
  }

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && !detectedTouchPointer) {
      detectedTouchPointer = true;
      if (state.touchControls === 'auto') applyVisualFlags();
    }
  }, { passive: true });

  function applyVisualFlags() {
    const stageWrap = document.getElementById('stageWrapper');
    if (stageWrap) {
      stageWrap.classList.toggle('crt-on', Boolean(state.scanlines));
      const showTouch = state.touchControls === 'on' || (state.touchControls === 'auto' && hasTouchHardware());
      stageWrap.classList.toggle('touch-visible', showTouch);
    }

    // Actualizar etiquetas kbd en la barra superior para reflejar el remapeo
    const map = [
      ['hintKeyLeft', state.keybinds.left],
      ['hintKeyRight', state.keybinds.right],
      ['hintKeyJump', state.keybinds.jump],
      ['hintKeyShoot', state.keybinds.shoot],
      ['hintKeyParry', state.keybinds.parry]
    ];
    for (const [id, code] of map) {
      const el = document.getElementById(id);
      if (el) el.textContent = formatKeyCode(code);
    }
  }

  function notify() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (_) {}
    });
  }

  function syncUI() {
    const bgmSlider = document.getElementById('cfgBgmSlider');
    const bgmVal = document.getElementById('cfgBgmVal');
    const sfxSlider = document.getElementById('cfgSfxSlider');
    const sfxVal = document.getElementById('cfgSfxVal');
    const muteChk = document.getElementById('cfgMute');
    const shakeChk = document.getElementById('cfgShake');
    const particlesChk = document.getElementById('cfgParticles');
    const scanlinesChk = document.getElementById('cfgScanlines');
    const splitsChk = document.getElementById('cfgSplits');
    const storyChk = document.getElementById('cfgStory');
    const fpsChk = document.getElementById('cfgFps');
    const autoFireChk = document.getElementById('cfgAutoFire');
    const touchSel = document.getElementById('cfgTouchSelect');

    if (bgmSlider) bgmSlider.value = String(Math.round(state.bgmVolume * 100));
    if (bgmVal) bgmVal.textContent = `${Math.round(state.bgmVolume * 100)}%`;
    if (sfxSlider) sfxSlider.value = String(Math.round(state.sfxVolume * 100));
    if (sfxVal) sfxVal.textContent = `${Math.round(state.sfxVolume * 100)}%`;
    if (muteChk) muteChk.checked = state.muted;
    if (shakeChk) shakeChk.checked = state.screenShake;
    if (particlesChk) particlesChk.checked = state.particles;
    if (scanlinesChk) scanlinesChk.checked = state.scanlines;
    if (splitsChk) splitsChk.checked = state.showSplits;
    if (storyChk) storyChk.checked = state.showStory;
    if (fpsChk) fpsChk.checked = state.fpsOverlay;
    if (autoFireChk) autoFireChk.checked = state.autoFire;
    if (touchSel) touchSel.value = state.touchControls;

    document.querySelectorAll('.keybind-btn[data-bind]').forEach((btn) => {
      const action = btn.dataset.bind;
      const isListening = listeningAction === action;
      btn.classList.toggle('listening', isListening);
      btn.textContent = isListening ? '...' : formatKeyCode(state.keybinds[action]);
    });

    applyVisualFlags();
  }

  function set(patch) {
    state = {
      ...state,
      ...patch,
      keybinds: patch.keybinds ? sanitizeKeybinds(patch.keybinds) : state.keybinds
    };
    saveSettings();
    applyToAudio();
    syncUI();
    notify();
    return state;
  }

  function reset() {
    listeningAction = null;
    return set({ ...DEFAULTS, keybinds: { ...DEFAULT_KEYBINDS } });
  }

  function syncAudioFromSfx() {
    if (!window.sfx) return;
    state.bgmVolume = window.sfx.bgmVolume;
    state.sfxVolume = window.sfx.sfxVolume;
    state.muted = window.sfx.muted;
    saveSettings();
    syncUI();
  }

  function syncFpsFromGame(flag) {
    state.fpsOverlay = Boolean(flag);
    saveSettings();
    syncUI();
  }

  function isOpen() {
    const dd = document.getElementById('settingsDropdown');
    return Boolean(dd && !dd.classList.contains('hidden'));
  }

  function isListeningKeybind() {
    return Boolean(listeningAction);
  }

  function setOpen(open) {
    const btn = document.getElementById('settingsToggleBtn');
    const dd = document.getElementById('settingsDropdown');
    if (!btn || !dd) return;
    if (!open) listeningAction = null;
    dd.classList.toggle('hidden', !open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.classList.toggle('open', open);
    syncUI();
  }

  function close() {
    setOpen(false);
  }

  function toggleFullscreen() {
    const target = document.getElementById('stageWrapper') || document.documentElement;
    if (!document.fullscreenElement) {
      if (target.requestFullscreen) target.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  applyToAudio();

  document.addEventListener('DOMContentLoaded', () => {
    const wrap = document.getElementById('settingsWrap');
    const btn = document.getElementById('settingsToggleBtn');
    const fsBtn = document.getElementById('fullscreenBtn');
    const bgmSlider = document.getElementById('cfgBgmSlider');
    const sfxSlider = document.getElementById('cfgSfxSlider');
    const muteChk = document.getElementById('cfgMute');
    const shakeChk = document.getElementById('cfgShake');
    const particlesChk = document.getElementById('cfgParticles');
    const scanlinesChk = document.getElementById('cfgScanlines');
    const splitsChk = document.getElementById('cfgSplits');
    const storyChk = document.getElementById('cfgStory');
    const fpsChk = document.getElementById('cfgFps');
    const autoFireChk = document.getElementById('cfgAutoFire');
    const touchSel = document.getElementById('cfgTouchSelect');
    const clearPbsBtn = document.getElementById('cfgClearPbsBtn');
    const resetBtn = document.getElementById('cfgResetBtn');

    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setOpen(!isOpen());
        btn.blur();
      });
    }

    if (fsBtn) {
      fsBtn.addEventListener('click', () => {
        toggleFullscreen();
        fsBtn.blur();
      });
      document.addEventListener('fullscreenchange', () => {
        fsBtn.classList.toggle('active', Boolean(document.fullscreenElement));
      });
    }

    if (bgmSlider) {
      bgmSlider.addEventListener('input', () => set({ bgmVolume: Number(bgmSlider.value) / 100 }));
      bgmSlider.addEventListener('change', () => bgmSlider.blur());
    }

    if (sfxSlider) {
      sfxSlider.addEventListener('input', () => set({ sfxVolume: Number(sfxSlider.value) / 100 }));
      sfxSlider.addEventListener('change', () => {
        if (window.sfx && !state.muted) window.sfx.hit();
        sfxSlider.blur();
      });
    }

    if (muteChk) {
      muteChk.addEventListener('change', () => { set({ muted: muteChk.checked }); muteChk.blur(); });
    }
    if (shakeChk) {
      shakeChk.addEventListener('change', () => { set({ screenShake: shakeChk.checked }); shakeChk.blur(); });
    }
    if (particlesChk) {
      particlesChk.addEventListener('change', () => { set({ particles: particlesChk.checked }); particlesChk.blur(); });
    }
    if (scanlinesChk) {
      scanlinesChk.addEventListener('change', () => { set({ scanlines: scanlinesChk.checked }); scanlinesChk.blur(); });
    }
    if (splitsChk) {
      splitsChk.addEventListener('change', () => { set({ showSplits: splitsChk.checked }); splitsChk.blur(); });
    }
    if (storyChk) {
      storyChk.addEventListener('change', () => { set({ showStory: storyChk.checked }); storyChk.blur(); });
    }
    if (fpsChk) {
      fpsChk.addEventListener('change', () => { set({ fpsOverlay: fpsChk.checked }); fpsChk.blur(); });
    }
    if (autoFireChk) {
      autoFireChk.addEventListener('change', () => { set({ autoFire: autoFireChk.checked }); autoFireChk.blur(); });
    }
    if (touchSel) {
      touchSel.addEventListener('change', () => { set({ touchControls: touchSel.value }); touchSel.blur(); });
    }

    document.querySelectorAll('.keybind-btn[data-bind]').forEach((kBtn) => {
      kBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = kBtn.dataset.bind;
        listeningAction = listeningAction === action ? null : action;
        syncUI();
        kBtn.blur();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (!listeningAction) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        listeningAction = null;
        syncUI();
        return;
      }

      const nextBinds = { ...state.keybinds };
      const oldCode = nextBinds[listeningAction];
      for (const [act, boundCode] of Object.entries(nextBinds)) {
        if (act !== listeningAction && boundCode === e.code) {
          nextBinds[act] = oldCode;
        }
      }
      nextBinds[listeningAction] = e.code;
      listeningAction = null;
      set({ keybinds: nextBinds });
    }, true);

    if (clearPbsBtn) {
      clearPbsBtn.addEventListener('click', () => {
        const armed = clearPbsBtn.dataset.armed === '1';
        if (!armed) {
          clearPbsBtn.dataset.armed = '1';
          clearPbsBtn.classList.add('armed');
          clearPbsBtn.textContent = window.I18N ? window.I18N.t('set.clearPbsConfirm') : '¿Confirmar borrado?';
          clearTimeout(clearPbConfirmTimer);
          clearPbConfirmTimer = setTimeout(() => {
            clearPbsBtn.dataset.armed = '0';
            clearPbsBtn.classList.remove('armed');
            clearPbsBtn.textContent = window.I18N ? window.I18N.t('set.clearPbs') : 'Borrar PBs locales';
          }, 3000);
          return;
        }
        clearTimeout(clearPbConfirmTimer);
        clearPbsBtn.dataset.armed = '0';
        clearPbsBtn.classList.remove('armed');
        clearPbsBtn.textContent = window.I18N ? window.I18N.t('set.clearPbsDone') : 'PBs borrados';
        window.dispatchEvent(new CustomEvent('ironviper:clear-pbs'));
        setTimeout(() => {
          clearPbsBtn.textContent = window.I18N ? window.I18N.t('set.clearPbs') : 'Borrar PBs locales';
        }, 1800);
        clearPbsBtn.blur();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        reset();
        resetBtn.blur();
      });
    }

    document.addEventListener('click', (e) => {
      if (isOpen() && wrap && !wrap.contains(e.target)) {
        close();
      }
    });

    syncUI();
  });

  window.GameSettings = {
    get: () => state,
    set,
    reset,
    syncAudioFromSfx,
    syncFpsFromGame,
    isOpen,
    isListeningKeybind,
    close,
    toggleFullscreen,
    formatKeyCode,
    onChange(fn) {
      listeners.add(fn);
    }
  };
})();
