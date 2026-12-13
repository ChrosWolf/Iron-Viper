// Sistema de sonido híbrido: Efectos Web Audio + Reproductor BGM multipista (estilo Metal Slug)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmVolume = 0.42;
    this.sfxVolume = 1.0;
    this.currentTrackKey = null;
    this.pendingTrackKey = 'title';
    this.unlocked = false;

    this.trackMeta = {
      title:      { src: 'assets/bgm/5_niveles/menu_principal_iron_viper_loop.mp3', title: 'Iron Viper Briefing',        preload: 'metadata', loop: true },
      level1:     { src: 'assets/bgm/5_niveles/nivel_1_erebus_awakening_loop.mp3',  title: 'Erebus Awakening (172 BPM)', preload: 'auto',     loop: true },
      level2:     { src: 'assets/bgm/5_niveles/nivel_2_coral_pulse_loop.mp3',       title: 'Coral Pulse (166 BPM)',      preload: 'auto',     loop: true },
      level3:     { src: 'assets/bgm/5_niveles/nivel_3_brass_and_fury_loop.mp3',    title: 'Brass & Fury (178 BPM)',     preload: 'auto',     loop: true },
      level4:     { src: 'assets/bgm/5_niveles/nivel_4_hourglass_titan_loop.mp3',   title: 'Hourglass Titan (174 BPM)',  preload: 'auto',     loop: true },
      level5:     { src: 'assets/bgm/5_niveles/nivel_5_unseen_finality_loop.mp3',   title: 'Unseen Finality (186 BPM)',  preload: 'auto',     loop: true },
      boss:       { src: 'assets/bgm/5_niveles/boss_emperador_mecha_loop.mp3',      title: 'Emperador Mecha',            preload: 'auto',     loop: true },
      stageclear: { src: 'assets/bgm/5_niveles/victoria_fanfarria_corta.mp3',       title: 'Mission Cleared Fanfare',    preload: 'auto',     loop: false },
      victory:    { src: 'assets/bgm/5_niveles/victoria_iron_viper_loop.mp3',       title: 'Iron Viper Victory',         preload: 'auto',     loop: true }
    };

    // Carga perezosa bajo demanda: evita 9 descargas MP3 simultáneas al abrir la página
    this.tracks = {};
    this.wasPlayingBeforeHide = false;
    this.preloadTrack('title', 'metadata');

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        const active = this.currentTrackKey ? this.tracks[this.currentTrackKey] : null;
        if (document.hidden) {
          if (active && !active.paused) {
            this.wasPlayingBeforeHide = true;
            active.pause();
          }
        } else if (this.wasPlayingBeforeHide) {
          this.wasPlayingBeforeHide = false;
          if (active && this.unlocked && !this.muted) {
            active.play().catch(() => {});
          }
        }
      });
    }
  }

  getTrack(key, preloadMode) {
    const meta = this.trackMeta[key];
    if (!meta) return null;
    let audio = this.tracks[key];
    if (!audio) {
      audio = new Audio();
      audio.src = meta.src;
      audio.loop = meta.loop !== false;
      audio.preload = preloadMode || meta.preload || 'metadata';
      audio.volume = this.muted ? 0 : this.bgmVolume;
      if (key === 'stageclear') {
        audio.addEventListener('ended', () => {
          if (this.currentTrackKey === 'stageclear') {
            this.playBGM('victory', true);
          }
        });
      }
      this.tracks[key] = audio;
    } else if (preloadMode && audio.preload !== 'auto' && preloadMode === 'auto') {
      audio.preload = 'auto';
    }
    return audio;
  }

  preloadTrack(key, mode = 'auto') {
    if (!this.trackMeta[key]) return;
    this.getTrack(key, mode);
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (!this.unlocked) {
      this.unlocked = true;
      if (this.pendingTrackKey && !this.muted) {
        this.playBGM(this.pendingTrackKey, true);
      }
    }
  }

  playBGM(key, forceRestart = false) {
    if (!this.trackMeta[key]) return;
    this.pendingTrackKey = key;

    if (this.currentTrackKey === key && !forceRestart) {
      const cur = this.getTrack(key, 'auto');
      if (cur && cur.paused && this.unlocked && !this.muted) {
        cur.play().catch(() => {});
      }
      return;
    }

    // Detener pista previa
    if (this.currentTrackKey && this.tracks[this.currentTrackKey]) {
      const prev = this.tracks[this.currentTrackKey];
      prev.pause();
      prev.currentTime = 0;
    }

    this.currentTrackKey = key;
    const next = this.getTrack(key, 'auto');
    if (!next) return;

    next.volume = this.muted ? 0 : this.bgmVolume;
    next.currentTime = 0;
    if (this.unlocked && !this.muted) {
      next.play().catch(() => {});
    }

    // Precargar suavemente la siguiente pista probable
    if (key.startsWith('level')) {
      this.preloadTrack('boss', 'auto');
      this.preloadTrack('stageclear', 'metadata');
    } else if (key === 'boss') {
      this.preloadTrack('stageclear', 'auto');
    } else if (key === 'stageclear') {
      this.preloadTrack('victory', 'auto');
    }
  }

  getTrackTitle(key) {
    const k = key || this.currentTrackKey;
    return this.trackMeta[k] ? this.trackMeta[k].title : '';
  }

  setBGMVolume(vol) {
    this.bgmVolume = Math.max(0.0, Math.min(1.0, Math.round(vol * 100) / 100));
    Object.values(this.tracks).forEach((a) => {
      a.volume = this.muted ? 0 : this.bgmVolume;
    });
    return this.bgmVolume;
  }

  setSFXVolume(vol) {
    this.sfxVolume = Math.max(0.0, Math.min(1.0, Math.round(vol * 100) / 100));
    return this.sfxVolume;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    Object.values(this.tracks).forEach((a) => {
      a.volume = this.muted ? 0 : this.bgmVolume;
    });
    if (!this.muted && this.unlocked && this.currentTrackKey && this.tracks[this.currentTrackKey]) {
      this.tracks[this.currentTrackKey].play().catch(() => {});
    }
    return this.muted;
  }

  adjustBGMVolume(delta) {
    return this.setBGMVolume(Math.round((this.bgmVolume + delta) * 20) / 20);
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  playTone(type, freqStart, freqEnd, duration, volume = 0.15) {
    if (this.muted || this.sfxVolume <= 0) return;
    this.init();
    if (!this.ctx) return;

    const scaledVol = Math.max(0.001, volume * this.sfxVolume);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(scaledVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  getNoiseBuffer() {
    if (!this.ctx) return null;
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  playNoise(duration, volume = 0.2, filterFreq = 1200) {
    if (this.muted || this.sfxVolume <= 0) return;
    this.init();
    if (!this.ctx) return;

    const buffer = this.getNoiseBuffer();
    if (!buffer) return;

    const scaledVol = Math.max(0.001, volume * this.sfxVolume);
    const now = this.ctx.currentTime;
    const dur = Math.min(duration, 0.95);
    const offset = Math.random() * Math.max(0, 1 - dur);

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(scaledVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start(now, offset, dur);
  }

  shootPistol() {
    this.playTone('square', 560, 130, 0.08, 0.11);
    this.playNoise(0.05, 0.07, 2400);
  }

  shootShotgun() {
    this.playNoise(0.22, 0.26, 1600);
    this.playTone('sawtooth', 190, 48, 0.18, 0.16);
  }

  shootPlasma() {
    this.playTone('sine', 980, 260, 0.16, 0.14);
    this.playTone('triangle', 1320, 420, 0.12, 0.09);
  }

  shootRocket() {
    this.playNoise(0.26, 0.20, 950);
    this.playTone('sawtooth', 140, 65, 0.24, 0.14);
  }

  enemyShoot() {
    this.playTone('square', 340, 140, 0.09, 0.06);
  }

  jump() {
    this.playTone('triangle', 210, 460, 0.12, 0.10);
  }

  hit() {
    this.playTone('sawtooth', 180, 70, 0.07, 0.09);
  }

  explosion() {
    this.playNoise(0.45, 0.32, 800);
    this.playTone('sine', 110, 28, 0.4, 0.22);
  }

  pickup() {
    if (this.muted || this.sfxVolume <= 0) return;
    this.init();
    if (!this.ctx) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone('triangle', n, n * 1.04, 0.09, 0.11), idx * 55);
    });
  }

  parrySwing() {
    this.playNoise(0.07, 0.12, 2600);
    this.playTone('triangle', 320, 140, 0.07, 0.10);
  }

  parryHit() {
    // Sonido metálico agudo + golpe seco estilo ULTRAKILL
    this.playTone('sine', 1480, 2240, 0.16, 0.24);
    this.playTone('triangle', 980, 1760, 0.22, 0.18);
    this.playNoise(0.11, 0.24, 3400);
  }
}

window.sfx = new SoundFX();
