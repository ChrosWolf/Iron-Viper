(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  const W = 1024;
  const H = 576;
  const stageWrapper = document.getElementById('stageWrapper');
  const appShell = stageWrapper ? stageWrapper.closest('.app-shell') : null;
  const topBar = appShell ? appShell.querySelector('.top-bar') : null;
  let renderScaleX = 1;
  let renderScaleY = 1;

  // Adapta el área de juego al tamaño máximo 16:9 de la ventana (incluye 2K/4K) y mantiene nitidez HiDPI
  function syncViewportAndCanvas() {
    if (stageWrapper && appShell) {
      const isFullscreen = document.fullscreenElement === stageWrapper;
      const isPortraitMobileDock =
        window.innerWidth <= 760 &&
        window.innerHeight > window.innerWidth &&
        stageWrapper.classList.contains('touch-visible');
      if (isFullscreen || isPortraitMobileDock) {
        stageWrapper.style.removeProperty('--stage-w');
      } else {
        const bodyStyle = window.getComputedStyle(document.body);
        const padV = (parseFloat(bodyStyle.paddingTop) || 0) + (parseFloat(bodyStyle.paddingBottom) || 0);
        const shellStyle = window.getComputedStyle(appShell);
        const shellGap = parseFloat(shellStyle.rowGap || shellStyle.gap) || 10;
        const topBarH = topBar ? topBar.getBoundingClientRect().height : 0;
        const availW = Math.max(300, appShell.clientWidth);
        const availH = Math.max(200, window.innerHeight - padV - topBarH - shellGap - 6);
        const targetW = Math.floor(Math.min(availW, availH * (W / H)));
        stageWrapper.style.setProperty('--stage-w', `${Math.max(300, targetW)}px`);
      }
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const dpr = Math.min(isCoarse ? 1.75 : 2, window.devicePixelRatio || 1);
      const maxScale = isCoarse ? 1.75 : 2.25;
      const nextScale = Math.min(maxScale, Math.max(1, (rect.width * dpr) / W));
      const targetCanvasW = Math.round(W * nextScale);
      const targetCanvasH = Math.round(H * nextScale);
      renderScaleX = targetCanvasW / W;
      renderScaleY = targetCanvasH / H;
      if (canvas.width !== targetCanvasW || canvas.height !== targetCanvasH) {
        canvas.width = targetCanvasW;
        canvas.height = targetCanvasH;
      }
    }
  }

  syncViewportAndCanvas();
  window.addEventListener('resize', syncViewportAndCanvas);
  document.addEventListener('fullscreenchange', () => {
    requestAnimationFrame(syncViewportAndCanvas);
  });
  if (typeof ResizeObserver !== 'undefined') {
    const layoutObserver = new ResizeObserver(syncViewportAndCanvas);
    if (appShell) layoutObserver.observe(appShell);
    if (topBar) layoutObserver.observe(topBar);
  }

  const GRAVITY = 1580;
  const SPEEDRUN_STORAGE_KEY = 'iron_viper_speedrun_v1';
  const MAX_PARTICLES = 240;
  const MAX_SHELLS = 70;
  const MAX_SPRITE_FX = 60;
  const MAX_SHOCKWAVES = 32;
  const MAX_FLOAT_TEXTS = 40;
  const CELL_W = 512;
  const particlePool = [];
  const shellPool = [];
  const fxPool = [];
  const shockwavePool = [];
  const floatTextPool = [];
  const stageDrawables = {};
  let platformGrid = [];
  let queryStamp = 0;
  const hudCache = {
    lang: '',
    score: -1,
    ptsText: '',
    hp: -1,
    maxHp: -1,
    armorText: '',
    stageId: -1,
    stageIdx: -1,
    stageHeader: '',
    stagePB: undefined,
    stagePBText: '',
    parryKey: '',
    parryText: ''
  };
  const nearPlatforms = [];
  const nearSolidPlatforms = [];
  const nearEnemies = [];
  const nearBarrels = [];
  const nearHostages = [];

  function buildPlatformGrid() {
    platformGrid = [];
    const all = state.platforms;
    for (let i = 0; i < all.length; i++) {
      const plat = all[i];
      plat._qStamp = 0;
      const c0 = Math.max(0, Math.floor(plat.x / CELL_W));
      const c1 = Math.max(c0, Math.floor((plat.x + plat.w) / CELL_W));
      for (let c = c0; c <= c1; c++) {
        let bucket = platformGrid[c];
        if (!bucket) {
          bucket = [];
          platformGrid[c] = bucket;
        }
        bucket.push(plat);
      }
    }
  }

  function refreshNearPlatforms() {
    nearPlatforms.length = 0;
    nearSolidPlatforms.length = 0;
    nearEnemies.length = 0;
    nearBarrels.length = 0;
    nearHostages.length = 0;
    const px = state.player ? state.player.x : state.cameraX;
    const minX = Math.min(state.cameraX, px) - 340;
    const maxX = Math.max(state.cameraX + W, px) + 340;

    if (platformGrid.length > 0) {
      queryStamp++;
      const c0 = Math.max(0, Math.floor(minX / CELL_W));
      const c1 = Math.min(platformGrid.length - 1, Math.floor(maxX / CELL_W));
      for (let c = c0; c <= c1; c++) {
        const bucket = platformGrid[c];
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const plat = bucket[i];
          if (plat._qStamp === queryStamp) continue;
          plat._qStamp = queryStamp;
          if (plat.x + plat.w < minX || plat.x > maxX) continue;
          nearPlatforms.push(plat);
          if (!plat.oneWay) nearSolidPlatforms.push(plat);
        }
      }
    } else {
      const all = state.platforms;
      for (let i = 0; i < all.length; i++) {
        const plat = all[i];
        if (plat.x + plat.w < minX || plat.x > maxX) continue;
        nearPlatforms.push(plat);
        if (!plat.oneWay) nearSolidPlatforms.push(plat);
      }
    }
    const enemies = state.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0 || e.x + e.w < minX || e.x > maxX) continue;
      nearEnemies.push(e);
    }
    const barrels = state.barrels;
    for (let i = 0; i < barrels.length; i++) {
      const br = barrels[i];
      if (br.hp <= 0 || br.x + br.w < minX || br.x > maxX) continue;
      nearBarrels.push(br);
    }
    const hostages = state.hostages;
    for (let i = 0; i < hostages.length; i++) {
      const h = hostages[i];
      if (h.x + h.w < minX || h.x > maxX) continue;
      nearHostages.push(h);
    }
  }

  function swapRemove(arr, idx) {
    const last = arr.length - 1;
    if (idx !== last) arr[idx] = arr[last];
    arr.pop();
  }

  // Caché en memoria GPU de texturas con filtro de color y patrones de baldosas
  const filteredCanvasCache = new Map();
  const tilePatternCache = new Map();

  function getFilteredDrawable(key, img, filterStr) {
    if (!filterStr || filterStr === 'none') return img;
    const cacheKey = `${key}|${filterStr}`;
    let cached = filteredCanvasCache.get(cacheKey);
    if (cached) return cached;

    const off = document.createElement('canvas');
    off.width = img.naturalWidth || img.width;
    off.height = img.naturalHeight || img.height;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.filter = filterStr;
    octx.drawImage(img, 0, 0);
    filteredCanvasCache.set(cacheKey, off);
    return off;
  }

  function getTilePattern(cacheKey, tileW, tileH, drawTileFn) {
    let pat = tilePatternCache.get(cacheKey);
    if (pat) return pat;
    const off = document.createElement('canvas');
    off.width = tileW;
    off.height = tileH;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;
    drawTileFn(octx, tileW, tileH);
    pat = ctx.createPattern(off, 'repeat');
    tilePatternCache.set(cacheKey, pat);
    return pat;
  }

  function pruneStageTextures() {
    for (const k of filteredCanvasCache.keys()) {
      if (k.startsWith('playerIdle|') || k.startsWith('playerRun|') || k.startsWith('shotBlaster|')) continue;
      filteredCanvasCache.delete(k);
    }
  }

  function prewarmStageTextures(meta) {
    if (!meta || !window.ASSETS) return;
    pruneStageTextures();
    for (const k in stageDrawables) delete stageDrawables[k];
    const fStr = meta.bgFilter || 'none';
    const pitFilter = meta.pitFilter || 'none';
    const bossFilter = meta.bossFilter || 'none';
    const resolve = (key, filter) => (
      window.ASSETS.isReady(key) ? getFilteredDrawable(key, window.ASSETS.images[key], filter) : null
    );
    stageDrawables.bgSky = resolve('bgSky', fStr);
    stageDrawables.bgFar = resolve('bgFar', fStr);
    stageDrawables.bgNear = resolve('bgNear', fStr);
    stageDrawables.carPolice = resolve('carPolice', fStr);
    stageDrawables.carRed = resolve('carRed', fStr);
    stageDrawables.carYellow = resolve('carYellow', fStr);
    stageDrawables.acid = resolve('acid', pitFilter);
    stageDrawables.hostageIdle = resolve('playerIdle', 'hue-rotate(140deg) saturate(1.4)');
    stageDrawables.hostageRun = resolve('playerRun', 'hue-rotate(140deg) saturate(1.4)');
    stageDrawables.shotShotgun = resolve('shotBlaster', 'hue-rotate(155deg) saturate(2.2)');
    stageDrawables.shotPistol = resolve('shotBlaster', 'hue-rotate(175deg) brightness(1.3)');
    if (bossFilter !== 'none') {
      resolve('boss', bossFilter);
      resolve('bossThrust', bossFilter);
      resolve('carPolice', bossFilter);
    }
  }

  function getSetting(key, fallback) {
    return window.GameSettings ? window.GameSettings.get()[key] : fallback;
  }

  // Telemetría ligera de rendimiento (FPS y ms por fotograma, alternable con F9)
  const perf = {
    showOverlay: Boolean(getSetting('fpsOverlay', false)),
    fps: 60,
    frameMs: 0.8,
    frames: 0,
    accTime: 0,
    accWorkMs: 0
  };

  if (window.GameSettings && typeof window.GameSettings.onChange === 'function') {
    window.GameSettings.onChange((cfg) => {
      perf.showOverlay = Boolean(cfg.fpsOverlay);
    });
  }

  function emptyRecords() {
    return {
      stagePBs: [null, null, null, null, null],
      stageScores: [null, null, null, null, null],
      campaignPB: null,
      hardcoreStagePBs: [null, null, null, null, null],
      hardcoreStageScores: [null, null, null, null, null],
      hardcoreCampaignPB: null,
      bossRushPB: null,
      midSplits: [null, null, null, null, null]
    };
  }

  function loadSpeedrunRecords() {
    const base = emptyRecords();
    try {
      const raw = localStorage.getItem(SPEEDRUN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          stagePBs: Array.isArray(parsed.stagePBs) ? parsed.stagePBs : base.stagePBs,
          stageScores: Array.isArray(parsed.stageScores) ? parsed.stageScores : base.stageScores,
          campaignPB: typeof parsed.campaignPB === 'number' ? parsed.campaignPB : null,
          hardcoreStagePBs: Array.isArray(parsed.hardcoreStagePBs) ? parsed.hardcoreStagePBs : base.hardcoreStagePBs,
          hardcoreStageScores: Array.isArray(parsed.hardcoreStageScores) ? parsed.hardcoreStageScores : base.hardcoreStageScores,
          hardcoreCampaignPB: typeof parsed.hardcoreCampaignPB === 'number' ? parsed.hardcoreCampaignPB : null,
          bossRushPB: typeof parsed.bossRushPB === 'number' ? parsed.bossRushPB : null,
          midSplits: Array.isArray(parsed.midSplits) ? parsed.midSplits : base.midSplits
        };
      }
    } catch (_) {}
    return base;
  }

  function saveSpeedrunRecords(records) {
    try {
      localStorage.setItem(SPEEDRUN_STORAGE_KEY, JSON.stringify(records));
    } catch (_) {}
  }

  window.addEventListener('ironviper:clear-pbs', () => {
    state.records = emptyRecords();
    saveSpeedrunRecords(state.records);
    state.splitTimer = 0;
    showBgmToast(tr('set.clearPbsDone'));
  });

  function formatSpeedrunTime(sec) {
    if (sec === null || sec === undefined || !Number.isFinite(sec)) return '--:--.--';
    const totalMs = Math.max(0, Math.round(sec * 1000));
    const minutes = Math.floor(totalMs / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const centis = Math.floor((totalMs % 1000) / 10);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
  }

  function formatDeltaTime(deltaSec) {
    const sign = deltaSec <= 0 ? '-' : '+';
    return `${sign}${formatSpeedrunTime(Math.abs(deltaSec))}`;
  }

  // Entrada de teclado y ratón
  const keys = {};
  const justPressed = {};
  const mouse = {
    x: W * 0.65,
    y: H * 0.55,
    down: false,
    justClicked: false,
    rightJustClicked: false,
    active: true
  };

  const LORE_SEEN_KEY = 'iron_viper_lore_seen_v1';
  const loreModalEl = document.getElementById('loreModal');
  const loreToggleBtn = document.getElementById('loreToggleBtn');
  const loreCloseBtn = document.getElementById('loreCloseBtn');
  let pendingAutoLore = false;
  try {
    pendingAutoLore = localStorage.getItem(LORE_SEEN_KEY) !== '1';
  } catch (_) {}

  function isNickGateBlocking() {
    return Boolean(window.Leaderboard && typeof window.Leaderboard.isGateOpen === 'function' && window.Leaderboard.isGateOpen());
  }

  function isLoreModalOpen() {
    return Boolean(loreModalEl && !loreModalEl.classList.contains('hidden'));
  }

  function openLoreModal() {
    if (!loreModalEl) return;
    loreModalEl.classList.remove('hidden');
    if (loreToggleBtn) loreToggleBtn.classList.add('active');
    pendingAutoLore = false;
  }

  function closeLoreModal() {
    if (!loreModalEl) return;
    loreModalEl.classList.add('hidden');
    if (loreToggleBtn) loreToggleBtn.classList.remove('active');
    pendingAutoLore = false;
    try {
      localStorage.setItem(LORE_SEEN_KEY, '1');
    } catch (_) {}
  }

  if (loreToggleBtn) {
    loreToggleBtn.addEventListener('click', () => {
      if (isLoreModalOpen()) closeLoreModal();
      else openLoreModal();
      loreToggleBtn.blur();
    });
  }
  if (loreCloseBtn) {
    loreCloseBtn.addEventListener('click', () => {
      closeLoreModal();
      window.sfx.init();
    });
  }
  if (loreModalEl) {
    loreModalEl.addEventListener('click', (e) => {
      if (e.target === loreModalEl) closeLoreModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (window.GameSettings && window.GameSettings.isListeningKeybind && window.GameSettings.isListeningKeybind()) {
      return;
    }
    if (window.GameSettings && window.GameSettings.isOpen() && e.code === 'Escape') {
      e.preventDefault();
      window.GameSettings.close();
      return;
    }
    if (isLoreModalOpen()) {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyH') {
        e.preventDefault();
        closeLoreModal();
      }
      return;
    }
    const activeEl = document.activeElement;
    const isTyping = activeEl && (
      activeEl.tagName === 'TEXTAREA' ||
      (activeEl.tagName === 'INPUT' && activeEl.type !== 'range' && activeEl.type !== 'checkbox')
    );
    if (isTyping || isNickGateBlocking()) {
      return;
    }
    if ([
      'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'F1', 'F2', 'F3', 'F4', 'F5', 'F9'
    ].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys[e.code]) {
      justPressed[e.code] = true;
    }
    keys[e.code] = true;
    window.sfx.init();
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // Controles táctiles virtuales + Gamepad API
  const touchInput = { left: false, right: false, up: false, down: false, jump: false, shoot: false };
  const touchJust = {
    left: false, right: false, up: false, down: false,
    jump: false, shoot: false, weapon: false, pause: false, parry: false, restart: false, canvasAction: false
  };
  let touchAimAngle = null;
  let lastTouchTs = 0;

  function syncTouchWeaponLabel() {
    const lbl = document.getElementById('touchWpnLabel');
    if (!lbl || typeof state === 'undefined' || !state.arsenal || !state.arsenal.length) return;
    const w = state.arsenal[state.weaponIndex];
    if (!w) return;
    const shortName = tr(`weapon.${w.id}`).slice(0, 4).toUpperCase();
    lbl.textContent = `${w.key}·${shortName}`;
  }

  // Cruceta táctil deslizante (soporta deslizar entre direcciones y diagonales sin perder toque)
  const touchDpad = document.getElementById('touchDpad');
  if (touchDpad) {
    let dpadPointerId = null;
    const clearDpad = () => {
      dpadPointerId = null;
      touchInput.left = false;
      touchInput.right = false;
      touchInput.up = false;
      touchInput.down = false;
      touchDpad.classList.remove('dir-left', 'dir-right', 'dir-up', 'dir-down');
    };
    const updateDpadFromPoint = (clientX, clientY) => {
      const rect = touchDpad.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = (clientX - (rect.left + rect.width * 0.5)) / (rect.width * 0.5);
      const dy = (clientY - (rect.top + rect.height * 0.5)) / (rect.height * 0.5);
      const mag = Math.hypot(dx, dy);
      const nextLeft = mag >= 0.18 && dx < -0.24;
      const nextRight = mag >= 0.18 && dx > 0.24;
      const nextUp = mag >= 0.18 && dy < -0.36;
      const nextDown = mag >= 0.18 && dy > 0.36;

      if (nextLeft && !touchInput.left) touchJust.left = true;
      if (nextRight && !touchInput.right) touchJust.right = true;
      if (nextUp && !touchInput.up) touchJust.up = true;
      if (nextDown && !touchInput.down) touchJust.down = true;

      touchInput.left = nextLeft;
      touchInput.right = nextRight;
      touchInput.up = nextUp;
      touchInput.down = nextDown;

      touchDpad.classList.toggle('dir-left', nextLeft);
      touchDpad.classList.toggle('dir-right', nextRight);
      touchDpad.classList.toggle('dir-up', nextUp);
      touchDpad.classList.toggle('dir-down', nextDown);
    };

    touchDpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = performance.now();
      mouse.active = false;
      window.sfx.init();
      dpadPointerId = e.pointerId;
      if (touchDpad.setPointerCapture) {
        try { touchDpad.setPointerCapture(e.pointerId); } catch (_) {}
      }
      updateDpadFromPoint(e.clientX, e.clientY);
    });
    touchDpad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dpadPointerId) return;
      e.preventDefault();
      updateDpadFromPoint(e.clientX, e.clientY);
    });
    touchDpad.addEventListener('pointerup', (e) => {
      if (e.pointerId === dpadPointerId) clearDpad();
    });
    touchDpad.addEventListener('pointercancel', (e) => {
      if (e.pointerId === dpadPointerId) clearDpad();
    });
  }

  // Botón de disparo dual: tocar dispara en tu dirección, deslizar apunta 360° como stick
  const touchFireBtn = document.getElementById('touchFireBtn');
  if (touchFireBtn) {
    let firePointerId = null;
    const resetFireStick = () => {
      firePointerId = null;
      touchInput.shoot = false;
      touchAimAngle = null;
      touchFireBtn.classList.remove('active');
      touchFireBtn.style.setProperty('--aim-x', '0px');
      touchFireBtn.style.setProperty('--aim-y', '0px');
    };
    const updateFireStick = (clientX, clientY) => {
      const rect = touchFireBtn.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width * 0.5);
      const dy = clientY - (rect.top + rect.height * 0.5);
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        touchAimAngle = Math.atan2(dy, dx);
        const maxOffset = 18;
        const clamped = Math.min(maxOffset, dist);
        const ox = Math.cos(touchAimAngle) * clamped;
        const oy = Math.sin(touchAimAngle) * clamped;
        touchFireBtn.style.setProperty('--aim-x', `${ox.toFixed(1)}px`);
        touchFireBtn.style.setProperty('--aim-y', `${oy.toFixed(1)}px`);
      } else {
        touchAimAngle = null;
        touchFireBtn.style.setProperty('--aim-x', '0px');
        touchFireBtn.style.setProperty('--aim-y', '0px');
      }
    };

    touchFireBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = performance.now();
      mouse.active = false;
      window.sfx.init();
      firePointerId = e.pointerId;
      if (touchFireBtn.setPointerCapture) {
        try { touchFireBtn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      touchFireBtn.classList.add('active');
      touchInput.shoot = true;
      touchJust.shoot = true;
      updateFireStick(e.clientX, e.clientY);
    });
    touchFireBtn.addEventListener('pointermove', (e) => {
      if (e.pointerId !== firePointerId) return;
      e.preventDefault();
      updateFireStick(e.clientX, e.clientY);
    });
    touchFireBtn.addEventListener('pointerup', (e) => {
      if (e.pointerId === firePointerId) resetFireStick();
    });
    touchFireBtn.addEventListener('pointercancel', (e) => {
      if (e.pointerId === firePointerId) resetFireStick();
    });
  }

  // Botones táctiles discretos (salto, parry, arma, pausa, reiniciar) con captura multi-touch
  document.querySelectorAll('#touchControls .touch-btn[data-touch]').forEach((btn) => {
    const act = btn.dataset.touch;
    if (act === 'shoot') return;
    const heldPointers = new Set();
    const release = (e) => {
      if (e && e.pointerId !== undefined) heldPointers.delete(e.pointerId);
      if (heldPointers.size > 0) return;
      btn.classList.remove('active');
      if (act in touchInput) touchInput[act] = false;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = performance.now();
      mouse.active = false;
      window.sfx.init();
      heldPointers.add(e.pointerId);
      if (btn.setPointerCapture) {
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      btn.classList.add('active');
      if (act in touchInput) touchInput[act] = true;
      if (act in touchJust) touchJust[act] = true;
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
  });

  const gpState = {
    left: false, right: false, down: false, up: false,
    shoot: false, jumpPressed: false, parryPressed: false, lbPressed: false, rbPressed: false,
    startPressed: false, upPressed: false, downPressed: false, leftPressed: false, rightPressed: false,
    aimAngle: null
  };
  const gpPrev = { jump: false, parry: false, lb: false, rb: false, start: false, up: false, down: false, left: false, right: false };

  function pollGamepad() {
    gpState.left = false; gpState.right = false; gpState.down = false; gpState.up = false;
    gpState.shoot = false; gpState.jumpPressed = false; gpState.parryPressed = false; gpState.lbPressed = false;
    gpState.rbPressed = false; gpState.startPressed = false; gpState.aimAngle = null;
    gpState.upPressed = false; gpState.downPressed = false; gpState.leftPressed = false; gpState.rightPressed = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    if (!pads) return;
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    }
    if (!pad) return;

    const b = pad.buttons || [];
    const ax0 = pad.axes && pad.axes.length > 0 ? pad.axes[0] : 0;
    const ax1 = pad.axes && pad.axes.length > 1 ? pad.axes[1] : 0;
    const ax2 = pad.axes && pad.axes.length > 2 ? pad.axes[2] : 0;
    const ax3 = pad.axes && pad.axes.length > 3 ? pad.axes[3] : 0;

    gpState.left = ax0 < -0.3 || Boolean(b[14] && b[14].pressed);
    gpState.right = ax0 > 0.3 || Boolean(b[15] && b[15].pressed);
    gpState.up = ax1 < -0.4 || Boolean(b[12] && b[12].pressed);
    gpState.down = ax1 > 0.4 || Boolean(b[13] && b[13].pressed);
    gpState.shoot = Boolean((b[2] && b[2].pressed) || (b[7] && b[7].pressed));

    const jumpNow = Boolean(b[0] && b[0].pressed);
    const parryNow = Boolean((b[1] && b[1].pressed) || (b[6] && b[6].pressed));
    const lbNow = Boolean(b[4] && b[4].pressed);
    const rbNow = Boolean(b[5] && b[5].pressed);
    const startNow = Boolean(b[9] && b[9].pressed);

    gpState.jumpPressed = jumpNow && !gpPrev.jump;
    gpState.parryPressed = parryNow && !gpPrev.parry;
    gpState.lbPressed = lbNow && !gpPrev.lb;
    gpState.rbPressed = rbNow && !gpPrev.rb;
    gpState.startPressed = startNow && !gpPrev.start;
    gpState.upPressed = gpState.up && !gpPrev.up;
    gpState.downPressed = gpState.down && !gpPrev.down;
    gpState.leftPressed = gpState.left && !gpPrev.left;
    gpState.rightPressed = gpState.right && !gpPrev.right;

    gpPrev.jump = jumpNow;
    gpPrev.parry = parryNow;
    gpPrev.lb = lbNow;
    gpPrev.rb = rbNow;
    gpPrev.start = startNow;
    gpPrev.up = gpState.up;
    gpPrev.down = gpState.down;
    gpPrev.left = gpState.left;
    gpPrev.right = gpState.right;

    if (Math.hypot(ax2, ax3) > 0.36) {
      gpState.aimAngle = Math.atan2(ax3, ax2);
    }
    if (gpState.left || gpState.right || gpState.shoot || gpState.jumpPressed || gpState.parryPressed || gpState.aimAngle !== null) {
      mouse.active = false;
    }
  }

  function getCanvasLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: W * 0.5, y: H * 0.5 };
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  function cycleTitleGameMode(dir) {
    const idx = (GAME_MODES.indexOf(state.gameMode) + dir + GAME_MODES.length) % GAME_MODES.length;
    state.gameMode = GAME_MODES[idx];
    window.sfx.jump();
    if (window.Leaderboard && typeof window.Leaderboard.setActiveMode === 'function') {
      window.Leaderboard.setActiveMode(state.gameMode);
    }
  }

  function stepTitleStartStage(dir) {
    if (state.gameMode === 'bossrush') return;
    state.selectedStartStage = (state.selectedStartStage + dir + window.STAGE_META.length) % window.STAGE_META.length;
    state.meta = window.STAGE_META[state.selectedStartStage];
    window.sfx.jump();
  }

  function handleCanvasInteractiveZone(lx, ly, isTouchTap) {
    if (state.mode === 'title') {
      const cw = 660;
      const ch = 368;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      if (lx >= cx + 50 && lx <= cx + cw - 50 && ly >= cy + 124 && ly <= cy + 150) {
        cycleTitleGameMode(1);
        return true;
      }
      if (state.gameMode !== 'bossrush' && lx >= cx + 50 && lx <= cx + cw - 50 && ly >= cy + 160 && ly <= cy + 268) {
        if (lx < cx + cw * 0.36) {
          stepTitleStartStage(-1);
          return true;
        }
        if (lx > cx + cw * 0.64) {
          stepTitleStartStage(1);
          return true;
        }
      }
      return false;
    }

    if (state.mode === 'playing' && isTouchTap && state.arsenal && state.arsenal.length) {
      const cardW = 106;
      const gap = 6;
      const startX = W - 16 - (state.arsenal.length * cardW + (state.arsenal.length - 1) * gap);
      if (ly >= 10 && ly <= 74 && lx >= startX - 4 && lx <= W - 12) {
        for (let i = 0; i < state.arsenal.length; i++) {
          const cx = startX + i * (cardW + gap);
          if (lx >= cx - 3 && lx <= cx + cardW + 3) {
            selectWeapon(i);
            return true;
          }
        }
      }
    }
    return false;
  }

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    lastTouchTs = performance.now();
    mouse.active = false;
    if (isNickGateBlocking()) {
      window.Leaderboard.openNickModal();
      return;
    }
    window.sfx.init();
    const pt = getCanvasLogicalCoords(e.clientX, e.clientY);
    if (handleCanvasInteractiveZone(pt.x, pt.y, true)) return;
    if (state.mode !== 'playing') {
      touchJust.canvasAction = true;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (performance.now() - lastTouchTs < 700 || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return;
    const pt = getCanvasLogicalCoords(e.clientX, e.clientY);
    mouse.x = pt.x;
    mouse.y = pt.y;
    mouse.active = true;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (performance.now() - lastTouchTs < 700 || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return;
    if (isNickGateBlocking()) {
      window.Leaderboard.openNickModal();
      return;
    }
    const pt = getCanvasLogicalCoords(e.clientX, e.clientY);
    if (e.button === 0) {
      if (handleCanvasInteractiveZone(pt.x, pt.y, false)) return;
      mouse.x = pt.x;
      mouse.y = pt.y;
      mouse.down = true;
      mouse.justClicked = true;
      mouse.active = true;
      window.sfx.init();
    } else if (e.button === 2) {
      mouse.rightJustClicked = true;
      mouse.active = true;
      window.sfx.init();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (state.mode !== 'playing') return;
    cycleWeapon(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  // Tráfico aéreo decorativo cyberpunk en segundo plano
  const bgCars = [
    { key: 'carPolice', x: 260, y: 155, speed: 95, dir: 1 },
    { key: 'carYellow', x: 780, y: 215, speed: -72, dir: -1 },
    { key: 'carRed', x: 520, y: 185, speed: 62, dir: 1 }
  ];

  // Estado global de la campaña
  const GAME_MODES = ['normal', 'hardcore', 'bossrush'];
  const state = {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'stageclear' | 'gameover' | 'victory'
    gameMode: 'normal', // 'normal' | 'hardcore' | 'bossrush'
    stageIndex: 0,
    selectedStartStage: 0,
    meta: window.STAGE_META[0],
    stageBannerTimer: 0,
    bgmNotice: '',
    bgmNoticeTimer: 0,
    commsKey: '',
    commsTimer: 0,
    splitText: '',
    splitDelta: null,
    splitTimer: 0,
    tookDamage: false,
    time: 0,
    stageTime: 0,
    campaignTime: 0,
    timerRunning: false,
    isFullCampaignRun: false,
    lastStageDelta: null,
    lastStageNewPB: false,
    lastCampaignDelta: null,
    lastCampaignNewPB: false,
    records: loadSpeedrunRecords(),
    score: 0,
    stageScore: 0,
    cameraX: 0,
    arenaLocked: false,
    midArenaLocked: false,
    checkpointX: 110,
    shake: 0,
    hitstop: 0,
    parryFlash: 0,
    stageClearDelay: 0,
    bossExplosionQueue: [],
    arsenal: [],
    weaponIndex: 0,
    hardcoreArsenalTimer: 0,
    player: null,
    platforms: [],
    pits: [],
    barrels: [],
    pickups: [],
    hostages: [],
    checkpoints: [],
    enemies: [],
    midBoss: null,
    boss: null,
    bullets: [],
    shells: [],
    particles: [],
    shockwaves: [],
    spriteFX: [],
    floatingTexts: []
  };

  function tr(key, vars) {
    return window.I18N ? window.I18N.t(key, vars) : key;
  }

  function showBgmToast(label) {
    state.bgmNotice = label;
    state.bgmNoticeTimer = 3.2;
  }

  function showStoryComms(key, duration = 5.0) {
    state.commsKey = key;
    state.commsTimer = duration;
  }

  function addScore(pts) {
    state.score += pts;
    state.stageScore += pts;
  }

  function showSplitBanner(label, deltaSec) {
    state.splitText = label;
    state.splitDelta = deltaSec;
    state.splitTimer = 4.2;
  }

  function createPlayer(initialHp = 100, maxHp = 100) {
    return {
      x: 110,
      y: 410,
      vx: 0,
      vy: 0,
      w: 30,
      h: 52,
      standH: 52,
      crouchH: 34,
      crouching: false,
      onGround: false,
      coyoteTimer: 0,
      jumpBuffer: 0,
      dropTimer: 0,
      facing: 1,
      aimAngle: 0,
      fireCooldown: 0,
      muzzleTimer: 0,
      shootAnimTimer: 0,
      hurtTimer: 0,
      parryTimer: 0,
      parryCooldown: 0,
      parryHitThisSwing: false,
      hp: Math.min(maxHp, initialHp),
      maxHp,
      invuln: 0,
      overdriveTimer: 0,
      animTime: 0,
      safeX: 110,
      safeY: 410
    };
  }

  function createEnemy(spec, id, stageScale = 1) {
    const defs = {
      trooper: { w: 34, h: 52, hp: Math.round(46 * stageScale), speed: 94, score: 120, fireDelay: 1.35 },
      commando: { w: 34, h: 52, hp: Math.round(60 * stageScale), speed: 188, score: 160, fireDelay: 1.05 },
      turret: { w: 46, h: 44, hp: Math.round(100 * stageScale), speed: 0, score: 220, fireDelay: 1.60 },
      drone: { w: 44, h: 38, hp: Math.round(40 * stageScale), speed: 128, score: 150, fireDelay: 1.40 }
    };
    const d = defs[spec.type];
    return {
      id,
      type: spec.type,
      x: spec.x,
      y: spec.y,
      baseY: spec.y,
      vx: spec.type === 'trooper' ? -d.speed : 0,
      vy: 0,
      w: d.w,
      h: d.h,
      hp: d.hp,
      maxHp: d.hp,
      speed: d.speed,
      score: d.score,
      onGround: false,
      facing: -1,
      aimAngle: Math.PI,
      fireTimer: 0.5 + Math.random() * d.fireDelay,
      fireDelay: d.fireDelay,
      shootAnim: 0,
      burstLeft: 0,
      burstGap: 0,
      hitFlash: 0,
      animTime: Math.random() * 10,
      phase: Math.random() * Math.PI * 2
    };
  }

  function loadBossRushStage(bossIdx, carryOver = false) {
    const clamped = Math.max(0, Math.min(window.STAGE_META.length - 1, bossIdx));
    const meta = window.STAGE_META[clamped];
    const arenaW = 1160;
    window.LEVEL_WIDTH = arenaW;

    state.stageIndex = clamped;
    state.meta = meta;
    state.cameraX = 0;
    state.arenaLocked = true;
    state.midArenaLocked = false;
    state.checkpointX = 110;
    state.shake = 0;
    state.stageBannerTimer = 2.8;
    state.stageTime = 0;
    state.stageScore = 0;
    if (!carryOver) state.score = 0;
    state.timerRunning = true;
    state.lastStageDelta = null;
    state.lastStageNewPB = false;
    state.stageClearDelay = 0;
    state.bossExplosionQueue = [];

    if (!carryOver || !state.arsenal.length) {
      state.arsenal = window.cloneArsenal();
      state.weaponIndex = 0;
    } else {
      const rockets = state.arsenal[3];
      if (rockets) rockets.ammo = Math.min(rockets.maxAmmo, rockets.ammo + 8);
      const plasma = state.arsenal[2];
      if (plasma) plasma.ammo = Math.min(plasma.maxAmmo, plasma.ammo + 20);
      const shotgun = state.arsenal[1];
      if (shotgun) shotgun.ammo = Math.min(shotgun.maxAmmo, shotgun.ammo + 15);
    }
    syncTouchWeaponLabel();

    const nextHp = (carryOver && state.player && state.player.hp > 0)
      ? Math.min(100, state.player.hp + 45)
      : 100;
    state.player = createPlayer(nextHp, 100);
    state.player.x = 120;
    state.player.safeX = 120;

    state.platforms = [
      { x: 0, y: 496, w: arenaW, h: 90, oneWay: false, style: 'ground' },
      { x: 240, y: 402, w: 210, h: 16, oneWay: true, style: 'catwalk' },
      { x: 440, y: 310, w: 240, h: 16, oneWay: true, style: 'catwalk' },
      { x: 670, y: 402, w: 195, h: 16, oneWay: true, style: 'catwalk' }
    ];
    state.pits = [];
    state.barrels = [
      { x: 340, y: 454, w: 28, h: 42, hp: 30, maxHp: 30, id: 5000 },
      { x: 690, y: 454, w: 28, h: 42, hp: 30, maxHp: 30, id: 5001 }
    ];
    state.pickups = [
      { x: 315, y: 368, type: 'health', label: tr('game.pickupHealth'), bob: 0 },
      { x: 540, y: 276, type: 'rockets', label: tr('game.pickupRockets'), bob: 1.5 }
    ];
    state.hostages = [];
    state.checkpoints = [];
    state.enemies = [];
    state.midBoss = null;
    state.boss = createBossState({
      name: meta.bossName,
      archetype: meta.bossArchetype || 'guardian',
      x: arenaW - 310,
      y: 255,
      w: 176,
      h: 136,
      hp: meta.bossHp,
      maxHp: meta.bossHp,
      speed: meta.bossSpeed,
      fireScale: meta.bossFireScale,
      filter: meta.bossFilter,
      arenaTriggerX: 0,
      arenaMinX: 60,
      minPatrolX: arenaW - 435,
      maxPatrolX: arenaW - 200,
      active: true,
      defeated: false
    }, false);
    state.bullets = [];
    state.shells = [];
    state.particles = [];
    state.shockwaves = [];
    state.spriteFX = [];
    state.floatingTexts = [];

    window.sfx.playBGM('boss', true);
    showBgmToast(`♪ BGM: ${window.sfx.getTrackTitle('boss')}`);
    showStoryComms(`stage.${meta.id}.boss`, 4.2);
    prewarmStageTextures(meta);
    buildPlatformGrid();
    refreshNearPlatforms();
    if (window.Leaderboard && typeof window.Leaderboard.setActiveMode === 'function') {
      window.Leaderboard.setActiveMode('bossrush');
    }
  }

  function createBossState(raw, isHardcore) {
    const hp = isHardcore ? Math.round(raw.hp * 1.18) : raw.hp;
    return {
      ...raw,
      archetype: raw.archetype || 'guardian',
      hp,
      maxHp: hp,
      fireScale: isHardcore ? raw.fireScale * 0.82 : raw.fireScale,
      baseY: raw.y,
      id: 9999,
      dir: -1,
      attackTimer: 1.25,
      pattern: 0,
      hitFlash: 0,
      aimAngle: Math.PI,
      burstLeft: 0,
      burstGap: 0,
      dashPhase: 'none',
      dashTimer: 0,
      dashDir: -1,
      dashDropTimer: 0,
      laserPhase: 'none',
      laserTimer: 0,
      laserAngle: Math.PI,
      laserSpread: 0,
      laserHitTick: 0,
      slamPhase: 'none',
      slamTimer: 0,
      spiralPhase: 0,
      phase2: false,
      satAngle: 0,
      arenaLeft: (raw.arenaMinX || 60) + 36,
      arenaRight: (raw.maxPatrolX || 960) + 20
    };
  }

  function loadStage(stageIdx, carryOver = false) {
    if (state.gameMode === 'bossrush') {
      loadBossRushStage(stageIdx, carryOver);
      return;
    }

    const clamped = Math.max(0, Math.min(window.STAGE_META.length - 1, stageIdx));
    const lvl = window.buildLevel(clamped);
    const isHardcore = state.gameMode === 'hardcore';
    const stageEnemyScale = (1 + clamped * 0.12) * (isHardcore ? 1.25 : 1);

    state.stageIndex = clamped;
    state.meta = lvl.meta;
    state.cameraX = 0;
    state.arenaLocked = false;
    state.midArenaLocked = false;
    state.checkpointX = 110;
    state.shake = 0;
    state.stageBannerTimer = 3.4;
    state.stageTime = 0;
    state.stageScore = 0;
    if (!carryOver) state.score = 0;
    state.timerRunning = true;
    state.lastStageDelta = null;
    state.lastStageNewPB = false;
    state.hardcoreArsenalTimer = 0;
    state.stageClearDelay = 0;
    state.bossExplosionQueue = [];

    if (!carryOver || !state.arsenal.length) {
      state.arsenal = window.cloneArsenal();
      state.weaponIndex = isHardcore ? 1 : 0;
    } else {
      if (isHardcore) {
        state.weaponIndex = 1;
      }
      const rockets = state.arsenal[3];
      if (rockets) {
        rockets.ammo = Math.min(rockets.maxAmmo, rockets.ammo + (isHardcore ? 3 : 8));
      }
    }
    syncTouchWeaponLabel();

    const maxHp = isHardcore ? 60 : 100;
    const nextHp = (carryOver && state.player && state.player.hp > 0)
      ? Math.min(maxHp, state.player.hp + (isHardcore ? 20 : 50))
      : maxHp;

    state.player = createPlayer(nextHp, maxHp);
    state.platforms = lvl.platforms;
    state.pits = lvl.pits;
    state.barrels = lvl.barrels.map((b, idx) => ({ ...b, maxHp: b.hp, id: 5000 + idx }));
    const stagePickups = isHardcore
      ? lvl.pickups.filter((_, idx) => idx % 3 === 0)
      : lvl.pickups;
    state.pickups = stagePickups.map((p) => ({ ...p, bob: Math.random() * 6.28 }));
    state.hostages = (lvl.hostages || []).map((h, idx) => ({
      ...h,
      id: 7000 + idx,
      w: 32,
      h: 46,
      freed: false,
      runTimer: 0
    }));
    state.checkpoints = isHardcore ? [] : (lvl.checkpoints || []).map((cp) => ({ ...cp }));
    state.enemies = lvl.enemies.map((e, idx) => {
      const en = createEnemy(e, idx + 1, stageEnemyScale);
      if (isHardcore) en.fireDelay *= 0.80;
      return en;
    });
    state.midBoss = lvl.midBoss ? {
      ...lvl.midBoss,
      hp: isHardcore ? Math.round(lvl.midBoss.hp * 1.2) : lvl.midBoss.hp,
      maxHp: isHardcore ? Math.round(lvl.midBoss.hp * 1.2) : lvl.midBoss.maxHp,
      baseY: lvl.midBoss.y,
      id: 8888,
      dir: -1,
      attackTimer: 1.2,
      pattern: 0,
      hitFlash: 0,
      aimAngle: Math.PI
    } : null;
    state.boss = createBossState(lvl.boss, isHardcore);
    state.bullets = [];
    state.shells = [];
    state.particles = [];
    state.shockwaves = [];
    state.spriteFX = [];
    state.floatingTexts = [];

    window.sfx.playBGM(state.meta.bgmKey, true);
    showBgmToast(`♪ BGM: ${window.sfx.getTrackTitle(state.meta.bgmKey)}`);
    showStoryComms(`stage.${lvl.meta.id}.brief`, 5.4);
    prewarmStageTextures(lvl.meta);
    buildPlatformGrid();
    refreshNearPlatforms();
    if (window.Leaderboard) {
      if (typeof window.Leaderboard.setActiveMode === 'function') {
        window.Leaderboard.setActiveMode(state.gameMode);
      }
      if (typeof window.Leaderboard.setActiveCategory === 'function') {
        window.Leaderboard.setActiveCategory(state.isFullCampaignRun ? 'campaign' : `stage_${clamped + 1}`);
      }
    }
  }

  function respawnFromCheckpoint() {
    state.arenaLocked = false;
    state.midArenaLocked = false;
    state.bullets = [];
    const maxHp = state.gameMode === 'hardcore' ? 60 : 100;
    state.player = createPlayer(maxHp, maxHp);
    state.player.x = state.checkpointX;
    state.player.y = 410;
    state.player.safeX = state.checkpointX;
    state.player.safeY = 410;
    state.player.invuln = 2.0;
    state.cameraX = Math.max(0, Math.min(window.LEVEL_WIDTH - W, state.checkpointX - W * 0.3));

    const rockets = state.arsenal[3];
    if (rockets && rockets.ammo < 10) {
      rockets.ammo = 10;
    }

    if (state.boss && !state.boss.defeated) {
      state.boss.active = false;
      state.boss.hp = state.boss.maxHp;
    }
    if (state.midBoss && !state.midBoss.defeated) {
      state.midBoss.active = false;
      state.midBoss.hp = state.midBoss.maxHp;
    }

    window.sfx.playBGM(state.meta.bgmKey, false);
    refreshNearPlatforms();
    addFloatingText(state.player.x + 15, state.player.y - 20, tr('game.respawnCp'), '#38bdf8');
  }

  function startCampaign(startStage = 0) {
    state.score = 0;
    state.campaignTime = 0;
    state.tookDamage = false;
    state.splitTimer = 0;
    if (state.gameMode === 'bossrush') {
      state.isFullCampaignRun = true;
      state.lastCampaignDelta = null;
      state.lastCampaignNewPB = false;
      state.arsenal = window.cloneArsenal();
      state.weaponIndex = 0;
      loadBossRushStage(0, false);
      state.mode = 'playing';
      return;
    }
    state.isFullCampaignRun = (startStage === 0);
    state.lastCampaignDelta = null;
    state.lastCampaignNewPB = false;
    state.hardcoreArsenalTimer = 0;
    state.arsenal = window.cloneArsenal();
    state.weaponIndex = state.gameMode === 'hardcore' ? 1 : 0;
    loadStage(startStage, false);
    state.mode = 'playing';
  }

  function addSpriteFX(key, x, y, frameW, frameH, frames, fps = 16, scale = 1.6, startFrame = 0, rotation = 0) {
    if (state.spriteFX.length >= MAX_SPRITE_FX) {
      const old = state.spriteFX[0];
      swapRemove(state.spriteFX, 0);
      if (fxPool.length < MAX_SPRITE_FX) fxPool.push(old);
    }
    const fx = fxPool.length > 0 ? fxPool.pop() : {};
    fx.key = key;
    fx.x = x;
    fx.y = y;
    fx.frameW = frameW;
    fx.frameH = frameH;
    fx.frames = frames;
    fx.startFrame = startFrame;
    fx.fps = fps;
    fx.scale = scale;
    fx.rotation = rotation;
    fx.elapsed = 0;
    state.spriteFX.push(fx);
  }

  function isWeaponUnlocked(index) {
    return state.gameMode !== 'hardcore' || index === 1 || state.hardcoreArsenalTimer > 0;
  }

  function selectWeapon(index) {
    if (index < 0 || index >= state.arsenal.length) return;
    if (!isWeaponUnlocked(index)) {
      addFloatingText(state.player.x + state.player.w / 2, state.player.y - 16, tr('game.hcLocked'), '#fb923c');
      return;
    }
    const w = state.arsenal[index];
    if (!w.infinite && w.ammo <= 0) {
      addFloatingText(state.player.x + state.player.w / 2, state.player.y - 14, tr('game.noAmmo'), '#f87171');
      return;
    }
    if (state.weaponIndex !== index) {
      state.weaponIndex = index;
      addFloatingText(state.player.x + state.player.w / 2, state.player.y - 16, tr(`weapon.${w.id}`), w.color);
      syncTouchWeaponLabel();
    }
  }

  function cycleWeapon(step) {
    const len = state.arsenal.length;
    for (let tries = 0; tries < len; tries++) {
      const next = (state.weaponIndex + step * (tries + 1) + len * 4) % len;
      const cand = state.arsenal[next];
      if (isWeaponUnlocked(next) && (cand.infinite || cand.ammo > 0)) {
        selectWeapon(next);
        return;
      }
    }
  }

  function addFloatingText(x, y, text, color = '#fbbf24') {
    if (state.floatingTexts.length >= MAX_FLOAT_TEXTS) {
      const old = state.floatingTexts[0];
      swapRemove(state.floatingTexts, 0);
      if (floatTextPool.length < MAX_FLOAT_TEXTS) floatTextPool.push(old);
    }
    const ft = floatTextPool.length > 0 ? floatTextPool.pop() : {};
    ft.x = x;
    ft.y = y;
    ft.text = text;
    ft.color = color;
    ft.life = 1.0;
    state.floatingTexts.push(ft);
  }

  function spawnParticles(x, y, count, color, speedMin = 40, speedMax = 210, life = 0.45, size = 3.5, gravityScale = 0.35) {
    if (!getSetting('particles', true)) return;
    const room = MAX_PARTICLES - state.particles.length;
    if (room <= 0) return;
    const n = Math.min(count, room);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speedMin + Math.random() * (speedMax - speedMin);
      const pt = particlePool.length > 0 ? particlePool.pop() : {};
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(a) * s;
      pt.vy = Math.sin(a) * s;
      pt.life = life * (0.65 + Math.random() * 0.6);
      pt.maxLife = life;
      pt.color = color;
      pt.size = size * (0.7 + Math.random() * 0.7);
      pt.gravityScale = gravityScale;
      state.particles.push(pt);
    }
  }

  function addShockwave(x, y, maxRadius, color) {
    if (state.shockwaves.length >= MAX_SHOCKWAVES) {
      const old = state.shockwaves[0];
      swapRemove(state.shockwaves, 0);
      if (shockwavePool.length < MAX_SHOCKWAVES) shockwavePool.push(old);
    }
    const sw = shockwavePool.length > 0 ? shockwavePool.pop() : {};
    sw.x = x;
    sw.y = y;
    sw.radius = 6;
    sw.maxRadius = maxRadius;
    sw.color = color;
    sw.life = 1.0;
    state.shockwaves.push(sw);
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function circleHitsRect(cx, cy, cr, r) {
    const nearX = Math.max(r.x, Math.min(cx, r.x + r.w));
    const nearY = Math.max(r.y, Math.min(cy, r.y + r.h));
    const dx = cx - nearX;
    const dy = cy - nearY;
    return dx * dx + dy * dy <= cr * cr;
  }

  function triggerExplosion(x, y, radius, damage, hurtPlayer = false) {
    window.sfx.explosion();
    state.shake = Math.max(state.shake, 16);
    addShockwave(x, y, radius, '#fb923c');
    addShockwave(x, y, radius * 0.65, '#fef08a');
    addSpriteFX('explosionBig', x, y, 48, 48, 8, 18, Math.max(2.5, radius / 30));
    addSpriteFX('explosion', x - 22, y - 12, 40, 38, 6, 17, 2.1, 1);
    addSpriteFX('explosion', x + 22, y + 8, 40, 38, 6, 17, 2.1, 1);
    spawnParticles(x, y, 28, '#fb923c', 70, 360, 0.58, 5.5, 0.25);
    spawnParticles(x, y, 18, '#fef08a', 50, 250, 0.42, 4.2, 0.1);

    const expEnemies = nearEnemies.length > 0 ? nearEnemies : state.enemies;
    for (let i = 0; i < expEnemies.length; i++) {
      const e = expEnemies[i];
      if (e.hp <= 0) continue;
      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      const dist = Math.hypot(cx - x, cy - y);
      if (dist <= radius + Math.max(e.w, e.h) * 0.4) {
        const falloff = dist <= radius * 0.65 ? 1.0 : 0.75;
        damageEnemy(e, Math.round(damage * falloff), Math.sign(cx - x || 1) * 280);
      }
    }

    if (state.midBoss && state.midBoss.active && !state.midBoss.defeated) {
      const mb = state.midBoss;
      if (circleHitsRect(x, y, radius, mb)) {
        damageMidBoss(damage);
        addFloatingText(x, y - 18, tr('game.critHit', { dmg: damage }), '#fb7185');
      }
    }

    if (state.boss && state.boss.active && !state.boss.defeated) {
      const b = state.boss;
      if (circleHitsRect(x, y, radius, b)) {
        damageBoss(damage);
        addFloatingText(x, y - 18, tr('game.critHit', { dmg: damage }), '#fb7185');
      }
    }

    const expBarrels = nearBarrels.length > 0 ? nearBarrels : state.barrels;
    const rSq = radius * radius;
    for (let i = 0; i < expBarrels.length; i++) {
      const br = expBarrels[i];
      if (br.hp <= 0) continue;
      const bcx = br.x + br.w * 0.5;
      const bcy = br.y + br.h * 0.5;
      const bdx = bcx - x;
      const bdy = bcy - y;
      if (bdx * bdx + bdy * bdy <= rSq) {
        br.hp = 0;
        setTimeout(() => {
          if (state.mode === 'playing') {
            triggerExplosion(bcx, bcy, 118, 95, true);
          }
        }, 70);
      }
    }

    if (hurtPlayer && state.player) {
      const p = state.player;
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      const pdx = pcx - x;
      const pdy = pcy - y;
      const pr = radius * 0.8;
      if (pdx * pdx + pdy * pdy <= pr * pr) {
        damagePlayer(18);
      }
    }
  }

  function damageEnemy(e, amount, knockbackVx = 0) {
    if (e.hp <= 0) return;
    e.hp -= amount;
    e.hitFlash = 0.12;
    if (e.type !== 'turret') {
      e.vx += knockbackVx * 0.45;
    }
    window.sfx.hit();

    if (e.hp <= 0) {
      addScore(e.score);
      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      addSpriteFX('explosionEnemy', cx, cy, 55, 52, 6, 16, 1.55);
      addSpriteFX('explosion', cx, cy, 40, 38, 6, 18, 1.45, 1);
      spawnParticles(cx, cy, 14, '#f97316', 50, 230, 0.45, 4.0, 0.4);
      addFloatingText(cx, cy - 12, `+${e.score}`, '#fde047');

      const dropChance = state.gameMode === 'hardcore' ? 0.08 : 0.25;
      if (Math.random() < dropChance) {
        const dropRocket = Math.random() < 0.55;
        state.pickups.push({
          x: cx - 13,
          y: e.y + e.h - 26,
          type: dropRocket ? 'rockets' : 'health',
          label: dropRocket ? tr('game.pickupRockets') : tr('game.pickupHealthDrop'),
          bob: Math.random() * 6.28
        });
      }
    }
  }

  function damageMidBoss(amount) {
    const mb = state.midBoss;
    if (!mb || mb.defeated) return;
    mb.hp -= amount;
    mb.hitFlash = 0.1;
    window.sfx.hit();

    if (mb.hp <= 0) {
      mb.hp = 0;
      mb.defeated = true;
      state.midArenaLocked = false;
      addScore(850);
      const cx = mb.x + mb.w * 0.5;
      const cy = mb.y + mb.h * 0.5;
      triggerExplosion(cx, cy, 145, 0, false);
      addFloatingText(cx, cy - 28, tr('game.destroyed', { pts: 850, name: mb.name }), '#fbbf24');

      const prevMid = state.records.midSplits ? state.records.midSplits[state.stageIndex] : null;
      const midDelta = prevMid !== null ? (state.stageTime - prevMid) : null;
      if (state.gameMode === 'normal' && (prevMid === null || state.stageTime < prevMid)) {
        state.records.midSplits[state.stageIndex] = state.stageTime;
        saveSpeedrunRecords(state.records);
      }
      showSplitBanner(`${tr('hud.splitLabel')} ${formatSpeedrunTime(state.stageTime)}`, midDelta);

      // Soltar botín garantizado al vencer al Sub-Jefe (reducido en Hardcore)
      if (state.gameMode === 'hardcore') {
        state.pickups.push({ x: cx - 12, y: 458, type: 'health', label: tr('game.pickupHealth'), bob: 0 });
      } else {
        state.pickups.push(
          { x: cx - 36, y: 458, type: 'rockets', label: tr('game.pickupRockets'), bob: 0 },
          { x: cx + 12, y: 458, type: 'overdrive', label: tr('game.pickupOverdrive'), bob: 1.5 }
        );
      }
    }
  }

  function damageBoss(amount) {
    const b = state.boss;
    if (!b || b.defeated) return;
    b.hp -= amount;
    b.hitFlash = 0.1;
    window.sfx.hit();

    if (b.hp <= 0) {
      b.hp = 0;
      b.defeated = true;
      // Congelar el cronómetro exactamente en el golpe final al Jefe (Boss Split exacto)
      state.timerRunning = false;
      const isHardcore = state.gameMode === 'hardcore';
      const isBossRush = state.gameMode === 'bossrush';

      const bonus = 1500 + state.stageIndex * 400;
      addScore(bonus);

      let submitCampaignSec = null;
      let campaignTotalScore = state.score;
      let hasAllStageScores = false;

      if (isBossRush) {
        if (state.stageIndex === window.STAGE_META.length - 1) {
          submitCampaignSec = state.campaignTime;
          const prevBr = state.records.bossRushPB;
          state.lastCampaignDelta = prevBr !== null ? (submitCampaignSec - prevBr) : null;
          if (prevBr === null || submitCampaignSec < prevBr) {
            state.records.bossRushPB = submitCampaignSec;
            state.lastCampaignNewPB = true;
          }
          showSplitBanner(`${tr('hud.splitLabel')} ${formatSpeedrunTime(state.campaignTime)}`, state.lastCampaignDelta);
        } else {
          showSplitBanner(`${tr('hud.splitLabel')} ${formatSpeedrunTime(state.campaignTime)}`, null);
        }
      } else {
        const pbArr = isHardcore ? state.records.hardcoreStagePBs : state.records.stagePBs;
        const scArr = isHardcore ? state.records.hardcoreStageScores : state.records.stageScores;
        const prevStagePB = pbArr[state.stageIndex];
        state.lastStageDelta = prevStagePB !== null ? (state.stageTime - prevStagePB) : null;
        if (prevStagePB === null || state.stageTime < prevStagePB) {
          pbArr[state.stageIndex] = state.stageTime;
          state.lastStageNewPB = true;
        }
        if (scArr[state.stageIndex] === null || state.stageScore > scArr[state.stageIndex]) {
          scArr[state.stageIndex] = state.stageScore;
        }
        showSplitBanner(`${tr('hud.splitLabel')} ${formatSpeedrunTime(state.stageTime)}`, state.lastStageDelta);

        const allFiveCleared = pbArr.every((t) => typeof t === 'number' && Number.isFinite(t));
        const combinedStageTimeSec = allFiveCleared
          ? pbArr.reduce((acc, t) => acc + t, 0)
          : null;

        hasAllStageScores = scArr.every((s) => typeof s === 'number' && Number.isFinite(s));
        if (hasAllStageScores) {
          campaignTotalScore = scArr.reduce((acc, s) => acc + s, 0);
        }

        if (state.stageIndex === window.STAGE_META.length - 1 && state.isFullCampaignRun) {
          submitCampaignSec = state.campaignTime;
          campaignTotalScore = Math.max(state.score, campaignTotalScore);
        } else if (allFiveCleared && (state.lastStageNewPB || (isHardcore ? state.records.hardcoreCampaignPB === null : state.records.campaignPB === null))) {
          submitCampaignSec = combinedStageTimeSec;
        }

        if (submitCampaignSec !== null) {
          const prevCampPB = isHardcore ? state.records.hardcoreCampaignPB : state.records.campaignPB;
          state.lastCampaignDelta = prevCampPB !== null ? (submitCampaignSec - prevCampPB) : null;
          if (prevCampPB === null || submitCampaignSec < prevCampPB) {
            if (isHardcore) state.records.hardcoreCampaignPB = submitCampaignSec;
            else state.records.campaignPB = submitCampaignSec;
            state.lastCampaignNewPB = true;
          }
        }
      }
      saveSpeedrunRecords(state.records);

      const shouldSubmitRemote = !isBossRush || state.stageIndex === window.STAGE_META.length - 1;
      if (shouldSubmitRemote && window.Leaderboard && typeof window.Leaderboard.submitRun === 'function') {
        try {
          Promise.resolve(window.Leaderboard.submitRun({
            stageIndex: state.stageIndex,
            stageTimeSec: state.stageTime,
            stageScore: state.stageScore,
            campaignTimeSec: submitCampaignSec,
            campaignScore: campaignTotalScore,
            hasAllStageScores,
            isFullCampaign: submitCampaignSec !== null,
            score: state.score,
            gameMode: state.gameMode,
            noHit: !state.tookDamage,
            proof: {
              bossDefeated: true,
              bossesCleared: isBossRush ? state.stageIndex + 1 : 1
            }
          })).catch(() => {});
        } catch (_) {}
      }
      const cx = b.x + b.w * 0.5;
      const cy = b.y + b.h * 0.5;

      // Limpiar proyectiles y drones activos al caer el jefe para evitar golpes post-victoria
      state.bullets = state.bullets.filter((bl) => bl.fromPlayer);
      state.enemies = [];

      triggerExplosion(cx, cy, 165, 0, false);
      state.bossExplosionQueue = [
        { timer: 0.22, x: cx - 45, y: cy + 20, r: 120 },
        { timer: 0.45, x: cx + 45, y: cy - 15, r: 130 }
      ];
      addFloatingText(cx, cy - 35, tr('game.destroyed', { pts: bonus, name: b.name }), '#34d399');

      window.sfx.playBGM('stageclear', true);
      showBgmToast(`♪ BGM: ${window.sfx.getTrackTitle('stageclear')}`);

      // Temporizador determinista ligado a update(dt) para evitar bloqueos si se pausa o reinicia
      state.stageClearDelay = 1.5;
    }
  }

  function damagePlayer(amount) {
    const p = state.player;
    if (p.invuln > 0 || state.mode !== 'playing') return;
    const finalAmt = state.gameMode === 'hardcore' ? Math.round(amount * 1.25) : amount;
    state.tookDamage = true;
    p.hp = Math.max(0, p.hp - finalAmt);
    p.invuln = 1.15;
    p.hurtTimer = 0.28;
    state.shake = Math.max(state.shake, 8);
    spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 14, '#ef4444', 50, 200, 0.45, 4, 0.3);
    window.sfx.hit();

    if (p.hp <= 0) {
      addSpriteFX('explosionBig', p.x + p.w * 0.5, p.y + p.h * 0.5, 48, 48, 8, 16, 2.2);
      state.mode = 'gameover';
      window.sfx.explosion();
    }
  }

  function firePlayerWeapon() {
    const p = state.player;
    const w = state.arsenal[state.weaponIndex];
    if (!w.infinite && w.ammo <= 0) {
      selectWeapon(isWeaponUnlocked(0) ? 0 : 1);
      return;
    }

    const rateScale = p.overdriveTimer > 0 ? 0.72 : 1.0;
    const dmgScale = p.overdriveTimer > 0 ? 1.45 : 1.0;
    p.fireCooldown = w.fireRate * rateScale;
    p.muzzleTimer = 0.07;
    p.shootAnimTimer = 0.32;

    if (!w.infinite) {
      w.ammo -= 1;
    }

    const shoulderX = p.x + p.w * 0.5;
    const shoulderY = p.y + (p.crouching ? 16 : 21);
    const barrelLen = 24;
    const muzzleX = shoulderX + Math.cos(p.aimAngle) * barrelLen;
    const muzzleY = shoulderY + Math.sin(p.aimAngle) * barrelLen;

    for (let i = 0; i < w.pellets; i++) {
      const offset = w.pellets === 1
        ? (Math.random() - 0.5) * w.spread
        : ((i / (w.pellets - 1)) - 0.5) * w.spread + (Math.random() - 0.5) * 0.04;
      const ang = p.aimAngle + offset;
      const spd = w.speed * (w.pellets > 1 ? 0.9 + Math.random() * 0.2 : 1.0);

      state.bullets.push({
        fromPlayer: true,
        weaponId: w.id,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        angle: ang,
        radius: w.radius,
        damage: Math.round(w.damage * dmgScale),
        color: w.color,
        glow: w.glow,
        life: w.life,
        age: 0,
        pierce: w.pierce,
        explosive: w.explosive,
        hitIds: w.pierce > 1 ? new Set() : null
      });
    }

    if (w.ejectShell && getSetting('particles', true)) {
      if (state.shells.length >= MAX_SHELLS) {
        const oldS = state.shells[0];
        swapRemove(state.shells, 0);
        if (shellPool.length < MAX_SHELLS) shellPool.push(oldS);
      }
      const sh = shellPool.length > 0 ? shellPool.pop() : {};
      sh.x = shoulderX - p.facing * 4;
      sh.y = shoulderY - 2;
      sh.vx = -p.facing * (70 + Math.random() * 65);
      sh.vy = -160 - Math.random() * 80;
      sh.rot = Math.random() * 6.28;
      sh.vrot = (Math.random() - 0.5) * 18;
      sh.life = 1.6;
      state.shells.push(sh);
    }

    p.vx -= Math.cos(p.aimAngle) * w.recoil * 0.35;
    state.shake = Math.max(state.shake, w.shake);
    spawnParticles(muzzleX, muzzleY, w.pellets > 1 ? 9 : 4, w.color, 50, 170, 0.16, 3.0, 0);

    if (window.sfx[w.sound]) {
      window.sfx[w.sound]();
    }

    if (!w.infinite && w.ammo <= 0) {
      addFloatingText(p.x + p.w * 0.5, p.y - 18, tr('game.rocketsEmpty'), '#fb7185');
      selectWeapon(isWeaponUnlocked(0) ? 0 : 1);
    }
  }

  function isStandingOnOneWayOnly(entity) {
    const footY = entity.y + entity.h;
    let onOneWay = false;
    for (const plat of state.platforms) {
      if (entity.x + entity.w <= plat.x || entity.x >= plat.x + plat.w) continue;
      if (Math.abs(footY - plat.y) <= 3) {
        if (!plat.oneWay) return false;
        onOneWay = true;
      }
    }
    return onOneWay;
  }

  function canStandUp(p) {
    const diff = p.standH - p.crouchH;
    const headBox = { x: p.x + 2, y: p.y - diff, w: p.w - 4, h: diff };
    for (const plat of state.platforms) {
      if (plat.oneWay) continue;
      if (rectsOverlap(headBox, plat)) return false;
    }
    return true;
  }

  function resolvePlatformCollisions(entity) {
    const plats = nearSolidPlatforms.length > 0 ? nearSolidPlatforms : state.platforms;
    for (let i = 0; i < plats.length; i++) {
      const plat = plats[i];
      if (plat.oneWay) continue;
      if (!rectsOverlap(entity, plat)) continue;

      const overlapLeft = (entity.x + entity.w) - plat.x;
      const overlapRight = (plat.x + plat.w) - entity.x;
      const overlapTop = (entity.y + entity.h) - plat.y;
      const overlapBottom = (plat.y + plat.h) - entity.y;
      const horizOverlap = Math.min(overlapLeft, overlapRight);
      const vertOverlap = Math.min(overlapTop, overlapBottom);

      // Evitar teletransporte horizontal si el solapamiento es mínimo por arriba/abajo sobre un suelo ancho
      if (vertOverlap <= 8 || horizOverlap > 44) continue;

      if (entity.vx > 0 && overlapLeft <= overlapRight + 4) {
        entity.x = plat.x - entity.w;
        entity.vx = 0;
      } else if (entity.vx < 0 && overlapRight <= overlapLeft + 4) {
        entity.x = plat.x + plat.w;
        entity.vx = 0;
      } else if (overlapLeft < overlapRight) {
        entity.x = plat.x - entity.w;
        entity.vx = 0;
      } else {
        entity.x = plat.x + plat.w;
        entity.vx = 0;
      }
    }
  }

  function resolveVerticalCollisions(entity, prevBottom, dropping = false) {
    entity.onGround = false;
    const plats = nearPlatforms.length > 0 ? nearPlatforms : state.platforms;
    for (let i = 0; i < plats.length; i++) {
      const plat = plats[i];
      if (!rectsOverlap(entity, plat)) continue;

      if (plat.oneWay) {
        if (!dropping && entity.vy >= 0 && prevBottom <= plat.y + 12) {
          entity.y = plat.y - entity.h;
          entity.vy = 0;
          entity.onGround = true;
        }
      } else {
        if (entity.vy >= 0 && prevBottom <= plat.y + 16) {
          entity.y = plat.y - entity.h;
          entity.vy = 0;
          entity.onGround = true;
        } else if (entity.vy < 0 && prevBottom - entity.h >= plat.y + plat.h - 16) {
          entity.y = plat.y + plat.h;
          entity.vy = 0;
        }
      }
    }
  }

  function onParrySuccess(fxX, fxY, label, isBoostOnly = false) {
    const p = state.player;
    p.parryHitThisSwing = true;
    p.parryCooldown = 0.08;
    p.invuln = Math.max(p.invuln, 0.42);
    if (!isBoostOnly) {
      p.hp = Math.min(p.maxHp, p.hp + 20);
      addScore(300);
    }
    state.hitstop = isBoostOnly ? 0.036 : 0.068;
    state.parryFlash = isBoostOnly ? 0.11 : 0.19;
    state.shake = Math.max(state.shake, 11);
    addShockwave(fxX, fxY, 74, '#fde047');
    addSpriteFX('fxCharged', fxX, fxY, 63, 48, 6, 24, 1.55);
    addFloatingText(fxX, fxY - 18, label, '#fde047');
    window.sfx.parryHit();
  }

  function processParryWindow() {
    const p = state.player;
    if (!p || p.parryTimer <= 0 || p.parryHitThisSwing) return;

    const pCenterX = p.x + p.w * 0.5;
    const pCenterY = p.y + p.h * 0.45;
    const parryX = pCenterX + Math.cos(p.aimAngle) * 24;
    const parryY = pCenterY + Math.sin(p.aimAngle) * 24;
    const parryR = 46;

    // 1) Reflejar proyectiles enemigos hacia la mira (estilo ULTRAKILL)
    for (let i = 0; i < state.bullets.length; i++) {
      const bl = state.bullets[i];
      if (bl.fromPlayer) continue;
      const fdx = bl.x - parryX;
      const fdy = bl.y - parryY;
      const fLim = parryR + bl.radius;
      const bdx = bl.x - pCenterX;
      const bdy = bl.y - pCenterY;
      const bLim = 36 + bl.radius;
      if (fdx * fdx + fdy * fdy <= fLim * fLim || bdx * bdx + bdy * bdy <= bLim * bLim) {
        bl.fromPlayer = true;
        bl.vx = Math.cos(p.aimAngle) * 1020;
        bl.vy = Math.sin(p.aimAngle) * 1020;
        bl.angle = p.aimAngle;
        bl.damage = 145;
        bl.explosive = 95;
        bl.radius = 9;
        bl.pierce = 2;
        bl.color = '#fef08a';
        bl.glow = '#38bdf8';
        bl.life = 2.6;
        bl.age = 0;
        if (bl.hitIds) bl.hitIds.clear();
        else bl.hitIds = new Set();
        bl.parried = true;
        bl.gravity = 0;
        bl.bounces = 0;
        bl.homing = 0;
        bl.groundWave = false;
        bl.style = 'parried';
        onParrySuccess(bl.x, bl.y, tr('game.parry'), false);
        return;
      }
    }

    // 2) Impulso de proyectil propio (Projectile Boost al disparar escopeta/blaster)
    for (let i = 0; i < state.bullets.length; i++) {
      const bl = state.bullets[i];
      if (!bl.fromPlayer || bl.boosted || bl.age > 0.16) continue;
      const bdx = bl.x - parryX;
      const bdy = bl.y - parryY;
      if (bdx * bdx + bdy * bdy <= 2704) {
        bl.vx *= 1.5;
        bl.vy *= 1.5;
        bl.damage = Math.round(bl.damage * 1.8 + 40);
        bl.explosive = Math.max(bl.explosive, 76);
        bl.radius = Math.max(bl.radius, 7);
        bl.color = '#fde047';
        bl.glow = '#f97316';
        bl.boosted = true;
        onParrySuccess(bl.x, bl.y, tr('game.projBoost'), true);
        return;
      }
    }

    // 3) Parry cuerpo a cuerpo a enemigos o jefes cercanos
    const meleeCircle = { x: parryX, y: parryY, r: 44 };
    const parryEnemies = nearEnemies.length > 0 ? nearEnemies : state.enemies;
    for (let i = 0; i < parryEnemies.length; i++) {
      const e = parryEnemies[i];
      if (e.hp > 0 && circleHitsRect(meleeCircle.x, meleeCircle.y, meleeCircle.r, e)) {
        damageEnemy(e, 135, Math.cos(p.aimAngle) * 340);
        onParrySuccess(e.x + e.w * 0.5, e.y + e.h * 0.4, tr('game.parry'), false);
        return;
      }
    }
    if (state.midBoss && state.midBoss.active && !state.midBoss.defeated) {
      if (circleHitsRect(meleeCircle.x, meleeCircle.y, meleeCircle.r, state.midBoss)) {
        damageMidBoss(135);
        onParrySuccess(parryX, parryY, tr('game.parry'), false);
        return;
      }
    }
    if (state.boss && state.boss.active && !state.boss.defeated) {
      if (circleHitsRect(meleeCircle.x, meleeCircle.y, meleeCircle.r, state.boss)) {
        damageBoss(135);
        onParrySuccess(parryX, parryY, tr('game.parry'), false);
        return;
      }
    }
  }

  function updatePlayer(dt) {
    const p = state.player;
    p.animTime += dt;
    p.invuln = Math.max(0, p.invuln - dt);
    p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.muzzleTimer = Math.max(0, p.muzzleTimer - dt);
    p.shootAnimTimer = Math.max(0, p.shootAnimTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.dropTimer = Math.max(0, p.dropTimer - dt);
    p.parryTimer = Math.max(0, p.parryTimer - dt);
    p.parryCooldown = Math.max(0, p.parryCooldown - dt);

    const binds = getSetting('keybinds', {
      left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', shoot: 'KeyJ', parry: 'KeyF', weaponNext: 'KeyQ'
    });

    if (justPressed['Digit1']) selectWeapon(0);
    if (justPressed['Digit2']) selectWeapon(1);
    if (justPressed['Digit3']) selectWeapon(2);
    if (justPressed['Digit4']) selectWeapon(3);
    if (justPressed[binds.weaponNext] || justPressed['KeyE'] || gpState.rbPressed || touchJust.weapon) cycleWeapon(1);
    if (gpState.lbPressed) cycleWeapon(-1);

    const moveLeft = keys[binds.left] || keys['ArrowLeft'] || gpState.left || touchInput.left;
    const moveRight = keys[binds.right] || keys['ArrowRight'] || gpState.right || touchInput.right;
    const holdDown = keys[binds.down] || keys['ArrowDown'] || gpState.down || touchInput.down;
    const holdUp = keys[binds.jump] || keys['ArrowUp'] || gpState.up || touchInput.up;
    const dropKeyJust = justPressed['Space'] || gpState.jumpPressed || touchJust.jump;
    const jumpPressed = dropKeyJust || justPressed[binds.jump] || justPressed['ArrowUp'];

    const wantCrouch = holdDown && p.onGround;
    if (wantCrouch && !p.crouching) {
      p.y += p.standH - p.crouchH;
      p.h = p.crouchH;
      p.crouching = true;
    } else if (!wantCrouch && p.crouching && canStandUp(p)) {
      p.y -= p.standH - p.crouchH;
      p.h = p.standH;
      p.crouching = false;
    }

    const maxSpeed = p.crouching ? 125 : 285;
    const moveDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    if (moveDir !== 0) {
      p.vx += moveDir * 1950 * dt;
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
    } else {
      const friction = p.onGround ? 1850 : 650;
      if (Math.abs(p.vx) <= friction * dt) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * friction * dt;
      }
    }

    // Solo bajar a través de pasarelas oneWay (nunca hundir dentro del suelo sólido)
    if (holdDown && dropKeyJust && p.onGround && isStandingOnOneWayOnly(p)) {
      p.dropTimer = 0.24;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.vy = Math.max(p.vy, 75);
    } else if (jumpPressed) {
      p.jumpBuffer = 0.11;
    }

    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    p.coyoteTimer = p.onGround ? 0.09 : Math.max(0, p.coyoteTimer - dt);

    if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && p.dropTimer <= 0) {
      if (!p.crouching || canStandUp(p)) {
        if (p.crouching) {
          p.y -= p.standH - p.crouchH;
          p.h = p.standH;
          p.crouching = false;
        }
        p.vy = -615;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        window.sfx.jump();
        spawnParticles(p.x + p.w * 0.5, p.y + p.h, 6, state.meta.trimColor, 25, 90, 0.25, 3, 0.1);
      }
    }

    p.x += p.vx * dt;
    let minX = 0;
    let maxX = window.LEVEL_WIDTH - p.w;
    if (state.arenaLocked) {
      minX = state.boss.arenaMinX;
    } else if (state.midArenaLocked && state.midBoss) {
      minX = state.midBoss.triggerX - 30;
      maxX = state.midBoss.triggerX + 1060 - p.w;
    }
    p.x = Math.max(minX, Math.min(maxX, p.x));
    resolvePlatformCollisions(p);

    const prevBottom = p.y + p.h;
    p.vy = Math.min(980, p.vy + GRAVITY * dt);
    p.y += p.vy * dt;
    resolveVerticalCollisions(p, prevBottom, p.dropTimer > 0);

    if (p.onGround && hasGroundAhead(p.x + p.w * 0.5, p.y + p.h)) {
      p.safeX = p.x;
      p.safeY = (p.y + p.h) - p.standH;
    }

    if (p.y > H - 28) {
      damagePlayer(22);
      if (state.mode === 'playing') {
        p.x = p.safeX;
        p.y = p.safeY - 6;
        p.h = p.standH;
        p.crouching = false;
        p.vx = 0;
        p.vy = 0;
      }
    }

    const bindsShoot = binds.shoot || 'KeyJ';
    const keyShoot = keys[bindsShoot] || keys['KeyZ'] || keys['Enter'] || gpState.shoot || touchInput.shoot;
    if ((keyShoot || gpState.aimAngle !== null) && !mouse.down) {
      mouse.active = false;
    }

    const shoulderX = p.x + p.w * 0.5;
    const shoulderY = p.y + (p.crouching ? 16 : 21);

    if (touchAimAngle !== null) {
      p.aimAngle = touchAimAngle;
      p.facing = Math.cos(touchAimAngle) >= 0 ? 1 : -1;
    } else if (mouse.active) {
      const worldMouseX = mouse.x + state.cameraX;
      const worldMouseY = mouse.y;
      p.aimAngle = Math.atan2(worldMouseY - shoulderY, worldMouseX - shoulderX);
      p.facing = worldMouseX >= shoulderX ? 1 : -1;
    } else if (gpState.aimAngle !== null) {
      p.aimAngle = gpState.aimAngle;
      p.facing = Math.cos(gpState.aimAngle) >= 0 ? 1 : -1;
    } else {
      if (moveDir !== 0) p.facing = moveDir;
      let ax = moveDir;
      let ay = (holdDown ? 1 : 0) - (holdUp ? 1 : 0);
      if (ax === 0 && ay === 0) ax = p.facing;
      p.aimAngle = Math.atan2(ay, ax);
    }

    const autoFire = Boolean(getSetting('autoFire', false));
    if ((mouse.down || keyShoot || autoFire) && p.fireCooldown <= 0) {
      firePlayerWeapon();
    }

    const parryKey = binds.parry || 'KeyF';
    const parryPressed = justPressed[parryKey] || mouse.rightJustClicked || gpState.parryPressed || touchJust.parry;
    if (parryPressed && p.parryCooldown <= 0) {
      p.parryTimer = 0.22;
      p.parryCooldown = 0.44;
      p.parryHitThisSwing = false;
      window.sfx.parrySwing();
    }
    processParryWindow();

    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      pk.bob += dt * 4;
      if (p.x < pk.x + 28 && p.x + p.w > pk.x && p.y < pk.y + 28 && p.y + p.h > pk.y) {
        window.sfx.pickup();
        if (pk.type === 'health') {
          p.hp = Math.min(p.maxHp, p.hp + 38);
          addFloatingText(pk.x + 13, pk.y - 8, tr('game.pickupHealth'), '#4ade80');
        } else if (pk.type === 'rockets') {
          const rWeapon = state.arsenal[3];
          rWeapon.ammo = Math.min(rWeapon.maxAmmo, rWeapon.ammo + 6);
          addFloatingText(pk.x + 13, pk.y - 8, tr('game.pickupRockets'), '#fb7185');
        } else if (pk.type === 'overdrive') {
          p.overdriveTimer = 11.0;
          addFloatingText(pk.x + 13, pk.y - 8, tr('game.pickupOverdrive'), '#38bdf8');
        }
        addSpriteFX('fxCharged', pk.x + 14, pk.y + 14, 63, 48, 6, 18, 1.1);
        swapRemove(state.pickups, i);
      }
    }

    // Activar Checkpoints al cruzarlos
    for (const cp of state.checkpoints) {
      if (!cp.reached && p.x + p.w >= cp.x) {
        cp.reached = true;
        state.checkpointX = cp.x;
        addScore(250);
        p.hp = Math.min(p.maxHp, p.hp + 30);
        window.sfx.pickup();
        addSpriteFX('fxCharged', cp.x + 12, cp.y - 40, 63, 48, 6, 18, 1.3);
        addFloatingText(cp.x, cp.y - 80, tr('game.cpPopup', { label: cp.label }), '#34d399');
      }
    }

    // Rescatar aliados atrapados (estilo Metal Slug POW)
    for (let i = state.hostages.length - 1; i >= 0; i--) {
      const h = state.hostages[i];
      if (!h.freed) {
        if (rectsOverlap(p, h)) {
          freeHostage(h);
        }
      } else {
        h.x -= 155 * dt;
        h.runTimer += dt;
        if (h.runTimer > 2.2) {
          swapRemove(state.hostages, i);
        }
      }
    }
  }

  function freeHostage(h) {
    if (h.freed) return;
    h.freed = true;
    addScore(400);
    window.sfx.pickup();
    addSpriteFX('fxCharged', h.x + 16, h.y + 22, 63, 48, 6, 20, 1.1);
    addFloatingText(h.x + 16, h.y - 14, tr('game.thanks'), '#fde047');

    if (state.gameMode === 'hardcore') {
      state.hardcoreArsenalTimer = 10.0;
      const rWeapon = state.arsenal[3];
      if (rWeapon) {
        rWeapon.ammo = Math.min(rWeapon.maxAmmo, Math.max(5, rWeapon.ammo + 5));
      }
      addFloatingText(h.x + 16, h.y - 34, tr('game.hcArsenal10s'), '#38bdf8');
      if (Math.random() < 0.45) {
        state.pickups.push({
          x: h.x + 18,
          y: h.y + 16,
          type: 'health',
          label: tr('game.pickupHealth'),
          bob: 0
        });
      }
      return;
    }

    const roll = Math.random();
    const dropType = roll < 0.50 ? 'rockets' : roll < 0.82 ? 'health' : 'overdrive';
    const dropLabel = dropType === 'rockets' ? tr('game.pickupRockets') : dropType === 'health' ? tr('game.pickupHealth') : tr('game.pickupOverdrive');
    state.pickups.push({
      x: h.x + 18,
      y: h.y + 16,
      type: dropType,
      label: dropLabel,
      bob: 0
    });
  }

  function hasGroundAhead(x, footY) {
    const plats = nearPlatforms.length > 0 ? nearPlatforms : state.platforms;
    for (let i = 0; i < plats.length; i++) {
      const plat = plats[i];
      if (x >= plat.x && x <= plat.x + plat.w && Math.abs(footY - plat.y) <= 10) {
        return true;
      }
    }
    return false;
  }

  function spawnEnemyBullet(x, y, angle, speed = 410, damage = 12, radius = 5.5, color = '#f43f5e', opts = {}) {
    state.bullets.push({
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      radius,
      damage,
      color,
      glow: opts.glow || '#fb7185',
      life: opts.life || 3.2,
      age: 0,
      pierce: 1,
      explosive: 0,
      gravity: opts.gravity || 0,
      bounces: opts.bounces || 0,
      homing: opts.homing || 0,
      groundWave: Boolean(opts.groundWave),
      style: opts.style || 'default',
      hitIds: null
    });
  }

  function updateEnemies(dt) {
    const p = state.player;
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.5;
    const camCenter = state.cameraX + W * 0.5;
    const activeHalfSpan = W * 0.95;

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) {
        swapRemove(state.enemies, i);
        continue;
      }

      const ex = e.x + e.w * 0.5;
      if (Math.abs(ex - camCenter) > activeHalfSpan) continue;

      e.animTime += dt;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.shootAnim = Math.max(0, e.shootAnim - dt);

      const ey = e.y + e.h * 0.45;
      const distX = px - ex;
      const dist = Math.hypot(distX, py - ey);

      e.facing = distX >= 0 ? 1 : -1;
      e.aimAngle = Math.atan2(py - ey, distX);

      if (e.type === 'drone') {
        e.phase += dt * 3.1;
        const desiredX = px + (ex > px ? 170 : -170);
        e.vx += Math.sign(desiredX - ex) * 260 * dt;
        e.vx = Math.max(-e.speed, Math.min(e.speed, e.vx));
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.phase) * 26;

        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dist < 620) {
          e.fireTimer = e.fireDelay;
          spawnEnemyBullet(ex, ey + 8, e.aimAngle, 395 + state.stageIndex * 15, 11, 5.5, '#c084fc');
          window.sfx.enemyShoot();
        }
      } else if (e.type === 'turret') {
        const prevBottom = e.y + e.h;
        e.vy = Math.min(900, e.vy + GRAVITY * dt);
        e.y += e.vy * dt;
        resolveVerticalCollisions(e, prevBottom, false);

        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dist < 640) {
          e.burstLeft = 3;
          e.burstGap = 0;
          e.fireTimer = e.fireDelay;
        }
        if (e.burstLeft > 0) {
          e.burstGap -= dt;
          if (e.burstGap <= 0) {
            e.burstLeft--;
            e.burstGap = 0.13;
            spawnEnemyBullet(
              ex + Math.cos(e.aimAngle) * 22,
              ey + Math.sin(e.aimAngle) * 22,
              e.aimAngle,
              440 + state.stageIndex * 15,
              12,
              6.0,
              '#fb7185'
            );
            window.sfx.enemyShoot();
          }
        }
      } else if (e.type === 'trooper') {
        if (dist < 380 && Math.abs(py - ey) < 130) {
          e.vx *= 0.82;
        } else {
          if (Math.abs(e.vx) < 20) e.vx = e.facing * e.speed;
          const probeX = e.vx > 0 ? e.x + e.w + 8 : e.x - 8;
          if (e.onGround && !hasGroundAhead(probeX, e.y + e.h)) {
            e.vx = -e.vx;
          }
        }

        e.x += e.vx * dt;
        resolvePlatformCollisions(e);
        const prevBottom = e.y + e.h;
        e.vy = Math.min(950, e.vy + GRAVITY * dt);
        e.y += e.vy * dt;
        resolveVerticalCollisions(e, prevBottom, false);

        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dist < 560) {
          e.fireTimer = e.fireDelay;
          e.shootAnim = 0.45;
          spawnEnemyBullet(ex + e.facing * 16, ey - 2, e.aimAngle, 420 + state.stageIndex * 12, 11, 5.5, '#f43f5e');
          window.sfx.enemyShoot();
        }
      } else if (e.type === 'commando') {
        if (dist < 640) {
          const targetVx = Math.abs(distX) > 75 ? Math.sign(distX) * e.speed : 0;
          e.vx += (targetVx - e.vx) * Math.min(1, dt * 8);
          const probeX = e.vx > 0 ? e.x + e.w + 12 : e.x - 12;
          if (e.onGround && !hasGroundAhead(probeX, e.y + e.h) && Math.abs(distX) > 90) {
            e.vy = -520;
            e.onGround = false;
          }
        }

        e.x += e.vx * dt;
        resolvePlatformCollisions(e);
        const prevBottom = e.y + e.h;
        e.vy = Math.min(950, e.vy + GRAVITY * dt);
        e.y += e.vy * dt;
        resolveVerticalCollisions(e, prevBottom, false);

        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && dist < 470) {
          e.fireTimer = e.fireDelay;
          e.shootAnim = 0.35;
          spawnEnemyBullet(ex + e.facing * 18, ey - 2, e.aimAngle - 0.06, 450 + state.stageIndex * 12, 10, 5.0, '#fb923c');
          spawnEnemyBullet(ex + e.facing * 18, ey - 2, e.aimAngle + 0.06, 450 + state.stageIndex * 12, 10, 5.0, '#fb923c');
          window.sfx.enemyShoot();
        }
      }

      if (e.y > H + 100) {
        e.hp = 0;
      }

      if (rectsOverlap(p, e)) {
        damagePlayer(14);
      }
    }
  }

  function updateMidBoss(dt) {
    const mb = state.midBoss;
    if (!mb || mb.defeated) return;

    const p = state.player;
    if (!mb.active && p.x > mb.triggerX) {
      mb.active = true;
      state.midArenaLocked = true;
      addFloatingText(mb.x, mb.y - 20, tr('game.midAlert', { name: mb.name }), '#fbbf24');
      showStoryComms(`stage.${state.meta.id}.mid`, 4.2);
    }
    if (!mb.active) return;

    mb.hitFlash = Math.max(0, mb.hitFlash - dt);

    mb.x += mb.dir * (96 + state.stageIndex * 10) * dt;
    if (mb.x < mb.minPatrolX) {
      mb.x = mb.minPatrolX;
      mb.dir = 1;
    } else if (mb.x > mb.maxPatrolX) {
      mb.x = mb.maxPatrolX;
      mb.dir = -1;
    }
    mb.y = mb.baseY + Math.sin(state.time * 2.8) * 32;

    const gunX = mb.x + mb.w * 0.4;
    const gunY = mb.y + mb.h * 0.72;
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.5;
    mb.aimAngle = Math.atan2(py - gunY, px - gunX);

    mb.attackTimer -= dt;
    if (mb.attackTimer <= 0) {
      mb.pattern = (mb.pattern + 1) % 2;
      if (mb.pattern === 0) {
        for (let k = -1; k <= 1; k++) {
          spawnEnemyBullet(gunX, gunY, mb.aimAngle + k * 0.18, 420 + state.stageIndex * 15, 13, 6.0, '#fbbf24');
        }
        window.sfx.shootPlasma();
        mb.attackTimer = 1.35;
      } else {
        spawnEnemyBullet(mb.x + 20, gunY, mb.aimAngle - 0.05, 470, 14, 6.5, '#fb923c');
        spawnEnemyBullet(mb.x + mb.w - 30, gunY, mb.aimAngle + 0.05, 470, 14, 6.5, '#fb923c');
        window.sfx.enemyShoot();
        mb.attackTimer = 1.15;
      }
    }

    if (rectsOverlap(p, mb)) {
      damagePlayer(16);
    }
  }

  function distPointToRay(px, py, ox, oy, ang, maxLen = 1100) {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const t = Math.max(0, Math.min(maxLen, (px - ox) * dx + (py - oy) * dy));
    const nx = ox + dx * t;
    const ny = oy + dy * t;
    return Math.hypot(px - nx, py - ny);
  }

  function updateBossLaser(b, ox, oy, dt) {
    if (b.laserPhase === 'none') return false;
    b.laserTimer -= dt;
    if (b.laserPhase === 'aim') {
      if (b.laserTimer <= 0) {
        b.laserPhase = 'fire';
        b.laserTimer = 0.38;
        b.laserHitTick = 0;
        state.shake = Math.max(state.shake, 11);
        window.sfx.shootPlasma();
      }
      return true;
    }
    if (b.laserPhase === 'fire') {
      const p = state.player;
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      b.laserHitTick -= dt;
      const rays = b.laserSpread > 0 ? [b.laserAngle - b.laserSpread, b.laserAngle + b.laserSpread] : [b.laserAngle];
      for (const rayAng of rays) {
        if (distPointToRay(pcx, pcy, ox, oy, rayAng, 1100) < 22 && b.laserHitTick <= 0) {
          damagePlayer(18);
          b.laserHitTick = 0.25;
        }
      }
      if (b.laserTimer <= 0) {
        b.laserPhase = 'none';
      }
      return true;
    }
    return false;
  }

  function updateBoss(dt) {
    const b = state.boss;
    if (!b || b.defeated) return;

    const p = state.player;
    if (!b.active && p.x > b.arenaTriggerX) {
      b.active = true;
      state.arenaLocked = true;
      addFloatingText(b.x, b.y - 20, tr('game.bossAlert', { name: b.name }), '#f43f5e');
      window.sfx.playBGM('boss', true);
      showBgmToast(`♪ BGM: ${window.sfx.getTrackTitle('boss')}`);
      showStoryComms(`stage.${state.meta.id}.boss`, 4.5);
    }
    if (!b.active) return;

    b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.satAngle += dt * (b.phase2 ? 3.2 : 2.1);

    const enraged = b.hp < b.maxHp * 0.48 ? 1.28 : 1.0;
    const arch = b.archetype || 'guardian';
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.5;

    // Titan-X Despertar Fase 2 (< 55% HP)
    if (arch === 'titan' && !b.phase2 && b.hp <= b.maxHp * 0.55) {
      b.phase2 = true;
      state.shake = Math.max(state.shake, 16);
      addShockwave(b.x + b.w * 0.5, b.y + b.h * 0.5, 190, '#e879f9');
      addFloatingText(b.x + b.w * 0.5, b.y - 24, tr('game.titanPhase2'), '#e879f9');
      window.sfx.explosion();
    }

    // Movimiento único por arquetipo de jefe
    let lockActions = false;
    if (arch === 'viper' && b.dashPhase !== 'none') {
      lockActions = true;
      b.dashTimer -= dt;
      if (b.dashPhase === 'windup') {
        if (b.dashTimer <= 0) {
          b.dashPhase = 'dash';
          b.dashTimer = 0.62;
          b.dashDropTimer = 0;
          window.sfx.shootShotgun();
        }
      } else if (b.dashPhase === 'dash') {
        b.x += b.dashDir * 680 * dt;
        b.dashDropTimer -= dt;
        if (b.dashDropTimer <= 0) {
          b.dashDropTimer = 0.11;
          spawnEnemyBullet(b.x + b.w * 0.5, b.y + b.h, Math.PI * 0.5, 290, 14, 7, '#4ade80', { style: 'acid', gravity: 0.45 });
        }
        if (b.x < b.arenaLeft) { b.x = b.arenaLeft; b.dashPhase = 'none'; }
        else if (b.x > b.arenaRight - b.w) { b.x = b.arenaRight - b.w; b.dashPhase = 'none'; }
        else if (b.dashTimer <= 0) { b.dashPhase = 'none'; }
      }
    } else if (arch === 'vulcan' && b.slamPhase !== 'none') {
      lockActions = true;
      b.slamTimer -= dt;
      if (b.slamPhase === 'rise') {
        b.y += (105 - b.y) * Math.min(1, dt * 6);
        b.x += ((px - b.w * 0.5) - b.x) * Math.min(1, dt * 2.5);
        b.x = Math.max(b.arenaLeft, Math.min(b.arenaRight - b.w, b.x));
        if (b.slamTimer <= 0) {
          b.slamPhase = 'fall';
          b.slamTimer = 0.5;
        }
      } else if (b.slamPhase === 'fall') {
        b.y += 960 * dt;
        if (b.y >= window.GROUND_Y - b.h) {
          b.y = window.GROUND_Y - b.h;
          b.slamPhase = 'recover';
          b.slamTimer = 0.45;
          state.shake = Math.max(state.shake, 18);
          window.sfx.explosion();
          addShockwave(b.x + b.w * 0.5, window.GROUND_Y - 8, 120, '#fb923c');
          spawnParticles(b.x + b.w * 0.5, window.GROUND_Y - 12, 22, '#fb923c', 60, 290, 0.5, 4.5, 0.35);
          // Ondas sísmicas rasantes hacia ambos lados
          spawnEnemyBullet(b.x + 20, window.GROUND_Y - 14, Math.PI, 420, 16, 12, '#fb923c', { groundWave: true, life: 2.2, style: 'wave' });
          spawnEnemyBullet(b.x + b.w - 20, window.GROUND_Y - 14, 0, 420, 16, 12, '#fb923c', { groundWave: true, life: 2.2, style: 'wave' });
        }
      } else if (b.slamPhase === 'recover') {
        b.y += (b.baseY - b.y) * Math.min(1, dt * 5);
        if (b.slamTimer <= 0) {
          b.slamPhase = 'none';
        }
      }
    } else if (arch === 'viper') {
      // Figura de 8 ágil
      const span = (b.arenaRight - b.w - b.arenaLeft) * 0.45;
      const midX = b.arenaLeft + span;
      b.x = midX + Math.sin(state.time * 1.45 * enraged) * span;
      b.y = (b.baseY - 18) + Math.sin(state.time * 2.9 * enraged) * 58;
    } else if (arch === 'valkyrie') {
      // Vuelo alto en picadas dinámicas
      b.x += b.dir * b.speed * 1.25 * enraged * dt;
      if (b.x < b.arenaLeft) { b.x = b.arenaLeft; b.dir = 1; }
      else if (b.x > b.arenaRight - b.w) { b.x = b.arenaRight - b.w; b.dir = -1; }
      b.y = (b.baseY - 46) + Math.sin(state.time * 3.1) * 48;
    } else {
      // Patrulla horizontal clásica para Guardián, Vulcan (normal) y Titan
      b.x += b.dir * b.speed * enraged * dt;
      if (b.x < b.minPatrolX) {
        b.x = b.minPatrolX;
        b.dir = 1;
      } else if (b.x > b.maxPatrolX) {
        b.x = b.maxPatrolX;
        b.dir = -1;
      }
      const bobAmp = arch === 'titan' ? 42 : arch === 'vulcan' ? 28 : 22;
      b.y = b.baseY + Math.sin(state.time * (2.2 + state.stageIndex * 0.25)) * bobAmp;
    }

    const coreX = b.x + b.w * 0.5;
    const coreY = b.y + b.h * 0.72;
    b.aimAngle = Math.atan2(py - coreY, px - coreX);

    if (updateBossLaser(b, coreX, coreY, dt)) {
      lockActions = true;
    }

    // Ráfaga continua del Guardián MK-I
    if (b.burstLeft > 0) {
      b.burstGap -= dt;
      if (b.burstGap <= 0) {
        b.burstLeft--;
        b.burstGap = 0.11;
        const spread = (Math.random() - 0.5) * 0.08;
        spawnEnemyBullet(coreX - 24, coreY, b.aimAngle + spread, 490, 12, 5.5, '#22d3ee', { style: 'mortar' });
        window.sfx.enemyShoot();
      }
    }

    b.attackTimer -= dt;
    if (!lockActions && b.attackTimer <= 0) {
      b.pattern = (b.pattern + 1) % 3;

      if (arch === 'guardian') {
        if (b.pattern === 0) {
          b.burstLeft = enraged > 1 ? 6 : 5;
          b.burstGap = 0;
          b.attackTimer = 1.45 * b.fireScale;
        } else if (b.pattern === 1) {
          // Morteros parabólicos sobre pasarelas
          for (let k = -1; k <= 1; k++) {
            const mAng = -Math.PI * 0.72 + k * 0.16;
            spawnEnemyBullet(coreX, b.y + 32, mAng, 430 + k * 55, 16, 8.5, '#fb923c', { gravity: 0.92, style: 'mortar', life: 3.4 });
          }
          window.sfx.shootShotgun();
          b.attackTimer = 1.55 * b.fireScale;
        } else {
          for (let k = -2; k <= 2; k++) {
            spawnEnemyBullet(coreX, coreY, b.aimAngle + k * 0.16, 420, 13, 6.5, '#38bdf8');
          }
          if (state.enemies.length < 2) {
            state.enemies.push(createEnemy({ type: 'drone', x: b.x - 24, y: 205 }, Date.now(), 1));
          }
          window.sfx.shootPlasma();
          b.attackTimer = 1.50 * b.fireScale;
        }
      } else if (arch === 'viper') {
        if (b.pattern === 0) {
          // Orbes de ácido que rebotan en el piso
          for (let k = -1; k <= 1; k++) {
            spawnEnemyBullet(coreX, coreY, b.aimAngle + k * 0.2, 390, 15, 8.5, '#4ade80', { bounces: 2, gravity: 0.88, style: 'acid', life: 4.0 });
          }
          window.sfx.shootShotgun();
          b.attackTimer = 1.45 * b.fireScale;
        } else if (b.pattern === 1) {
          // Espiral tóxica de 8 esferas
          b.spiralPhase += 0.42;
          for (let k = 0; k < 8; k++) {
            const ang = b.spiralPhase + (k * Math.PI * 2) / 8;
            spawnEnemyBullet(coreX, coreY, ang, 340, 13, 6.5, '#a3e635', { style: 'acid' });
          }
          window.sfx.shootPlasma();
          b.attackTimer = 1.25 * b.fireScale;
        } else {
          // Dash horizontal venenoso
          b.dashDir = coreX > (b.arenaLeft + b.arenaRight) * 0.5 ? -1 : 1;
          b.dashPhase = 'windup';
          b.dashTimer = 0.46;
          b.attackTimer = 1.65 * b.fireScale;
        }
      } else if (arch === 'valkyrie') {
        if (b.pattern === 0) {
          // Láser telegrafiado de precisión
          b.laserAngle = b.aimAngle;
          b.laserSpread = 0;
          b.laserPhase = 'aim';
          b.laserTimer = 0.72;
          b.attackTimer = 1.75 * b.fireScale;
        } else if (b.pattern === 1) {
          // 3 Misiles buscadores dorados (ideales para hacer Parry)
          for (let k = -1; k <= 1; k++) {
            spawnEnemyBullet(coreX + k * 28, coreY, b.aimAngle + k * 0.45, 315, 16, 7.5, '#fbbf24', { homing: 2.35, style: 'missile', life: 3.4 });
          }
          window.sfx.shootRocket();
          b.attackTimer = 1.65 * b.fireScale;
        } else {
          for (let k = -2; k <= 2; k++) {
            spawnEnemyBullet(coreX, coreY, Math.PI * 0.55 + k * 0.18, 470, 14, 6, '#38bdf8');
          }
          window.sfx.shootPlasma();
          b.attackTimer = 1.15 * b.fireScale;
        }
      } else if (arch === 'vulcan') {
        if (b.pattern === 0) {
          // Impacto sísmico con ondas de fuego
          b.slamPhase = 'rise';
          b.slamTimer = 0.48;
          b.attackTimer = 1.85 * b.fireScale;
        } else if (b.pattern === 1) {
          // Lluvia de meteoros explosivos
          for (let k = 0; k < 5; k++) {
            const ang = -Math.PI * 0.52 - 0.14 * (k + 1);
            spawnEnemyBullet(coreX, b.y + 20, ang, 410 + k * 65, 16, 9.5, '#f97316', { gravity: 1.05, style: 'meteor', life: 3.6 });
          }
          window.sfx.shootRocket();
          b.attackTimer = 1.65 * b.fireScale;
        } else {
          // Triple esfera gigante infernal
          for (let k = -1; k <= 1; k++) {
            spawnEnemyBullet(coreX, coreY, b.aimAngle + k * 0.22, 360, 18, 10.5, '#ef4444', { style: 'meteor' });
          }
          window.sfx.shootShotgun();
          b.attackTimer = 1.35 * b.fireScale;
        }
      } else {
        // EMPERADOR TITAN-X (Misión Final / Boss Rush #5)
        const sx1 = coreX + Math.cos(b.satAngle) * 112;
        const sy1 = (b.y + b.h * 0.5) + Math.sin(b.satAngle) * 58;
        const sx2 = coreX + Math.cos(b.satAngle + Math.PI) * 112;
        const sy2 = (b.y + b.h * 0.5) + Math.sin(b.satAngle + Math.PI) * 58;

        if (b.pattern === 0) {
          b.spiralPhase += 0.35;
          const count = b.phase2 ? 10 : 7;
          for (let k = 0; k < count; k++) {
            spawnEnemyBullet(coreX, coreY, b.spiralPhase + (k * Math.PI * 2) / count, 390, 15, 7, '#e879f9', { style: 'imperial' });
          }
          spawnEnemyBullet(sx1, sy1, Math.atan2(py - sy1, px - sx1), 490, 14, 6.5, '#fbbf24');
          spawnEnemyBullet(sx2, sy2, Math.atan2(py - sy2, px - sx2), 490, 14, 6.5, '#fbbf24');
          window.sfx.shootPlasma();
          b.attackTimer = (b.phase2 ? 1.05 : 1.35) * b.fireScale;
        } else if (b.pattern === 1) {
          b.laserAngle = b.aimAngle;
          b.laserSpread = b.phase2 ? 0.22 : 0;
          b.laserPhase = 'aim';
          b.laserTimer = b.phase2 ? 0.62 : 0.72;
          b.attackTimer = 1.75 * b.fireScale;
        } else {
          spawnEnemyBullet(sx1, sy1, Math.atan2(py - sy1, px - sx1), 320, 16, 7.5, '#f43f5e', { homing: 2.2, style: 'missile', life: 3.2 });
          spawnEnemyBullet(sx2, sy2, Math.atan2(py - sy2, px - sx2), 320, 16, 7.5, '#f43f5e', { homing: 2.2, style: 'missile', life: 3.2 });
          if (b.phase2) {
            // Blink imperial hacia el lado opuesto de la arena
            addSpriteFX('fxCharged', coreX, b.y + b.h * 0.5, 63, 48, 6, 22, 1.8);
            b.x = coreX > (b.minPatrolX + b.maxPatrolX) * 0.5 ? b.minPatrolX + 20 : b.maxPatrolX - 20;
            addShockwave(b.x + b.w * 0.5, b.y + b.h * 0.5, 95, '#e879f9');
          }
          if (state.enemies.length < (b.phase2 ? 3 : 2)) {
            state.enemies.push(createEnemy({ type: 'drone', x: b.x - 30, y: 205 }, Date.now(), 1.3));
          }
          window.sfx.shootRocket();
          b.attackTimer = (b.phase2 ? 1.25 : 1.50) * b.fireScale;
        }
      }
    }

    if (rectsOverlap(p, b)) {
      damagePlayer(20);
    }
  }

  function updateBullets(dt) {
    const p = state.player;

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const bl = state.bullets[i];
      if (bl.gravity > 0) {
        bl.vy += GRAVITY * bl.gravity * dt;
      }
      if (!bl.fromPlayer && bl.homing > 0 && bl.age < 1.8 && p) {
        const curAng = Math.atan2(bl.vy, bl.vx);
        const spd = Math.hypot(bl.vx, bl.vy);
        const targetAng = Math.atan2((p.y + p.h * 0.5) - bl.y, (p.x + p.w * 0.5) - bl.x);
        let diff = targetAng - curAng;
        diff = Number.isFinite(diff) ? Math.atan2(Math.sin(diff), Math.cos(diff)) : 0;
        const step = Math.max(-bl.homing * dt, Math.min(bl.homing * dt, diff));
        const nextAng = curAng + step;
        bl.vx = Math.cos(nextAng) * spd;
        bl.vy = Math.sin(nextAng) * spd;
      }

      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      if (bl.groundWave) {
        bl.y = window.GROUND_Y - bl.radius - 2;
        if (Math.random() < 0.7) {
          spawnParticles(bl.x, window.GROUND_Y - 6, 1, bl.color, 20, 75, 0.22, 3.5, -0.35);
        }
      }
      bl.life -= dt;
      bl.age += dt;

      if (bl.weaponId === 'rocket' || bl.style === 'missile' || bl.style === 'meteor') {
        spawnParticles(bl.x, bl.y, 1, bl.style === 'meteor' ? '#fb923c' : '#cbd5e1', 8, 35, 0.24, 3.6, -0.05);
      } else if ((bl.weaponId === 'plasma' || bl.style === 'acid') && Math.random() < 0.55) {
        spawnParticles(bl.x, bl.y, 1, bl.style === 'acid' ? '#4ade80' : '#38bdf8', 5, 30, 0.16, 2.8, 0);
      }

      let remove = bl.life <= 0 || bl.x < state.cameraX - 120 || bl.x > state.cameraX + W + 160 || bl.y < -180 || bl.y > H + 120;

      if (!remove && !bl.groundWave) {
        const solidPlats = nearSolidPlatforms.length > 0 ? nearSolidPlatforms : state.platforms;
        for (let pi = 0; pi < solidPlats.length; pi++) {
          const plat = solidPlats[pi];
          if (plat.oneWay) continue;
          if (circleHitsRect(bl.x, bl.y, bl.radius, plat)) {
            if (bl.bounces > 0 && bl.vy > 0 && bl.y <= plat.y + 18) {
              bl.y = plat.y - bl.radius - 1;
              bl.vy = -Math.abs(bl.vy) * 0.86;
              bl.bounces -= 1;
              spawnParticles(bl.x, plat.y, 6, bl.color, 30, 120, 0.25, 3, 0.2);
              break;
            }
            if (bl.explosive > 0) {
              triggerExplosion(bl.x, bl.y, bl.explosive, bl.damage, false);
            } else {
              addSpriteFX('shotHit', bl.x, bl.y, 20, 11, 3, 22, 1.7, 0, Math.atan2(bl.vy, bl.vx));
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        swapRemove(state.bullets, i);
        continue;
      }

      if (bl.fromPlayer) {
        // Liberar aliados atrapados también de un disparo a su jaula láser
        for (let hi = 0; hi < nearHostages.length; hi++) {
          const h = nearHostages[hi];
          if (!h.freed && circleHitsRect(bl.x, bl.y, bl.radius, h)) {
            freeHostage(h);
            break;
          }
        }

        for (let bi = 0; bi < nearBarrels.length; bi++) {
          const br = nearBarrels[bi];
          if (br.hp <= 0) continue;
          if (circleHitsRect(bl.x, bl.y, bl.radius, br)) {
            br.hp -= bl.damage;
            addSpriteFX('shotHit', bl.x, bl.y, 20, 11, 3, 22, 1.8);
            if (br.hp <= 0) {
              triggerExplosion(br.x + br.w * 0.5, br.y + br.h * 0.5, 118, 95, true);
            }
            if (bl.explosive > 0) {
              triggerExplosion(bl.x, bl.y, bl.explosive, bl.damage, false);
            }
            remove = true;
            break;
          }
        }

        if (!remove) {
          for (let ei = 0; ei < nearEnemies.length; ei++) {
            const e = nearEnemies[ei];
            if (e.hp <= 0 || (bl.hitIds && bl.hitIds.has(e.id))) continue;
            if (circleHitsRect(bl.x, bl.y, bl.radius, e)) {
              if (bl.hitIds) bl.hitIds.add(e.id);
              if (bl.explosive > 0) {
                triggerExplosion(bl.x, bl.y, bl.explosive, bl.damage, false);
                remove = true;
                break;
              } else {
                damageEnemy(e, bl.damage, Math.sign(bl.vx) * (bl.weaponId === 'shotgun' ? 190 : 75));
                if (bl.weaponId === 'plasma') {
                  addSpriteFX('fxCharged', bl.x, bl.y, 63, 48, 6, 22, 1.15);
                } else {
                  addSpriteFX('shotHit', bl.x, bl.y, 20, 11, 3, 24, 1.85, 0, bl.angle !== undefined ? bl.angle : Math.atan2(bl.vy, bl.vx));
                }
                bl.pierce -= 1;
                if (bl.pierce <= 0) {
                  remove = true;
                  break;
                }
              }
            }
          }
        }

        if (!remove && state.midBoss && state.midBoss.active && !state.midBoss.defeated) {
          const mb = state.midBoss;
          if (circleHitsRect(bl.x, bl.y, bl.radius, mb) && (!bl.hitIds || !bl.hitIds.has(mb.id))) {
            if (bl.hitIds) bl.hitIds.add(mb.id);
            if (bl.explosive > 0) {
              triggerExplosion(bl.x, bl.y, bl.explosive, bl.damage, false);
              remove = true;
            } else {
              damageMidBoss(bl.damage);
              if (bl.weaponId === 'plasma') {
                addSpriteFX('fxCharged', bl.x, bl.y, 63, 48, 6, 22, 1.2);
              } else {
                addSpriteFX('shotHit', bl.x, bl.y, 20, 11, 3, 24, 1.85, 0, bl.angle !== undefined ? bl.angle : Math.atan2(bl.vy, bl.vx));
              }
              bl.pierce -= 1;
              if (bl.pierce <= 0) remove = true;
            }
          }
        }

        if (!remove && state.boss && state.boss.active && !state.boss.defeated) {
          const b = state.boss;
          if (circleHitsRect(bl.x, bl.y, bl.radius, b) && (!bl.hitIds || !bl.hitIds.has(b.id))) {
            if (bl.hitIds) bl.hitIds.add(b.id);
            if (bl.explosive > 0) {
              triggerExplosion(bl.x, bl.y, bl.explosive, bl.damage, false);
              remove = true;
            } else {
              damageBoss(bl.damage);
              if (bl.weaponId === 'plasma') {
                addSpriteFX('fxCharged', bl.x, bl.y, 63, 48, 6, 22, 1.25);
              } else {
                addSpriteFX('shotHit', bl.x, bl.y, 20, 11, 3, 24, 1.9, 0, bl.angle !== undefined ? bl.angle : Math.atan2(bl.vy, bl.vx));
              }
              bl.pierce -= 1;
              if (bl.pierce <= 0) remove = true;
            }
          }
        }
      } else {
        if (circleHitsRect(bl.x, bl.y, bl.radius, p)) {
          damagePlayer(bl.damage);
          addSpriteFX('shotHit', bl.x, bl.y, 20, 11, 3, 22, 1.8);
          remove = true;
        }
      }

      if (remove) {
        swapRemove(state.bullets, i);
      }
    }
  }

  function updateEffects(dt) {
    for (const car of bgCars) {
      car.x += car.speed * dt;
      if (car.speed > 0 && car.x > W + 220) car.x = -220;
      if (car.speed < 0 && car.x < -220) car.x = W + 220;
    }

    for (let i = state.shells.length - 1; i >= 0; i--) {
      const s = state.shells[i];
      const prevY = s.y;
      s.vy += GRAVITY * 0.75 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;
      s.life -= dt;

      const shellPlats = nearPlatforms.length > 0 ? nearPlatforms : state.platforms;
      for (let pi = 0; pi < shellPlats.length; pi++) {
        const plat = shellPlats[pi];
        if (s.x >= plat.x && s.x <= plat.x + plat.w && prevY <= plat.y && s.y >= plat.y) {
          s.y = plat.y;
          s.vy = -Math.abs(s.vy) * 0.42;
          s.vx *= 0.65;
          break;
        }
      }
      if (s.life <= 0) {
        swapRemove(state.shells, i);
        if (shellPool.length < MAX_SHELLS) shellPool.push(s);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.vy += GRAVITY * pt.gravityScale * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        swapRemove(state.particles, i);
        if (particlePool.length < MAX_PARTICLES) particlePool.push(pt);
      }
    }

    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt * 3.4;
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 14);
      if (sw.life <= 0) {
        swapRemove(state.shockwaves, i);
        if (shockwavePool.length < MAX_SHOCKWAVES) shockwavePool.push(sw);
      }
    }

    for (let i = state.spriteFX.length - 1; i >= 0; i--) {
      const fx = state.spriteFX[i];
      fx.elapsed += dt;
      if (Math.floor(fx.elapsed * fx.fps) >= fx.frames) {
        swapRemove(state.spriteFX, i);
        if (fxPool.length < MAX_SPRITE_FX) fxPool.push(fx);
      }
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 34 * dt;
      ft.life -= dt * 1.1;
      if (ft.life <= 0) {
        swapRemove(state.floatingTexts, i);
        if (floatTextPool.length < MAX_FLOAT_TEXTS) floatTextPool.push(ft);
      }
    }

    state.shake = Math.max(0, state.shake - dt * 28);
    state.stageBannerTimer = Math.max(0, state.stageBannerTimer - dt);
    state.bgmNoticeTimer = Math.max(0, state.bgmNoticeTimer - dt);
    state.commsTimer = Math.max(0, state.commsTimer - dt);
    state.splitTimer = Math.max(0, state.splitTimer - dt);
  }

  function updateCamera(dt) {
    const p = state.player;
    let targetX = p.x - W * 0.36;
    if (state.arenaLocked) {
      targetX = Math.max(state.boss.arenaMinX - 80, Math.min(window.LEVEL_WIDTH - W, targetX));
    } else if (state.midArenaLocked && state.midBoss) {
      targetX = Math.max(state.midBoss.triggerX - 30, Math.min(state.midBoss.triggerX + 1060 - W, targetX));
    } else {
      targetX = Math.max(0, Math.min(window.LEVEL_WIDTH - W, targetX));
    }
    state.cameraX += (targetX - state.cameraX) * Math.min(1, dt * 7.5);
  }

  function handleGlobalShortcuts() {
    if (justPressed['KeyM']) {
      const isMuted = window.sfx.toggleMute();
      if (window.GameSettings) window.GameSettings.syncAudioFromSfx();
      showBgmToast(isMuted ? tr('toast.muted') : tr('toast.unmuted', { vol: Math.round(window.sfx.bgmVolume * 100) }));
    }
    if (justPressed['Minus'] || justPressed['NumpadSubtract']) {
      const vol = window.sfx.adjustBGMVolume(-0.1);
      if (window.GameSettings) window.GameSettings.syncAudioFromSfx();
      showBgmToast(tr('toast.bgmVol', { vol: Math.round(vol * 100) }));
    }
    if (justPressed['Equal'] || justPressed['NumpadAdd']) {
      const vol = window.sfx.adjustBGMVolume(0.1);
      if (window.GameSettings) window.GameSettings.syncAudioFromSfx();
      showBgmToast(tr('toast.bgmVol', { vol: Math.round(vol * 100) }));
    }

    // Acceso directo instantáneo a cualquiera de los 5 niveles con F1 - F5 (modo práctica IL)
    const fKeys = ['F1', 'F2', 'F3', 'F4', 'F5'];
    for (let i = 0; i < fKeys.length; i++) {
      if (justPressed[fKeys[i]]) {
        state.isFullCampaignRun = false;
        state.campaignTime = 0;
        loadStage(i, false);
        state.mode = 'playing';
      }
    }

    // Tecla F9: Mostrar/ocultar monitor de FPS y milisegundos en tiempo real
    if (justPressed['F9']) {
      perf.showOverlay = !perf.showOverlay;
      if (window.GameSettings) window.GameSettings.syncFpsFromGame(perf.showOverlay);
      showBgmToast(perf.showOverlay ? tr('toast.fpsOn') : tr('toast.fpsOff'));
    }

    // Tecla T: Reinicio instantáneo de Speedrun Completo (Misión 01 desde 00:00.00)
    if (justPressed['KeyT'] && state.mode !== 'title') {
      startCampaign(0);
      showBgmToast(tr('toast.runReset'));
    }
  }

  function update(dt) {
    state.time += dt;
    pollGamepad();
    handleGlobalShortcuts();

    if (state.mode === 'title') {
      updateEffects(dt);
      if (isNickGateBlocking()) {
        mouse.justClicked = false;
        return;
      }
      if (pendingAutoLore && getSetting('showStory', true)) {
        openLoreModal();
        mouse.justClicked = false;
        return;
      }
      if (isLoreModalOpen()) {
        mouse.justClicked = false;
        return;
      }
      if (justPressed['KeyH']) {
        openLoreModal();
        return;
      }
      if (justPressed['ArrowUp'] || justPressed['KeyW'] || gpState.upPressed || touchJust.up) {
        cycleTitleGameMode(-1);
      }
      if (justPressed['ArrowDown'] || justPressed['KeyS'] || gpState.downPressed || touchJust.down || touchJust.weapon) {
        cycleTitleGameMode(1);
      }
      if (state.gameMode !== 'bossrush' && (justPressed['ArrowLeft'] || justPressed['KeyA'] || gpState.leftPressed || touchJust.left)) {
        stepTitleStartStage(-1);
      }
      if (state.gameMode !== 'bossrush' && (justPressed['ArrowRight'] || justPressed['KeyD'] || gpState.rightPressed || touchJust.right)) {
        stepTitleStartStage(1);
      }
      if (justPressed['Space'] || justPressed['Enter'] || mouse.justClicked || gpState.jumpPressed || gpState.startPressed || touchJust.jump || touchJust.shoot || touchJust.canvasAction) {
        mouse.down = false;
        startCampaign(state.gameMode === 'bossrush' ? 0 : state.selectedStartStage);
      }
      return;
    }

    if (state.mode === 'stageclear') {
      updateEffects(dt);
      if (justPressed['Space'] || justPressed['Enter'] || mouse.justClicked || gpState.jumpPressed || gpState.startPressed || touchJust.jump || touchJust.shoot || touchJust.canvasAction) {
        mouse.down = false;
        loadStage(state.stageIndex + 1, true);
        state.mode = 'playing';
      }
      return;
    }

    if (state.mode === 'gameover') {
      updateEffects(dt);
      if (justPressed['Escape'] || touchJust.pause) {
        state.mode = 'title';
        window.sfx.playBGM('title');
        return;
      }
      if (justPressed['KeyR'] || touchJust.restart) {
        loadStage(state.stageIndex, false);
        state.mode = 'playing';
        return;
      }
      if (justPressed['Space'] || justPressed['Enter'] || mouse.justClicked || gpState.jumpPressed || gpState.startPressed || touchJust.jump || touchJust.shoot || touchJust.canvasAction) {
        mouse.down = false;
        if (state.checkpointX > 200 && state.gameMode === 'normal') {
          respawnFromCheckpoint();
        } else {
          loadStage(state.stageIndex, false);
        }
        state.mode = 'playing';
      }
      return;
    }

    if (state.mode === 'victory') {
      updateEffects(dt);
      if (justPressed['Space'] || justPressed['Enter'] || justPressed['KeyR'] || justPressed['Escape'] || gpState.jumpPressed || gpState.startPressed || touchJust.jump || touchJust.shoot || touchJust.canvasAction || touchJust.restart || touchJust.pause) {
        state.selectedStartStage = 0;
        state.meta = window.STAGE_META[0];
        state.mode = 'title';
        window.sfx.playBGM('title', true);
      }
      return;
    }

    if (justPressed['KeyP'] || justPressed['Escape'] || gpState.startPressed || touchJust.pause || (state.mode === 'paused' && touchJust.canvasAction)) {
      state.mode = state.mode === 'playing' ? 'paused' : 'playing';
    }
    if (justPressed['KeyR'] || touchJust.restart) {
      if (state.stageIndex === 0 && state.isFullCampaignRun) {
        startCampaign(0);
      } else {
        state.isFullCampaignRun = false;
        loadStage(state.stageIndex, false);
        state.mode = 'playing';
      }
      showBgmToast(tr('toast.lvlReset'));
      return;
    }

    if (state.mode !== 'playing') return;

    state.parryFlash = Math.max(0, state.parryFlash - dt);
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return;
    }

    if (state.timerRunning) {
      state.stageTime += dt;
      state.campaignTime += dt;
    }

    if (state.hardcoreArsenalTimer > 0) {
      state.hardcoreArsenalTimer = Math.max(0, state.hardcoreArsenalTimer - dt);
      if (state.hardcoreArsenalTimer === 0 && state.gameMode === 'hardcore' && state.weaponIndex !== 1) {
        state.weaponIndex = 1;
        addFloatingText(state.player.x + state.player.w * 0.5, state.player.y - 18, tr('game.hcArsenalEnd'), '#fb923c');
      }
    }

    if (state.bossExplosionQueue.length > 0) {
      for (let i = state.bossExplosionQueue.length - 1; i >= 0; i--) {
        const exp = state.bossExplosionQueue[i];
        exp.timer -= dt;
        if (exp.timer <= 0) {
          state.bossExplosionQueue.splice(i, 1);
          triggerExplosion(exp.x, exp.y, exp.r, 0, false);
        }
      }
    }

    if (state.stageClearDelay > 0) {
      state.stageClearDelay = Math.max(0, state.stageClearDelay - dt);
      if (state.stageClearDelay === 0) {
        state.mode = state.stageIndex < window.STAGE_META.length - 1 ? 'stageclear' : 'victory';
        return;
      }
    }

    refreshNearPlatforms();
    updatePlayer(dt);
    updateEnemies(dt);
    updateMidBoss(dt);
    updateBoss(dt);
    updateBullets(dt);
    updateEffects(dt);
    updateCamera(dt);
  }

  // ==================== RENDERIZADO PIXEL-ART ====================

  function drawTiledLayer(imgKey, parallax, drawY, scale, filterStr = 'none') {
    if (!window.ASSETS || !window.ASSETS.isReady(imgKey)) return false;
    const rawImg = window.ASSETS.images[imgKey];
    const drawable = stageDrawables[imgKey] || getFilteredDrawable(imgKey, rawImg, filterStr);
    const tileW = Math.round(rawImg.naturalWidth * scale);
    const tileH = Math.round(rawImg.naturalHeight * scale);
    if (tileW <= 0) return false;

    const scroll = ((state.cameraX * parallax) % tileW + tileW) % tileW;
    for (let x = -scroll; x < W + tileW; x += tileW) {
      ctx.drawImage(drawable, Math.round(x), Math.round(drawY), tileW, tileH);
    }
    return true;
  }

  function drawBackground() {
    const meta = state.meta || window.STAGE_META[0];
    ctx.fillStyle = meta.skyTint;
    ctx.fillRect(0, 0, W, H);

    const fStr = meta.bgFilter || 'none';
    drawTiledLayer('bgSky', 0.05, 0, H / 240, fStr);
    drawTiledLayer('bgFar', 0.16, H - 320, 2.55, fStr);

    for (let i = 0; i < bgCars.length; i++) {
      const car = bgCars[i];
      if (window.ASSETS && window.ASSETS.isReady(car.key)) {
        const rawImg = window.ASSETS.images[car.key];
        const drawable = stageDrawables[car.key] || getFilteredDrawable(car.key, rawImg, fStr);
        const cw = Math.round(rawImg.naturalWidth * 0.9);
        const ch = Math.round(rawImg.naturalHeight * 0.9);
        ctx.save();
        ctx.translate(Math.round(car.x), Math.round(car.y + Math.sin(state.time * 2.5 + car.y) * 4));
        if (car.dir > 0) {
          ctx.scale(-1, 1);
          ctx.drawImage(drawable, -cw, 0, cw, ch);
        } else {
          ctx.drawImage(drawable, 0, 0, cw, ch);
        }
        ctx.restore();
      }
    }

    drawTiledLayer('bgNear', 0.36, H - 365, 1.85, fStr);

    ctx.fillStyle = meta.veilColor;
    ctx.fillRect(0, 0, W, H);
  }

  function drawAcidPits() {
    if (!window.ASSETS || !window.ASSETS.isReady('acid')) return;
    const rawAcid = window.ASSETS.images.acid;
    const meta = state.meta || window.STAGE_META[0];
    const acidImg = stageDrawables.acid || getFilteredDrawable('acid', rawAcid, meta.pitFilter || 'none');
    const frame = Math.floor(state.time * 7) % 3;

    for (const pit of state.pits) {
      if (pit.x + pit.w < state.cameraX - 40 || pit.x > state.cameraX + W + 40) continue;
      for (let x = pit.x; x < pit.x + pit.w; x += 42) {
        const drawW = Math.min(42, pit.x + pit.w - x);
        ctx.drawImage(acidImg, frame * 42, 0, drawW, 42, x, H - 44, drawW, 46);
      }
    }
  }

  function drawPlatforms() {
    drawAcidPits();

    const meta = state.meta || window.STAGE_META[0];
    const hasBlock1 = window.ASSETS && window.ASSETS.isReady('block1');
    const hasBlock4 = window.ASSETS && window.ASSETS.isReady('block4');
    const hasCatwalk = window.ASSETS && window.ASSETS.isReady('catwalk');
    const hasCrate = window.ASSETS && window.ASSETS.isReady('crateBox');
    const hasTileset = window.ASSETS && window.ASSETS.isReady('tileset');

    const drawPlats = nearPlatforms.length > 0 ? nearPlatforms : state.platforms;
    for (let i = 0; i < drawPlats.length; i++) {
      const plat = drawPlats[i];
      if (plat.x + plat.w < state.cameraX - 60 || plat.x > state.cameraX + W + 60) continue;

      if (plat.style === 'ground') {
        ctx.fillStyle = '#091422';
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

        if (hasTileset && plat.h > 38) {
          const tsPat = getTilePattern('tilesetGround', 64, 64, (octx) => {
            octx.drawImage(window.ASSETS.images.tileset, 224, 16, 48, 64, 0, 0, 64, 64);
          });
          ctx.save();
          ctx.translate(plat.x, plat.y + 38);
          ctx.fillStyle = tsPat;
          ctx.fillRect(0, 0, plat.w, plat.h - 38);
          ctx.restore();
        }

        if (hasBlock4) {
          const b4Pat = getTilePattern('block4Top', 168, 42, (octx) => {
            octx.drawImage(window.ASSETS.images.block4, 0, 0, 168, 42);
          });
          ctx.save();
          ctx.translate(plat.x, plat.y);
          ctx.fillStyle = b4Pat;
          ctx.fillRect(0, 0, plat.w, Math.min(42, plat.h));
          ctx.restore();
        } else if (hasBlock1) {
          const b1Pat = getTilePattern('block1Top', 42, 42, (octx) => {
            octx.drawImage(window.ASSETS.images.block1, 0, 0, 42, 42);
          });
          ctx.save();
          ctx.translate(plat.x, plat.y);
          ctx.fillStyle = b1Pat;
          ctx.fillRect(0, 0, plat.w, Math.min(42, plat.h));
          ctx.restore();
        }

        ctx.fillStyle = meta.trimColor;
        ctx.fillRect(plat.x, plat.y, plat.w, 3);

        if (window.ASSETS && window.ASSETS.isReady('antenna')) {
          ctx.drawImage(window.ASSETS.images.antenna, plat.x + 34, plat.y - 115, 26, 115);
        }
      } else if (plat.style === 'crate') {
        if (hasCrate) {
          const cratePat = getTilePattern('crateTile', 36, 34, (octx) => {
            octx.drawImage(window.ASSETS.images.crateBox, 0, 0, 36, 34);
          });
          ctx.save();
          ctx.translate(plat.x, plat.y);
          ctx.fillStyle = cratePat;
          ctx.fillRect(0, 0, plat.w, plat.h);
          ctx.strokeStyle = meta.trimColor;
          ctx.lineWidth = 2;
          ctx.strokeRect(1, 1, plat.w - 2, plat.h - 2);
          ctx.restore();
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        }
      } else {
        if (hasCatwalk) {
          const cwPat = getTilePattern('catwalkTile', 42, 16, (octx) => {
            octx.drawImage(window.ASSETS.images.catwalk, 0, 0, 42, 16);
          });
          ctx.save();
          ctx.translate(plat.x, plat.y);
          ctx.fillStyle = cwPat;
          ctx.fillRect(0, 0, plat.w, plat.h);
          ctx.fillStyle = meta.trimColor;
          ctx.fillRect(0, 0, plat.w, 2);
          ctx.restore();
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        }

        if (plat.w >= 230 && window.ASSETS && window.ASSETS.isReady('neon1')) {
          const neonKey = (plat.x % 200 === 0) ? 'neon1' : 'neon2';
          if (window.ASSETS.isReady(neonKey)) {
            ctx.drawImage(window.ASSETS.images[neonKey], plat.x + 18, plat.y + 16, 22, 54);
          }
        }
      }
    }
  }

  function drawBarrelsAndPickups() {
    const hasFlame = window.ASSETS && window.ASSETS.isReady('flame');

    // Balizas de Checkpoint
    for (const cp of state.checkpoints) {
      if (cp.x < state.cameraX - 80 || cp.x > state.cameraX + W + 80) continue;
      ctx.save();
      const beaconColor = cp.reached ? '#34d399' : '#fbbf24';
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cp.x - 4, cp.y - 76, 8, 76);
      ctx.fillStyle = beaconColor;
      ctx.fillRect(cp.x + 4, cp.y - 74, 56, 22);
      ctx.fillStyle = '#090d16';
      ctx.font = 'bold 10px Segoe UI';
      ctx.textAlign = 'center';
      ctx.fillText(cp.reached ? tr('game.cpActive') : tr('game.cpControl'), cp.x + 32, cp.y - 59);

      ctx.globalAlpha = 0.28 + Math.sin(state.time * 6) * 0.12;
      ctx.fillStyle = beaconColor;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y - 76, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Aliados SOS rescatables estilo Metal Slug
    const drawHostages = nearHostages.length > 0 ? nearHostages : state.hostages;
    for (let hi = 0; hi < drawHostages.length; hi++) {
      const h = drawHostages[hi];
      if (h.x + h.w < state.cameraX - 80 || h.x > state.cameraX + W + 80) continue;
      ctx.save();
      const footY = h.y + h.h;
      const animKey = h.freed ? 'playerRun' : 'playerIdle';
      const frames = h.freed ? 10 : 4;
      const fps = h.freed ? 15 : 6;

      if (window.ASSETS && window.ASSETS.isReady(animKey)) {
        const rawImg = window.ASSETS.images[animKey];
        const img = getFilteredDrawable(animKey, rawImg, 'hue-rotate(140deg) saturate(1.4)');
        const f = Math.floor(state.time * fps) % frames;
        const scale = 1.35;
        ctx.save();
        ctx.translate(Math.round(h.x + h.w * 0.5), Math.round(footY - 63 * scale));
        ctx.scale(-1, 1);
        ctx.drawImage(img, f * 80, 0, 80, 80, Math.round(-43 * scale), 0, 80 * scale, 80 * scale);
        ctx.restore();
      }

      if (!h.freed) {
        // Jaula energética láser que puedes tocar o disparar para romper
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
        ctx.lineWidth = 2;
        ctx.strokeRect(h.x - 4, h.y - 4, h.w + 8, h.h + 4);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.fillRect(h.x - 4, h.y - 4, h.w + 8, h.h + 4);

        const bounce = Math.sin(state.time * 7) * 3;
        const sosText = tr('game.sos');
        ctx.font = 'bold 11px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090d16';
        ctx.fillText(sosText, h.x + 17, h.y - 11 + bounce);
        ctx.fillStyle = '#fde047';
        ctx.fillText(sosText, h.x + 16, h.y - 12 + bounce);
      }
      ctx.restore();
    }

    const expBarrels = nearBarrels.length > 0 ? nearBarrels : state.barrels;
    for (let i = 0; i < expBarrels.length; i++) {
      const br = expBarrels[i];
      if (br.hp <= 0) continue;
      if (br.x + br.w < state.cameraX - 60 || br.x > state.cameraX + W + 60) continue;
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(br.x + 3, br.y + 2, br.w - 10, br.h - 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(br.x, br.y + 13, br.w, 6);
      ctx.fillRect(br.x + 9, br.y + 24, 10, 8);
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 2;
      ctx.strokeRect(br.x, br.y, br.w, br.h);

      if (br.hp < br.maxHp && hasFlame) {
        const fFrame = Math.floor(state.time * 14) % 4;
        ctx.drawImage(
          window.ASSETS.images.flame,
          fFrame * 30, 0, 30, 38,
          br.x - 1, br.y - 28, 30, 34
        );
      }
    }

    const hasOrb = window.ASSETS && window.ASSETS.isReady('powerupOrb');
    const hasEnergy = window.ASSETS && window.ASSETS.isReady('energyOrb');

    for (const pk of state.pickups) {
      if (pk.x + 40 < state.cameraX - 60 || pk.x > state.cameraX + W + 60) continue;
      const py = pk.y + Math.sin(pk.bob) * 5;
      ctx.save();

      if (pk.type === 'overdrive' && hasEnergy) {
        const f = Math.floor(state.time * 10) % 2;
        ctx.drawImage(window.ASSETS.images.energyOrb, f * 24, 0, 24, 24, pk.x - 4, py - 4, 34, 34);
      } else if (hasOrb) {
        const f = Math.floor(state.time * 12) % 7;
        ctx.drawImage(window.ASSETS.images.powerupOrb, f * 23, 0, 23, 21, pk.x - 4, py - 3, 34, 31);
      }

      let accent = '#4ade80';
      let tag = tr('game.tagHealth');
      if (pk.type === 'rockets') {
        accent = '#fb7185';
        tag = tr('game.tagRockets');
      } else if (pk.type === 'overdrive') {
        accent = '#38bdf8';
        tag = tr('game.tagOverdrive');
      }

      ctx.font = 'bold 10px Segoe UI';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090d16';
      ctx.fillText(tag, pk.x + 14, py - 5);
      ctx.fillStyle = accent;
      ctx.fillText(tag, pk.x + 13, py - 6);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (!p) return;
    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;

    const w = state.arsenal[state.weaponIndex];
    const cx = p.x + p.w * 0.5;
    const shoulderY = p.y + (p.crouching ? 16 : 21);

    ctx.save();
    ctx.strokeStyle = w.color;
    ctx.globalAlpha = 0.25;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(p.aimAngle) * 20, shoulderY + Math.sin(p.aimAngle) * 20);
    ctx.lineTo(cx + Math.cos(p.aimAngle) * 165, shoulderY + Math.sin(p.aimAngle) * 165);
    ctx.stroke();
    ctx.restore();

    let animKey = 'playerIdle';
    let totalFrames = 4;
    let fps = 8;

    const aimingUp = Math.sin(p.aimAngle) < -0.68;

    if (p.hurtTimer > 0) {
      animKey = 'playerHurt';
      totalFrames = 2;
      fps = 12;
    } else if (!p.onGround) {
      if (p.shootAnimTimer > 0) {
        animKey = aimingUp ? 'playerShootUp' : 'playerStand';
        totalFrames = aimingUp ? 1 : 3;
        fps = 12;
      } else {
        animKey = 'playerJump';
        totalFrames = 6;
        fps = 14;
      }
    } else if (p.crouching) {
      animKey = 'playerDuck';
      totalFrames = 1;
      fps = 1;
    } else if (Math.abs(p.vx) > 25) {
      animKey = p.shootAnimTimer > 0 ? 'playerRunShoot' : 'playerRun';
      totalFrames = 10;
      fps = 15;
    } else if (aimingUp) {
      animKey = 'playerShootUp';
      totalFrames = 1;
      fps = 1;
    } else if (p.shootAnimTimer > 0) {
      animKey = 'playerStand';
      totalFrames = 3;
      fps = 10;
    }

    ctx.save();

    if (p.overdriveTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28 + Math.sin(state.time * 14) * 0.1;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, p.y + p.h * 0.5, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (window.ASSETS && window.ASSETS.isReady(animKey)) {
      const img = window.ASSETS.images[animKey];
      const frame = totalFrames > 1 ? Math.floor(p.animTime * fps) % totalFrames : 0;
      const scale = 1.5;
      const drawW = 80 * scale;
      const drawH = 80 * scale;
      const footY = p.y + p.h;
      const drawY = Math.round(footY - 63 * scale);

      ctx.translate(Math.round(cx), drawY);
      if (p.facing < 0) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(img, frame * 80, 0, 80, 80, Math.round(-43 * scale), 0, drawW, drawH);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }

    ctx.restore();

    if (p.muzzleTimer > 0) {
      const mx = cx + Math.cos(p.aimAngle) * 26;
      const my = shoulderY + Math.sin(p.aimAngle) * 26;
      ctx.save();
      ctx.fillStyle = w.color;
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Arco visual de Parry estilo ULTRAKILL
    if (p.parryTimer > 0) {
      const progress = 1 - p.parryTimer / 0.22;
      ctx.save();
      ctx.translate(cx + Math.cos(p.aimAngle) * 18, shoulderY + Math.sin(p.aimAngle) * 18);
      ctx.rotate(p.aimAngle);
      ctx.globalAlpha = Math.max(0.25, 1 - progress * 0.7);
      ctx.strokeStyle = p.parryHitThisSwing ? '#fde047' : '#38bdf8';
      ctx.lineWidth = p.parryHitThisSwing ? 6 : 4;
      ctx.beginPath();
      ctx.arc(0, 0, 28 + progress * 12, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(2, 0, 24 + progress * 10, -0.85, 0.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemies() {
    const drawList = nearEnemies.length > 0 ? nearEnemies : state.enemies;
    for (let ei = 0; ei < drawList.length; ei++) {
      const e = drawList[ei];
      if (e.hp <= 0 || e.x + e.w < state.cameraX - 80 || e.x > state.cameraX + W + 80) continue;
      ctx.save();

      const enemyTint = e.hitFlash > 0 ? 'brightness(2.6)' : 'none';
      const cx = e.x + e.w * 0.5;
      const footY = e.y + e.h;

      if (e.type === 'drone' && window.ASSETS && window.ASSETS.isReady('drone')) {
        const img = getFilteredDrawable('drone', window.ASSETS.images.drone, enemyTint);
        const frame = Math.floor(e.animTime * 9) % 4;
        const dw = 55 * 1.1;
        const dh = 52 * 1.1;
        ctx.drawImage(img, frame * 55, 0, 55, 52, Math.round(cx - dw * 0.5), Math.round(e.y - 8), dw, dh);
      } else if (e.type === 'turret' && window.ASSETS && window.ASSETS.isReady('turret')) {
        const img = getFilteredDrawable('turret', window.ASSETS.images.turret, enemyTint);
        const frame = Math.floor(e.animTime * 7) % 6;
        const dw = 40 * 1.28;
        const dh = 38 * 1.28;
        ctx.drawImage(img, frame * 40, 0, 40, 38, Math.round(cx - dw * 0.5), Math.round(footY - dh), dw, dh);
      } else if (e.type === 'commando') {
        const moving = Math.abs(e.vx) > 25;
        const idx = moving ? (Math.floor(e.animTime * 14) % 10) + 1 : (Math.floor(e.animTime * 6) % 3) + 1;
        const key = moving ? `copRun${idx}` : `copIdle${idx}`;
        if (window.ASSETS && window.ASSETS.isReady(key)) {
          const img = getFilteredDrawable(key, window.ASSETS.images[key], enemyTint);
          const scale = 1.08;
          const dw = 61 * scale;
          const dh = 64 * scale;
          const drawY = Math.round(footY - 61 * scale);
          ctx.save();
          ctx.translate(Math.round(cx), drawY);
          if (e.facing > 0) ctx.scale(-1, 1);
          ctx.drawImage(img, Math.round(-31 * scale), 0, dw, dh);
          ctx.restore();
        }
      } else if (e.type === 'trooper') {
        const shooting = e.shootAnim > 0;
        const idx = shooting ? (Math.floor(e.animTime * 12) % 4) + 1 : (Math.floor(e.animTime * 5) % 2) + 1;
        const key = shooting ? `eggShoot${idx}` : `eggIdle${idx}`;
        if (window.ASSETS && window.ASSETS.isReady(key)) {
          const img = getFilteredDrawable(key, window.ASSETS.images[key], enemyTint);
          const scale = 1.05;
          const dw = 44 * scale;
          const dh = 62 * scale;
          const drawY = Math.round(footY - 61 * scale);
          ctx.save();
          ctx.translate(Math.round(cx), drawY);
          if (e.facing > 0) ctx.scale(-1, 1);
          ctx.drawImage(img, Math.round(-22 * scale), 0, dw, dh);
          ctx.restore();
        }
      }

      if (e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
        ctx.fillRect(e.x, e.y - 10, e.w, 5);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(e.x, e.y - 10, e.w * (e.hp / e.maxHp), 5);
      }

      ctx.restore();
    }
  }

  function drawMidBoss() {
    const mb = state.midBoss;
    if (!mb || mb.defeated) return;
    if (mb.x + mb.w < state.cameraX - 80 || mb.x > state.cameraX + W + 80) return;

    ctx.save();
    const tint = mb.hitFlash > 0 ? 'brightness(2.6)' : (state.meta.bossFilter || 'none');

    if (window.ASSETS && window.ASSETS.isReady('bossThrust')) {
      const tImg = getFilteredDrawable('bossThrust', window.ASSETS.images.bossThrust, tint);
      const tf = Math.floor(state.time * 18) % 4;
      ctx.drawImage(tImg, tf * 64, 0, 64, 48, Math.round(mb.x + mb.w - 38), Math.round(mb.y + 38), 54, 40);
    }

    if (window.ASSETS && window.ASSETS.isReady('carPolice')) {
      const img = getFilteredDrawable('carPolice', window.ASSETS.images.carPolice, tint);
      ctx.drawImage(img, Math.round(mb.x - 8), Math.round(mb.y + 16), mb.w + 16, mb.h - 18);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(mb.x, mb.y, mb.w, mb.h);
    }

    ctx.restore();
  }

  function drawBoss() {
    const b = state.boss;
    if (!b || b.defeated) return;
    if (b.x + b.w < state.cameraX - 140 || b.x > state.cameraX + W + 140) return;

    ctx.save();
    const arch = b.archetype || 'guardian';
    const tint = b.hitFlash > 0 ? 'brightness(2.5)' : (b.filter || 'none');
    const cx = Math.round(b.x + b.w * 0.5);
    const cy = Math.round(b.y + b.h * 0.5);

    // Auras / Avisos previos debajo del jefe
    if (arch === 'viper' && b.dashPhase === 'windup') {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.7)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(b.arenaLeft, cy);
      ctx.lineTo(b.arenaRight, cy);
      ctx.stroke();
      ctx.restore();
    } else if (arch === 'vulcan' && b.slamPhase === 'rise') {
      ctx.save();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(b.x - 10, window.GROUND_Y - 12, b.w + 20, 12);
      ctx.restore();
    } else if (arch === 'titan' && b.phase2) {
      // Halo rúnico imperial giratorio en Fase 2
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.time * 1.6);
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(Math.cos(a) * 106 - 4, Math.sin(a) * 106 - 4, 8, 8);
      }
      ctx.restore();
    }

    // Estela de dash para Viper-Omega
    if (arch === 'viper' && b.dashPhase === 'dash') {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(b.x - b.dashDir * 44, b.y + 18, b.w, b.h - 36);
      ctx.restore();
    }

    if (window.ASSETS && window.ASSETS.isReady('bossThrust')) {
      const tImg = getFilteredDrawable('bossThrust', window.ASSETS.images.bossThrust, tint);
      const tf = Math.floor(state.time * 16) % 4;
      ctx.drawImage(tImg, tf * 64, 0, 64, 48, Math.round(b.x + 20), Math.round(b.y - 22), 58, 44);
      ctx.drawImage(tImg, tf * 64, 0, 64, 48, Math.round(b.x + b.w - 78), Math.round(b.y - 22), 58, 44);
    }

    if (window.ASSETS && window.ASSETS.isReady('boss')) {
      const bImg = getFilteredDrawable('boss', window.ASSETS.images.boss, tint);
      const dmgStage = Math.min(4, Math.floor((1 - b.hp / b.maxHp) * 4));
      const animFrame = b.hp / b.maxHp < 0.25 ? 4 : Math.min(3, dmgStage + (Math.floor(state.time * 6) % 2));
      ctx.drawImage(
        bImg,
        animFrame * 192, 0, 192, 144,
        Math.round(b.x - 12), Math.round(b.y - 6), 200, 150
      );
    } else {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    // Módulos / Silueta mecánica única por jefe
    if (arch === 'guardian') {
      // Doble torreta gatling + domo mortero dorsal
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - 26, b.y - 12, 52, 18);
      ctx.strokeRect(cx - 26, b.y - 12, 52, 18);
      ctx.fillRect(b.x - 14, cy + 10, 26, 16);
      ctx.strokeRect(b.x - 14, cy + 10, 26, 16);
      ctx.fillRect(b.x + b.w - 12, cy + 10, 26, 16);
      ctx.strokeRect(b.x + b.w - 12, cy + 10, 26, 16);
    } else if (arch === 'viper') {
      // Tanques ácidos laterales + 3 orbes tóxicos orbitales
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.fillRect(b.x - 12, b.y + 32, 18, 62);
      ctx.strokeRect(b.x - 12, b.y + 32, 18, 62);
      ctx.fillRect(b.x + b.w - 6, b.y + 32, 18, 62);
      ctx.strokeRect(b.x + b.w - 6, b.y + 32, 18, 62);
      for (let i = 0; i < 3; i++) {
        const a = b.satAngle * 1.2 + (i * Math.PI * 2) / 3;
        const ox = cx + Math.cos(a) * 98;
        const oy = cy + Math.sin(a) * 52;
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (arch === 'valkyrie') {
      // Alas delta doradas + escudo frontal de energía
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 12, b.y + 42);
      ctx.lineTo(b.x - 42, b.y + 8);
      ctx.lineTo(b.x - 16, b.y + 82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.x + b.w - 12, b.y + 42);
      ctx.lineTo(b.x + b.w + 42, b.y + 8);
      ctx.lineTo(b.x + b.w + 16, b.y + 82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 88, Math.PI * 0.72, Math.PI * 1.28);
      ctx.stroke();
    } else if (arch === 'vulcan') {
      // Hombreras volcánicas gigantes + núcleo de magma incandescente
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5;
      ctx.fillRect(b.x - 20, b.y + 12, 30, 56);
      ctx.strokeRect(b.x - 20, b.y + 12, 30, 56);
      ctx.fillRect(b.x + b.w - 10, b.y + 12, 30, 56);
      ctx.strokeRect(b.x + b.w - 10, b.y + 12, 30, 56);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, b.y + b.h * 0.72, 16 + Math.sin(state.time * 12) * 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (arch === 'titan') {
      // Corona imperial mecha + ojo visor + 2 satélites vinculados por rayos
      ctx.fillStyle = '#581c87';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 46, b.y + 12);
      ctx.lineTo(cx - 64, b.y - 26);
      ctx.lineTo(cx - 18, b.y + 2);
      ctx.lineTo(cx, b.y - 32);
      ctx.lineTo(cx + 18, b.y + 2);
      ctx.lineTo(cx + 64, b.y - 26);
      ctx.lineTo(cx + 46, b.y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (let s = 0; s < 2; s++) {
        const ang = b.satAngle + s * Math.PI;
        const sx = cx + Math.cos(ang) * 112;
        const sy = cy + Math.sin(ang) * 58;
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Láser telegrafiado / disparo continuo (Valkyrie-7 y Titan-X)
    if (b.laserPhase !== 'none') {
      const ox = cx;
      const oy = b.y + b.h * 0.72;
      const rays = b.laserSpread > 0 ? [b.laserAngle - b.laserSpread, b.laserAngle + b.laserSpread] : [b.laserAngle];
      for (const rayAng of rays) {
        const tx = ox + Math.cos(rayAng) * 1100;
        const ty = oy + Math.sin(rayAng) * 1100;
        if (b.laserPhase === 'aim') {
          ctx.strokeStyle = arch === 'titan' ? 'rgba(244, 63, 94, 0.85)' : 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (b.laserPhase === 'fire') {
          ctx.strokeStyle = arch === 'titan' ? '#e879f9' : '#38bdf8';
          ctx.lineWidth = 24;
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  function drawProjectilesAndEffects() {
    const camMinX = state.cameraX - 90;
    const camMaxX = state.cameraX + W + 90;

    ctx.fillStyle = '#facc15';
    for (const s of state.shells) {
      if (s.x < camMinX || s.x > camMaxX) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillRect(-3, -1.5, 6, 3);
      ctx.restore();
    }

    if (state.shockwaves.length > 0) {
      ctx.save();
      ctx.lineWidth = 2.5;
      for (let i = 0; i < state.shockwaves.length; i++) {
        const sw = state.shockwaves[i];
        if (sw.x + sw.maxRadius < camMinX || sw.x - sw.maxRadius > camMaxX) continue;
        ctx.globalAlpha = Math.max(0, sw.life);
        ctx.strokeStyle = sw.color;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    const hasBlasterShot = window.ASSETS && window.ASSETS.isReady('shotBlaster');
    const hasPlasmaShot = window.ASSETS && window.ASSETS.isReady('shotPlasma');
    const hasEnemyShot = window.ASSETS && window.ASSETS.isReady('enemyShot');

    for (const bl of state.bullets) {
      if (bl.x < camMinX || bl.x > camMaxX) continue;
      ctx.save();
      const ang = (bl.gravity > 0 || bl.homing > 0 || bl.bounces > 0 || bl.angle === undefined)
        ? Math.atan2(bl.vy, bl.vx)
        : bl.angle;
      ctx.translate(Math.round(bl.x), Math.round(bl.y));
      ctx.rotate(ang);

      if (bl.weaponId === 'plasma' && hasPlasmaShot) {
        const img = window.ASSETS.images.shotPlasma;
        const f = Math.floor(bl.age * 20) % 4;
        ctx.rotate(Math.PI);
        ctx.drawImage(img, f * 48, 0, 48, 32, -24, -15, 46, 30);
      } else if (bl.weaponId === 'rocket') {
        if (window.ASSETS && window.ASSETS.isReady('flame')) {
          const f = Math.floor(bl.age * 28) % 4;
          ctx.save();
          ctx.rotate(-Math.PI * 0.5);
          ctx.drawImage(window.ASSETS.images.flame, f * 30, 0, 30, 38, -11, -30, 22, 24);
          ctx.restore();
        }
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-12, -5, 18, 10);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-7, -5, 4, 10);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(6, -6);
        ctx.lineTo(16, 0);
        ctx.lineTo(6, 6);
        ctx.closePath();
        ctx.fill();
      } else if (bl.fromPlayer && hasBlasterShot) {
        const img = (bl.weaponId === 'shotgun' ? stageDrawables.shotShotgun : stageDrawables.shotPistol) ||
          getFilteredDrawable('shotBlaster', window.ASSETS.images.shotBlaster, bl.weaponId === 'shotgun' ? 'hue-rotate(155deg) saturate(2.2)' : 'hue-rotate(175deg) brightness(1.3)');
        const f = Math.floor(bl.age * 24) % 3;
        ctx.drawImage(img, f * 15, 0, 15, 11, -11, -7, 22, 14);
      } else if (bl.groundWave) {
        ctx.fillStyle = bl.color;
        ctx.beginPath();
        ctx.moveTo(-14, 14);
        ctx.lineTo(0, -24 - Math.sin(bl.age * 24) * 5);
        ctx.lineTo(14, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 2, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (bl.style === 'missile') {
        ctx.fillStyle = bl.color;
        ctx.fillRect(-10, -4, 14, 8);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(4, -5);
        ctx.lineTo(13, 0);
        ctx.lineTo(4, 5);
        ctx.closePath();
        ctx.fill();
      } else if (bl.style === 'acid' || bl.style === 'meteor' || bl.style === 'mortar' || bl.style === 'imperial' || bl.parried) {
        ctx.fillStyle = bl.color;
        ctx.beginPath();
        ctx.arc(0, 0, bl.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, bl.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (!bl.fromPlayer && hasEnemyShot) {
        const img = window.ASSETS.images.enemyShot;
        ctx.drawImage(img, -9, -9, 18, 18);
      } else {
        ctx.fillStyle = bl.color;
        ctx.beginPath();
        ctx.arc(0, 0, bl.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const fx of state.spriteFX) {
      if (fx.x < camMinX || fx.x > camMaxX) continue;
      if (!window.ASSETS || !window.ASSETS.isReady(fx.key)) continue;
      const img = window.ASSETS.images[fx.key];
      const f = fx.startFrame + Math.min(fx.frames - 1, Math.floor(fx.elapsed * fx.fps));
      const dw = fx.frameW * fx.scale;
      const dh = fx.frameH * fx.scale;
      ctx.save();
      ctx.translate(Math.round(fx.x), Math.round(fx.y));
      if (fx.rotation) ctx.rotate(fx.rotation);
      ctx.drawImage(img, f * fx.frameW, 0, fx.frameW, fx.frameH, -dw * 0.5, -dh * 0.5, dw, dh);
      ctx.restore();
    }

    if (state.particles.length > 0) {
      ctx.save();
      let lastColor = '';
      for (const pt of state.particles) {
        if (pt.x < camMinX || pt.x > camMaxX) continue;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        if (pt.color !== lastColor) {
          ctx.fillStyle = pt.color;
          lastColor = pt.color;
        }
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      ctx.restore();
    }

    if (state.floatingTexts.length > 0) {
      ctx.save();
      ctx.font = 'bold 14px Segoe UI';
      ctx.textAlign = 'center';
      for (const ft of state.floatingTexts) {
        if (ft.x < camMinX || ft.x > camMaxX) continue;
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.fillStyle = '#090d16';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }
  }

  function drawHUD() {
    const p = state.player;
    if (!p) return;

    const meta = state.meta || window.STAGE_META[0];

    // Panel de salud, misión y puntos (arriba izquierda)
    ctx.fillStyle = 'rgba(11, 17, 32, 0.88)';
    ctx.fillRect(16, 14, 278, 58);
    ctx.strokeStyle = meta.trimColor;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(16, 14, 278, 58);

    const curLang = window.I18N ? window.I18N.getLang() : 'es';
    if (hudCache.lang !== curLang) {
      hudCache.lang = curLang;
      hudCache.score = -1;
      hudCache.hp = -1;
      hudCache.stageId = -1;
      hudCache.stagePB = undefined;
      hudCache.parryKey = '';
    }
    if (hudCache.stageId !== meta.id || hudCache.stageIdx !== state.stageIndex) {
      hudCache.stageId = meta.id;
      hudCache.stageIdx = state.stageIndex;
      hudCache.stageHeader = `${tr(`stage.${meta.id}.code`)} (${state.stageIndex + 1}/5)`;
    }
    if (hudCache.score !== state.score) {
      hudCache.score = state.score;
      hudCache.ptsText = tr('hud.pts', { score: state.score });
    }
    if (hudCache.hp !== p.hp || hudCache.maxHp !== p.maxHp) {
      hudCache.hp = p.hp;
      hudCache.maxHp = p.maxHp;
      hudCache.armorText = tr('hud.armor', { hp: p.hp, max: p.maxHp });
    }

    const stageCode = tr(`stage.${meta.id}.code`);
    const stageName = tr(`stage.${meta.id}.name`);
    const stageSub = tr(`stage.${meta.id}.sub`);

    ctx.fillStyle = meta.trimColor;
    ctx.font = 'bold 11px Segoe UI';
    ctx.textAlign = 'left';
    ctx.fillText(hudCache.stageHeader, 28, 31);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px Segoe UI';
    ctx.textAlign = 'right';
    ctx.fillText(hudCache.ptsText, 282, 31);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, 39, 254, 16);
    const hpRatio = p.hp / p.maxHp;
    ctx.fillStyle = hpRatio > 0.5 ? '#10b981' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(28, 39, 254 * hpRatio, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(hudCache.armorText, 155, 51);

    // Barra fina de progreso del nivel bajo el panel de salud
    const prog = Math.min(1, p.x / (window.LEVEL_WIDTH - 250));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, 60, 254, 5);
    ctx.fillStyle = meta.trimColor;
    ctx.fillRect(28, 60, 254 * prog, 5);

    // Indicador de Parry (F / Clic derecho)
    const parryReady = p.parryCooldown <= 0;
    const rawParryKey = getSetting('keybinds', { parry: 'KeyF' }).parry;
    if (hudCache.parryKey !== rawParryKey) {
      hudCache.parryKey = rawParryKey;
      const parryKeyCode = (window.GameSettings && window.GameSettings.formatKeyCode)
        ? window.GameSettings.formatKeyCode(rawParryKey)
        : 'F';
      hudCache.parryText = `[${parryKeyCode}/RMB] PARRY`;
    }
    ctx.fillStyle = 'rgba(11, 17, 32, 0.85)';
    ctx.fillRect(16, 78, 128, 18);
    ctx.strokeStyle = parryReady ? '#38bdf8' : '#334155';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(16, 78, 128, 18);
    const pRatio = parryReady ? 1 : Math.max(0, 1 - p.parryCooldown / 0.44);
    ctx.fillStyle = parryReady ? 'rgba(56, 189, 248, 0.25)' : 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(17, 79, 126 * pRatio, 16);
    ctx.fillStyle = parryReady ? '#e0f2fe' : '#94a3b8';
    ctx.font = 'bold 10px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(hudCache.parryText, 80, 91);

    // Panel central de Cronómetro de Speedrun (entre Salud y Armas)
    const timerX = 306;
    const timerW = 248;
    const isBossRush = state.gameMode === 'bossrush';
    const isHardcore = state.gameMode === 'hardcore';
    const stagePB = isBossRush
      ? state.records.bossRushPB
      : (isHardcore ? state.records.hardcoreStagePBs[state.stageIndex] : state.records.stagePBs[state.stageIndex]);
    const displayClock = isBossRush ? state.campaignTime : state.stageTime;
    ctx.fillStyle = 'rgba(11, 17, 32, 0.90)';
    ctx.fillRect(timerX, 14, timerW, 58);
    ctx.strokeStyle = state.lastStageNewPB ? '#fde047' : (isHardcore ? '#f43f5e' : isBossRush ? '#fbbf24' : '#475569');
    ctx.lineWidth = state.lastStageNewPB ? 2.2 : 1.5;
    ctx.strokeRect(timerX, 14, timerW, 58);

    // Tiempo actual del nivel en fuente monoespaciada (sin saltos de ancho)
    ctx.textAlign = 'center';
    let timerColor = '#f8fafc';
    if (!state.timerRunning && state.boss && state.boss.defeated) {
      timerColor = state.lastStageNewPB ? '#fde047' : '#34d399';
    } else if (stagePB !== null && displayClock > stagePB) {
      timerColor = '#fda4af';
    }
    ctx.fillStyle = timerColor;
    ctx.font = 'bold 22px Consolas, "Courier New", monospace';
    ctx.fillText(formatSpeedrunTime(displayClock), timerX + timerW * 0.5, 40);

    // Fila inferior: PB del nivel y Tiempo Total de Campaña (Any%)
    ctx.font = 'bold 11px Consolas, "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`PB ${formatSpeedrunTime(stagePB)}`, timerX + 10, 62);

    ctx.textAlign = 'right';
    ctx.fillStyle = state.isFullCampaignRun ? '#fbbf24' : '#94a3b8';
    const totalLabel = isBossRush
      ? `BR ${state.stageIndex + 1}/5`
      : (state.isFullCampaignRun ? `TOT ${formatSpeedrunTime(state.campaignTime)}` : tr('hud.practice'));
    ctx.fillText(totalLabel, timerX + timerW - 10, 62);

    // Etiqueta de modo / No-Hit y Split en vivo bajo el cronómetro
    if (isHardcore || isBossRush || !state.tookDamage) {
      ctx.font = 'bold 10px Segoe UI';
      ctx.textAlign = 'center';
      const modeTag = isHardcore ? tr('mode.hardcore') : isBossRush ? tr('mode.bossrush') : '';
      const noHitTag = !state.tookDamage ? tr('hud.noHit') : '';
      const combinedTag = [modeTag, noHitTag].filter(Boolean).join(' • ');
      ctx.fillStyle = isHardcore ? '#fda4af' : !state.tookDamage ? '#fde047' : '#fbbf24';
      ctx.fillText(combinedTag, timerX + timerW * 0.5, 86);
    }

    if (state.splitTimer > 0 && state.splitText && getSetting('showSplits', true)) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.splitTimer);
      ctx.fillStyle = 'rgba(11, 17, 32, 0.90)';
      ctx.fillRect(timerX + 24, 92, timerW - 48, 22);
      ctx.strokeStyle = state.splitDelta === null ? '#38bdf8' : (state.splitDelta <= 0 ? '#34d399' : '#f43f5e');
      ctx.lineWidth = 1.2;
      ctx.strokeRect(timerX + 24, 92, timerW - 48, 22);
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px Consolas, "Courier New", monospace';
      ctx.fillStyle = state.splitDelta === null ? '#38bdf8' : (state.splitDelta <= 0 ? '#34d399' : '#fda4af');
      const dTxt = state.splitDelta !== null ? ` (${formatDeltaTime(state.splitDelta)})` : '';
      ctx.fillText(`${state.splitText}${dTxt}`, timerX + timerW * 0.5, 107);
      ctx.restore();
    }

    // Selector de armas (arriba derecha)
    const cardW = 106;
    const gap = 6;
    const startX = W - 16 - (state.arsenal.length * cardW + (state.arsenal.length - 1) * gap);

    state.arsenal.forEach((w, idx) => {
      const cx = startX + idx * (cardW + gap);
      const unlocked = isWeaponUnlocked(idx);
      const selected = idx === state.weaponIndex;
      ctx.fillStyle = !unlocked
        ? 'rgba(11, 17, 32, 0.48)'
        : selected ? 'rgba(30, 41, 59, 0.96)' : 'rgba(11, 17, 32, 0.78)';
      ctx.fillRect(cx, 14, cardW, 54);
      ctx.strokeStyle = !unlocked ? '#1e293b' : (selected ? w.color : '#334155');
      ctx.lineWidth = selected ? 2.5 : 1.2;
      ctx.strokeRect(cx, 14, cardW, 54);

      ctx.fillStyle = !unlocked ? '#475569' : (selected ? w.color : '#94a3b8');
      ctx.font = 'bold 11px Segoe UI';
      ctx.textAlign = 'left';
      ctx.fillText(`[${w.key}] ${tr(`weapon.${w.id}`)}`, cx + 8, 32);

      ctx.fillStyle = !unlocked ? '#64748b' : '#e2e8f0';
      ctx.font = 'bold 13px Segoe UI';
      let ammoText = w.infinite ? tr('weapon.inf') : `${w.ammo}/${w.maxAmmo}`;
      if (!unlocked) {
        ammoText = '🔒 10s';
      } else if (state.gameMode === 'hardcore' && idx !== 1 && state.hardcoreArsenalTimer > 0) {
        ctx.fillStyle = '#38bdf8';
        ammoText = w.infinite
          ? `⏱ ${state.hardcoreArsenalTimer.toFixed(1)}s`
          : `${w.ammo} (${state.hardcoreArsenalTimer.toFixed(0)}s)`;
      }
      ctx.fillText(ammoText, cx + 8, 54);
    });

    // Cartel de inicio de Misión estilo Metal Slug
    if (state.stageBannerTimer > 0) {
      const alpha = Math.min(1, state.stageBannerTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.fillRect(W * 0.5 - 230, 96, 460, 74);
      ctx.strokeStyle = meta.trimColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(W * 0.5 - 230, 96, 460, 74);

      ctx.textAlign = 'center';
      ctx.fillStyle = meta.trimColor;
      ctx.font = '900 22px Segoe UI';
      ctx.fillText(`${stageCode}: ${stageName}`, W * 0.5, 126);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px Segoe UI';
      ctx.fillText(stageSub, W * 0.5, 152);
      ctx.restore();
    }

    // Radio táctica narrativa (sin detener el juego ni el cronómetro)
    if (state.commsTimer > 0 && state.commsKey && getSetting('showStory', true)) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.commsTimer * 1.4);
      const boxW = Math.min(620, W - 32);
      const boxX = 16;
      const boxY = H - 78;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.90)';
      ctx.fillRect(boxX, boxY, boxW, 34);
      ctx.strokeStyle = meta.trimColor;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(boxX, boxY, boxW, 34);
      ctx.fillStyle = meta.trimColor;
      ctx.font = 'bold 10px Segoe UI';
      ctx.textAlign = 'left';
      ctx.fillText(tr('hud.commsPrefix'), boxX + 10, boxY + 13);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px Segoe UI';
      ctx.fillText(tr(state.commsKey), boxX + 10, boxY + 27);
      ctx.restore();
    }

    // Notificación flotante de pista BGM / Volumen
    if (state.bgmNoticeTimer > 0 && state.bgmNotice) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.bgmNoticeTimer);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(16, H - 36, 330, 24);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.strokeRect(16, H - 36, 330, 24);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px Segoe UI';
      ctx.textAlign = 'left';
      ctx.fillText(state.bgmNotice, 25, H - 20);
      ctx.restore();
    }

    // Barra de vida del Sub-Jefe o Jefe Final cuando están activos
    const activeBoss = (state.boss && state.boss.active && !state.boss.defeated)
      ? { entity: state.boss, prefix: tr('hud.bossPrefix'), color: '#f43f5e' }
      : (state.midBoss && state.midBoss.active && !state.midBoss.defeated)
        ? { entity: state.midBoss, prefix: tr('hud.midBossPrefix'), color: '#f59e0b' }
        : null;

    if (activeBoss) {
      const bw = 420;
      const bx = (W - bw) * 0.5;
      const by = H - 38;
      ctx.fillStyle = 'rgba(11, 17, 32, 0.92)';
      ctx.fillRect(bx - 8, by - 20, bw + 16, 32);
      ctx.strokeStyle = activeBoss.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 8, by - 20, bw + 16, 32);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 11px Segoe UI';
      ctx.textAlign = 'center';
      ctx.fillText(`${activeBoss.prefix}: ${activeBoss.entity.name}`, W * 0.5, by - 6);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, 8);
      ctx.fillStyle = activeBoss.color;
      ctx.fillRect(bx, by, bw * (activeBoss.entity.hp / activeBoss.entity.maxHp), 8);
    }

    // Mira táctica
    if (mouse.active) {
      ctx.save();
      ctx.strokeStyle = state.arsenal[state.weaponIndex].color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2);
      ctx.moveTo(mouse.x - 14, mouse.y);
      ctx.lineTo(mouse.x - 5, mouse.y);
      ctx.moveTo(mouse.x + 5, mouse.y);
      ctx.lineTo(mouse.x + 14, mouse.y);
      ctx.moveTo(mouse.x, mouse.y - 14);
      ctx.lineTo(mouse.x, mouse.y - 5);
      ctx.moveTo(mouse.x, mouse.y + 5);
      ctx.lineTo(mouse.x, mouse.y + 14);
      ctx.stroke();
      ctx.restore();
    }

    if (perf.showOverlay) {
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
      ctx.fillRect(W - 156, H - 34, 140, 22);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.strokeRect(W - 156, H - 34, 140, 22);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 11px Consolas, "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${perf.fps} FPS | ${perf.frameMs.toFixed(2)}ms`, W - 86, H - 19);
      ctx.restore();
    }
  }

  function drawTitleScreen() {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.68)';
    ctx.fillRect(0, 0, W, H);

    const cw = 660;
    const ch = 368;
    const cx = (W - cw) * 0.5;
    const cy = (H - ch) * 0.5;
    const selMeta = window.STAGE_META[state.selectedStartStage];
    const modeColor = state.gameMode === 'hardcore' ? '#f43f5e' : state.gameMode === 'bossrush' ? '#fbbf24' : selMeta.trimColor;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = modeColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx, cy, cw, ch);

    if (window.ASSETS && window.ASSETS.isReady('playerRunShoot')) {
      const img = window.ASSETS.images.playerRunShoot;
      const f = Math.floor(state.time * 12) % 10;
      ctx.drawImage(img, f * 80, 0, 80, 80, cx + 24, cy + 16, 96, 96);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f97316';
    ctx.font = '900 36px Segoe UI';
    ctx.fillText('IRON VIPER', W * 0.5, cy + 56);

    const selCode = tr(`stage.${selMeta.id}.code`);
    const selName = tr(`stage.${selMeta.id}.name`);
    const selSub = tr(`stage.${selMeta.id}.sub`);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px Segoe UI';
    ctx.fillText(tr('title.sub1'), W * 0.5, cy + 88);
    ctx.fillText(tr('title.sub2'), W * 0.5, cy + 112);

    // Selector de Modo de Juego (Normal / Hardcore / Boss Rush)
    const modeDescKey = state.gameMode === 'hardcore' ? 'mode.descHardcore' : state.gameMode === 'bossrush' ? 'mode.descBossRush' : 'mode.descNormal';
    ctx.fillStyle = 'rgba(11, 17, 32, 0.85)';
    ctx.fillRect(cx + 50, cy + 124, cw - 100, 26);
    ctx.strokeStyle = modeColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx + 50, cy + 124, cw - 100, 26);
    ctx.fillStyle = modeColor;
    ctx.font = 'bold 12px Segoe UI';
    ctx.fillText(tr('title.modeHint', { mode: tr(`mode.${state.gameMode}`), desc: tr(modeDescKey) }), W * 0.5, cy + 141);

    // Selector interactivo de Misión Inicial + Récords de Speedrun
    const boxY = cy + 160;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    ctx.fillRect(cx + 50, boxY, cw - 100, 108);
    ctx.strokeStyle = modeColor;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(cx + 50, boxY, cw - 100, 108);

    ctx.fillStyle = modeColor;
    ctx.font = 'bold 18px Segoe UI';
    if (state.gameMode === 'bossrush') {
      ctx.fillText(`★ ${tr('cat.bossrush')} ★`, W * 0.5, boxY + 28);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px Segoe UI';
      ctx.fillText(tr('mode.descBossRush'), W * 0.5, boxY + 50);
    } else {
      ctx.fillText(`◀  ${selCode}: ${selName}  ▶`, W * 0.5, boxY + 28);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px Segoe UI';
      ctx.fillText(selSub, W * 0.5, boxY + 50);
    }

    const activeStagePB = state.gameMode === 'hardcore' ? state.records.hardcoreStagePBs[state.selectedStartStage] : state.records.stagePBs[state.selectedStartStage];
    const activeCampPB = state.gameMode === 'bossrush' ? state.records.bossRushPB : (state.gameMode === 'hardcore' ? state.records.hardcoreCampaignPB : state.records.campaignPB);
    const selPB = formatSpeedrunTime(state.gameMode === 'bossrush' ? state.records.bossRushPB : activeStagePB);
    const campPB = formatSpeedrunTime(activeCampPB);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px Consolas, "Courier New", monospace';
    ctx.fillText(tr('title.records', { stagePB: selPB, campPB }), W * 0.5, boxY + 73);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px Segoe UI';
    ctx.fillText(`${tr('title.bgmHint', { track: window.sfx.getTrackTitle(state.gameMode === 'bossrush' ? 'boss' : selMeta.bgmKey) })}  •  ${tr('title.padHint')}`, W * 0.5, boxY + 95);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px Segoe UI';
    ctx.fillText(tr('title.startHint'), W * 0.5, cy + 318);
  }

  function drawOverlayCard(title, subtitle, hint, accentColor) {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
    ctx.fillRect(0, 0, W, H);

    const lines = subtitle.split('\n');
    const extraH = Math.max(0, lines.length - 3) * 26;
    const cw = Math.max(580, Math.min(720, lines.length > 3 ? 650 : 580));
    const ch = 268 + extraH;
    const cx = (W - cw) * 0.5;
    const cy = (H - ch) * 0.5;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx, cy, cw, ch);

    ctx.textAlign = 'center';
    ctx.fillStyle = accentColor;
    ctx.font = '900 32px Segoe UI';
    ctx.fillText(title, W * 0.5, cy + 58);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '15px Segoe UI';
    lines.forEach((line, idx) => {
      ctx.fillText(line, W * 0.5, cy + 106 + idx * 26);
    });

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px Segoe UI';
    ctx.fillText(hint, W * 0.5, cy + ch - 36);
  }

  function render() {
    ctx.setTransform(renderScaleX, 0, 0, renderScaleY, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawBackground();

    if (state.mode === 'title') {
      drawTitleScreen();
      return;
    }

    ctx.save();
    const shakeMul = getSetting('screenShake', true) ? 1 : 0;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * shakeMul : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * shakeMul : 0;
    ctx.translate(Math.round(-state.cameraX + shakeX), Math.round(shakeY));

    drawPlatforms();
    drawBarrelsAndPickups();
    drawEnemies();
    drawMidBoss();
    drawBoss();
    drawPlayer();
    drawProjectilesAndEffects();

    ctx.restore();

    if (state.parryFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(0.26, state.parryFlash * 1.4)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    drawHUD();

    const curCode = tr(`stage.${state.meta.id}.code`);
    const curName = tr(`stage.${state.meta.id}.name`);

    if (state.mode === 'paused') {
      drawOverlayCard(
        tr('pause.title'),
        tr('pause.body', { code: curCode, name: curName, track: window.sfx.getTrackTitle() }),
        tr('pause.hint'),
        '#38bdf8'
      );
    } else if (state.mode === 'stageclear') {
      const nextMeta = window.STAGE_META[state.stageIndex + 1] || window.STAGE_META[state.stageIndex];
      const nextCode = tr(`stage.${nextMeta.id}.code`);
      const nextName = tr(`stage.${nextMeta.id}.name`);
      const deltaStr = state.lastStageDelta !== null ? ` (${formatDeltaTime(state.lastStageDelta)})` : '';
      const pbBadge = state.lastStageNewPB ? tr('clear.newPb') : '';
      const runLine = state.isFullCampaignRun
        ? tr('clear.campTotal', { time: formatSpeedrunTime(state.campaignTime) })
        : tr('clear.supplies', { score: state.score });
      const storyOutcome = state.gameMode === 'bossrush' ? '' : `${tr(`stage.${state.meta.id}.clear`)}\n`;
      const nextLine = state.gameMode === 'bossrush'
        ? tr('clear.brNext', { cur: state.stageIndex + 2, name: nextMeta.bossName })
        : tr('clear.next', { code: nextCode, name: nextName });
      drawOverlayCard(
        tr('clear.title', { code: curCode }),
        `${storyOutcome}${tr('clear.lvlTime', { time: formatSpeedrunTime(state.gameMode === 'bossrush' ? state.campaignTime : state.stageTime), delta: deltaStr, pb: pbBadge })}\n${runLine}\n${nextLine}`,
        tr('clear.hint'),
        '#34d399'
      );
    } else if (state.mode === 'gameover') {
      const cpHint = (state.checkpointX > 200 && state.gameMode === 'normal')
        ? tr('over.hintCp')
        : tr('over.hintRetry');
      drawOverlayCard(
        tr('over.title'),
        tr('over.body', { code: curCode, name: curName, score: state.score }),
        cpHint,
        '#f43f5e'
      );
    } else if (state.mode === 'victory') {
      const isBr = state.gameMode === 'bossrush';
      const campLine = isBr
        ? tr('vic.brLine', { time: formatSpeedrunTime(state.campaignTime), pb: state.lastCampaignNewPB ? tr('clear.newPb') : '' })
        : (state.isFullCampaignRun
          ? tr('vic.campLine', { time: formatSpeedrunTime(state.campaignTime), pb: state.lastCampaignNewPB ? tr('clear.newPb') : '' })
          : tr('vic.stageLine', { time: formatSpeedrunTime(state.stageTime), pb: state.lastStageNewPB ? tr('clear.newPb') : '' }));
      const noHitSuffix = !state.tookDamage ? `  •  ★ ${tr('hud.noHit')}` : '';
      drawOverlayCard(
        isBr ? tr('vic.brTitle') : tr('vic.title'),
        `${tr('vic.body', { epilogue: tr('vic.epilogue'), line: campLine, score: state.score })}${noHitSuffix}`,
        tr('vic.hint'),
        '#fbbf24'
      );
    }
  }

  let lastTs = performance.now();
  function frame(now) {
    const rawDt = (now - lastTs) / 1000;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    lastTs = now;

    const t0 = performance.now();
    try {
      update(dt);
      render();
    } catch (err) {
      console.error('[IRON VIPER] Frame error:', err);
    }
    const workMs = performance.now() - t0;

    perf.frames++;
    perf.accTime += rawDt;
    perf.accWorkMs += workMs;
    if (perf.accTime >= 0.4) {
      perf.fps = Math.round(perf.frames / perf.accTime);
      perf.frameMs = perf.accWorkMs / perf.frames;
      perf.frames = 0;
      perf.accTime = 0;
      perf.accWorkMs = 0;
    }

    for (const k in justPressed) {
      delete justPressed[k];
    }
    for (const k in touchJust) {
      touchJust[k] = false;
    }
    mouse.justClicked = false;
    mouse.rightJustClicked = false;

    requestAnimationFrame(frame);
  }

  if (window.Leaderboard && typeof window.Leaderboard.onModeChange === 'function') {
    window.Leaderboard.onModeChange((mode) => {
      if (state.mode === 'title' && GAME_MODES.includes(mode)) {
        state.gameMode = mode;
      }
    });
  }

  loadStage(0, false);
  state.mode = 'title';
  window.sfx.playBGM('title');
  if (window.ASSETS && typeof window.ASSETS.onAllLoaded === 'function') {
    window.ASSETS.onAllLoaded(() => prewarmStageTextures(state.meta));
  }
  requestAnimationFrame(frame);
})();
