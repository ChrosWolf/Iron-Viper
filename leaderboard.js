// Cliente de Leaderboard Global para IRON VIPER (Supabase Edge Function + RPC Rank + Fallback Local)
(() => {
  window.SUPABASE_CONFIG = {
    url: 'https://neqmqtndonryhdvcimbo.supabase.co',
    publishableKey: 'sb_publishable_Ek07RP3ldAGGrWwrhZ7png_rp8-TlkH'
  };

  const NICK_STORAGE_KEY = 'iron_viper_player_nick';
  const NICK_CONFIRMED_KEY = 'iron_viper_nick_confirmed';
  const PILOT_TOKEN_KEY = 'iron_viper_pilot_secret_v1';
  const LOCAL_BOARD_KEY = 'iron_viper_local_leaderboard_v2';
  const BLOCKED_DEFAULTS = new Set(['viper-01', 'anonimo', 'anónimo', 'anonymous', 'player', 'jugador', 'test', 'admin', 'piloto']);
  const VALID_MODES = ['normal', 'hardcore', 'bossrush'];

  function tr(key, vars) {
    return window.I18N ? window.I18N.t(key, vars) : key;
  }

  let activeMode = 'normal';
  let activeCategory = 'campaign';
  let isLoading = false;
  let lastRows = [];
  let lastRankInfo = null;
  let hasCustomToast = false;
  const modeListeners = new Set();

  const nickInput = document.getElementById('playerNickInput');
  const saveNickBtn = document.getElementById('saveNickBtn');
  const refreshBtn = document.getElementById('refreshLeaderboardBtn');
  const statusBadge = document.getElementById('lbStatusBadge');
  const listEl = document.getElementById('leaderboardList');
  const myRankEl = document.getElementById('lbMyRank');
  const toastEl = document.getElementById('lbToast');
  const tabsWrap = document.querySelector('.lb-tabs');
  const tabButtons = Array.from(document.querySelectorAll('.lb-tab'));
  const modeButtons = Array.from(document.querySelectorAll('.lb-mode-btn'));

  const nickModal = document.getElementById('nickGateModal');
  const nickGateForm = document.getElementById('nickGateForm');
  const nickGateInput = document.getElementById('nickGateInput');
  const nickGateError = document.getElementById('nickGateError');

  function hasRemoteConfig() {
    return Boolean(
      window.SUPABASE_CONFIG &&
      window.SUPABASE_CONFIG.url &&
      window.SUPABASE_CONFIG.publishableKey
    );
  }

  function getOrCreatePilotToken() {
    try {
      let tok = localStorage.getItem(PILOT_TOKEN_KEY);
      if (tok && tok.length >= 16) return tok;
      const bytes = new Uint8Array(16);
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
      }
      tok = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(PILOT_TOKEN_KEY, tok);
      return tok;
    } catch (_) {
      return 'fallback_pilot_token_0123456789abcdef';
    }
  }

  function formatTimeMs(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return '--:--.--';
    const totalMs = Math.max(0, Math.round(ms));
    const minutes = Math.floor(totalMs / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const centis = Math.floor((totalMs % 1000) / 10);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
  }

  function sanitizeNick(raw) {
    return String(raw || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 16);
  }

  function validateNick(raw) {
    const cleaned = sanitizeNick(raw);
    if (cleaned.length < 2) {
      return { ok: false, reason: tr('lb.errMinLen') };
    }
    if (BLOCKED_DEFAULTS.has(cleaned.toLowerCase())) {
      return { ok: false, reason: tr('lb.errGeneric') };
    }
    return { ok: true, nick: cleaned };
  }

  function hasValidConfirmedNick() {
    try {
      const saved = sanitizeNick(localStorage.getItem(NICK_STORAGE_KEY) || '');
      if (!saved || BLOCKED_DEFAULTS.has(saved.toLowerCase()) || saved.length < 2) {
        return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function getPlayerName() {
    try {
      const saved = sanitizeNick(localStorage.getItem(NICK_STORAGE_KEY) || '');
      if (saved && saved.length >= 2 && !BLOCKED_DEFAULTS.has(saved.toLowerCase())) {
        return saved;
      }
    } catch (_) {}
    return '';
  }

  async function claimNickRemote(nick) {
    if (!hasRemoteConfig()) return { ok: true };
    const base = window.SUPABASE_CONFIG.url.replace(/\/$/, '');
    try {
      const res = await fetch(`${base}/functions/v1/submit-run`, {
        method: 'POST',
        headers: {
          apikey: window.SUPABASE_CONFIG.publishableKey,
          Authorization: `Bearer ${window.SUPABASE_CONFIG.publishableKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'claim',
          player_name: nick,
          pilot_token: getOrCreatePilotToken()
        })
      });
      if (res.status === 409) {
        return { ok: false, reason: tr('lb.errAliasTaken') };
      }
      if (!res.ok) {
        return { ok: true }; // Dejar pasar si hay fallo de red temporal
      }
      return { ok: true };
    } catch (_) {
      return { ok: true };
    }
  }

  async function setPlayerName(name) {
    const check = validateNick(name);
    if (!check.ok) {
      showToast(check.reason, 'warn');
      openNickModal(check.reason);
      return getPlayerName();
    }
    const nick = check.nick;
    const claim = await claimNickRemote(nick);
    if (!claim.ok) {
      showToast(claim.reason, 'warn');
      if (isGateOpen()) {
        if (nickGateError) nickGateError.textContent = claim.reason;
      } else {
        openNickModal(claim.reason);
      }
      return getPlayerName();
    }

    try {
      localStorage.setItem(NICK_STORAGE_KEY, nick);
      localStorage.setItem(NICK_CONFIRMED_KEY, '1');
    } catch (_) {}
    if (nickInput) nickInput.value = nick;
    closeNickModal();
    showToast(tr('lb.pilotActive', { nick }), 'info');
    return nick;
  }

  function openNickModal(errorMsg = '') {
    if (!nickModal) return;
    nickModal.classList.remove('hidden');
    if (nickGateError) nickGateError.textContent = errorMsg;
    if (nickGateInput) {
      const existing = getPlayerName();
      if (existing) nickGateInput.value = existing;
      setTimeout(() => nickGateInput.focus(), 30);
    }
  }

  function closeNickModal() {
    if (!nickModal) return;
    nickModal.classList.add('hidden');
    if (nickGateError) nickGateError.textContent = '';
  }

  function isGateOpen() {
    return Boolean(nickModal && !nickModal.classList.contains('hidden'));
  }

  function loadLocalBoard() {
    try {
      const raw = localStorage.getItem(LOCAL_BOARD_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  function saveLocalBoard(board) {
    try {
      localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(board));
    } catch (_) {}
  }

  function showToast(msg, kind = 'info') {
    hasCustomToast = true;
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = `lb-toast ${kind}`;
  }

  function updateStatusBadge() {
    if (!statusBadge) return;
    if (hasRemoteConfig()) {
      statusBadge.textContent = tr('lb.statusOnline');
      statusBadge.className = 'lb-status online';
    } else {
      statusBadge.textContent = tr('lb.statusLocal');
      statusBadge.className = 'lb-status local';
    }
  }

  function getEffectiveCategory() {
    return activeMode === 'bossrush' ? 'bossrush' : activeCategory;
  }

  function renderMyRank(info) {
    lastRankInfo = info;
    if (!myRankEl) return;
    const nick = getPlayerName();
    if (!nick || !info || typeof info.total !== 'number') {
      myRankEl.classList.add('hidden');
      myRankEl.textContent = '';
      return;
    }
    myRankEl.classList.remove('hidden');
    if (info.rank && info.rank > 0) {
      const timeTxt = formatTimeMs(info.time_ms);
      myRankEl.innerHTML = `<span>${tr('lb.myRank', { rank: info.rank, total: info.total })}</span><span>${timeTxt}${info.no_hit ? ' ★' : ''}</span>`;
    } else {
      myRankEl.textContent = tr('lb.myRankNone', { total: info.total });
    }
  }

  function renderRows(rows) {
    lastRows = rows || [];
    if (!listEl) return;
    listEl.innerHTML = '';

    const effCat = getEffectiveCategory();
    if (!rows || rows.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'lb-empty';
      empty.textContent = tr('lb.empty', { cat: tr(`cat.${effCat}`) });
      listEl.appendChild(empty);
      return;
    }

    const myNick = getPlayerName().toLowerCase();

    rows.forEach((row, index) => {
      const li = document.createElement('li');
      const isMe = String(row.player_name || '').toLowerCase() === myNick;
      li.className = `lb-row${index < 3 ? ` top-${index + 1}` : ''}${isMe ? ' is-me' : ''}`;

      const rankSpan = document.createElement('span');
      rankSpan.className = 'lb-rank';
      rankSpan.textContent = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'lb-name';
      nameSpan.textContent = row.player_name || tr('lb.anon');
      nameSpan.title = row.player_name || tr('lb.anon');
      if (row.no_hit) {
        const nh = document.createElement('span');
        nh.className = 'lb-nohit';
        nh.textContent = 'NH';
        nh.title = tr('hud.noHit');
        nameSpan.appendChild(nh);
      }

      const timeSpan = document.createElement('span');
      timeSpan.className = 'lb-time';
      timeSpan.textContent = formatTimeMs(row.time_ms);

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'lb-score';
      scoreSpan.textContent = `${row.score || 0}`;

      li.append(rankSpan, nameSpan, timeSpan, scoreSpan);
      listEl.appendChild(li);
    });
  }

  async function fetchMyRank(effCat) {
    const nick = getPlayerName();
    if (!nick || !hasRemoteConfig()) {
      renderMyRank(null);
      return;
    }
    try {
      const base = window.SUPABASE_CONFIG.url.replace(/\/$/, '');
      const res = await fetch(`${base}/rest/v1/rpc/get_pilot_rank`, {
        method: 'POST',
        headers: {
          apikey: window.SUPABASE_CONFIG.publishableKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_category: effCat,
          p_mode: activeMode,
          p_player_name: nick
        })
      });
      if (res.ok) {
        const info = await res.json();
        renderMyRank(info);
      }
    } catch (_) {}
  }

  async function fetchScores(category = activeCategory) {
    if (category !== 'bossrush') {
      activeCategory = category;
    }
    const effCat = getEffectiveCategory();

    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === activeMode);
    });
    if (tabsWrap) {
      tabsWrap.style.display = activeMode === 'bossrush' ? 'none' : 'grid';
    }
    tabButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cat === activeCategory);
    });
    updateStatusBadge();

    const localKey = `${activeMode}:${effCat}`;
    if (!hasRemoteConfig()) {
      const local = loadLocalBoard();
      const rows = (local[localKey] || []).slice(0, 12);
      renderRows(rows);
      renderMyRank(null);
      return rows;
    }

    if (isLoading) return [];
    isLoading = true;
    if (refreshBtn) refreshBtn.disabled = true;

    try {
      const base = window.SUPABASE_CONFIG.url.replace(/\/$/, '');
      const endpoint = `${base}/rest/v1/leaderboard` +
        `?category=eq.${encodeURIComponent(effCat)}` +
        `&game_mode=eq.${encodeURIComponent(activeMode)}` +
        `&select=id,player_name,time_ms,score,no_hit,game_mode,created_at` +
        `&order=time_ms.asc,score.desc&limit=12`;

      const res = await fetch(endpoint, {
        headers: {
          apikey: window.SUPABASE_CONFIG.publishableKey,
          Accept: 'application/json'
        }
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const rows = await res.json();
      renderRows(rows);
      fetchMyRank(effCat);
      return rows;
    } catch (err) {
      const local = loadLocalBoard();
      renderRows((local[localKey] || []).slice(0, 12));
      showToast(tr('lb.offline', { err: err.message }), 'warn');
      return [];
    } finally {
      isLoading = false;
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  async function submitRun({ stageIndex, stageTimeSec, stageScore, campaignTimeSec, campaignScore, hasAllStageScores, isFullCampaign, score, gameMode = 'normal', noHit = false, proof = {} }) {
    let nick = getPlayerName();
    if (nickInput && sanitizeNick(nickInput.value).length >= 2 && sanitizeNick(nickInput.value) !== nick) {
      const check = validateNick(nickInput.value);
      if (check.ok) {
        nick = await setPlayerName(check.nick);
      }
    }
    if (!nick) {
      openNickModal(tr('lb.errNeedNick'));
      return;
    }

    const mode = VALID_MODES.includes(gameMode) ? gameMode : 'normal';
    const perStagePts = Math.round(Number.isFinite(stageScore) ? stageScore : (score || 0));
    const perCampaignPts = Math.round(Number.isFinite(campaignScore) ? campaignScore : (score || 0));
    const submissions = [];
    if (mode === 'bossrush') {
      submissions.push({
        category: 'bossrush',
        time_ms: Math.round((campaignTimeSec || stageTimeSec) * 1000),
        score: Math.round(score || 0)
      });
    } else {
      const stageCat = `stage_${stageIndex + 1}`;
      submissions.push({
        category: stageCat,
        time_ms: Math.round(stageTimeSec * 1000),
        score: perStagePts
      });
      if (isFullCampaign && Number.isFinite(campaignTimeSec)) {
        submissions.push({
          category: 'campaign',
          time_ms: Math.round(campaignTimeSec * 1000),
          score: perCampaignPts
        });
      }
    }

    // Guardar copia local siempre como respaldo (1 fila por jugador y categoría)
    const local = loadLocalBoard();
    const nickLower = nick.toLowerCase();
    for (const item of submissions) {
      const k = `${mode}:${item.category}`;
      if (!Array.isArray(local[k])) local[k] = [];
      const existingIdx = local[k].findIndex((r) => String(r.player_name || '').trim().toLowerCase() === nickLower);
      if (existingIdx >= 0) {
        const prev = local[k][existingIdx];
        local[k][existingIdx] = {
          player_name: nick,
          category: item.category,
          game_mode: mode,
          no_hit: Boolean(prev.no_hit || noHit),
          time_ms: Math.min(prev.time_ms, item.time_ms),
          score: Math.max(prev.score || 0, item.score),
          created_at: item.time_ms <= prev.time_ms ? new Date().toISOString() : prev.created_at
        };
      } else {
        local[k].push({
          player_name: nick,
          category: item.category,
          game_mode: mode,
          no_hit: Boolean(noHit),
          time_ms: item.time_ms,
          score: item.score,
          created_at: new Date().toISOString()
        });
      }
      local[k].sort((a, b) => (a.time_ms - b.time_ms) || (b.score - a.score));
      local[k] = local[k].slice(0, 20);
    }
    saveLocalBoard(local);

    activeMode = mode;
    const focusCat = submissions[submissions.length - 1].category;
    if (focusCat !== 'bossrush') activeCategory = focusCat;

    if (!hasRemoteConfig()) {
      await fetchScores(focusCat);
      showToast(tr('lb.savedLocal', { time: formatTimeMs(submissions[0].time_ms) }), 'ok');
      return;
    }

    try {
      const base = window.SUPABASE_CONFIG.url.replace(/\/$/, '');
      const res = await fetch(`${base}/functions/v1/submit-run`, {
        method: 'POST',
        headers: {
          apikey: window.SUPABASE_CONFIG.publishableKey,
          Authorization: `Bearer ${window.SUPABASE_CONFIG.publishableKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'submit',
          player_name: nick,
          pilot_token: getOrCreatePilotToken(),
          game_mode: mode,
          no_hit: Boolean(noHit),
          has_all_stage_scores: Boolean(hasAllStageScores),
          proof: { bossDefeated: Boolean(proof.bossDefeated), bossesCleared: proof.bossesCleared || 1 },
          runs: submissions
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === 'alias_taken') throw new Error(tr('lb.errAliasTaken'));
        if (data.code === 'rate_limited') throw new Error(tr('lb.errRateLimit'));
        if (data.code === 'invalid_time') throw new Error(tr('lb.errInvalidTime'));
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      await fetchScores(focusCat);
      showToast(tr('lb.submitted', { nick }), 'ok');
    } catch (err) {
      await fetchScores(focusCat);
      showToast(tr('lb.submitFail', { err: String(err.message).slice(0, 56) }), 'warn');
    }
  }

  function setActiveMode(mode, notifyGame = false) {
    if (!VALID_MODES.includes(mode)) return;
    if (activeMode !== mode) {
      activeMode = mode;
      fetchScores(activeCategory);
      if (notifyGame) {
        modeListeners.forEach((fn) => {
          try { fn(activeMode); } catch (_) {}
        });
      }
    }
  }

  // Inicializar eventos UI
  if (nickGateForm) {
    nickGateForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = nickGateInput ? nickGateInput.value : '';
      const check = validateNick(val);
      if (!check.ok) {
        if (nickGateError) nickGateError.textContent = check.reason;
        if (nickGateInput) nickGateInput.focus();
        return;
      }
      const confirmed = await setPlayerName(check.nick);
      if (confirmed) {
        if (window.sfx && typeof window.sfx.init === 'function') {
          window.sfx.init();
        }
        fetchScores(activeCategory);
      }
    });
  }

  if (nickInput) {
    nickInput.value = getPlayerName();
    nickInput.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        await setPlayerName(nickInput.value);
        nickInput.blur();
        fetchScores(activeCategory);
      }
    });
  }

  if (saveNickBtn) {
    saveNickBtn.addEventListener('click', async () => {
      if (nickInput) await setPlayerName(nickInput.value);
      fetchScores(activeCategory);
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => fetchScores(activeCategory));
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      fetchScores(btn.dataset.cat);
    });
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveMode(btn.dataset.mode, true);
    });
  });

  window.Leaderboard = {
    getPlayerName,
    setPlayerName,
    fetchScores,
    submitRun,
    isGateOpen,
    openNickModal,
    setActiveMode(mode) {
      setActiveMode(mode, false);
    },
    onModeChange(fn) {
      modeListeners.add(fn);
    },
    setActiveCategory(cat) {
      if (['campaign', 'stage_1', 'stage_2', 'stage_3', 'stage_4', 'stage_5', 'bossrush'].includes(cat)) {
        fetchScores(cat);
      }
    }
  };

  if (window.I18N && typeof window.I18N.onChange === 'function') {
    window.I18N.onChange(() => {
      updateStatusBadge();
      renderRows(lastRows);
      renderMyRank(lastRankInfo);
      if (!hasCustomToast && toastEl) {
        toastEl.textContent = tr('lb.hintDefault');
      }
    });
  }

  if (!hasValidConfirmedNick()) {
    openNickModal();
  }

  getOrCreatePilotToken();
  updateStatusBadge();
  fetchScores('campaign');
})();
