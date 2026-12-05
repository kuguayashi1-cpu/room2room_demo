export const audio = {
  ctx: null,
  master: null,
  enabled: false,
  room: "other",
  timer: 0,

  unlock(enabled) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);
    }
    this.ctx.resume().catch(() => {});
    this.setEnabled(enabled);
  },

  air: null,
  birdTimer: 0,

  levelFor() {
    if (!this.enabled) return 0.0001;
    if (this.room === "room1" || this.room === "room2") return 0.85;
    return 0.0001;
  },

  setEnabled(on) {
    this.enabled = on;
    if (!this.ctx) return;
    this.ctx.resume().catch(() => {});
    this.syncBeds();
    this.syncMusic();
  },

  setRoom(room) {
    this.room = room;
    if (!this.ctx) return;
    this.syncBeds();
  },

  syncBeds() {
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.levelFor(), now, 0.12);
    if (this.enabled && this.room === "room1") this.schedule();
    else this.stopSchedule();
    if (this.loops && this.room !== "room1") {
      Object.values(this.loops).forEach((gain) => gain.gain.setTargetAtTime(0.0001, now, 0.12));
    }
    if (this.enabled && this.room === "room2") {
      this.ensureAir();
      this.air.gain.setTargetAtTime(0.04, now, 0.4);
      this.scheduleBirds();
    } else {
      this.stopBirds();
      if (this.air) this.air.gain.setTargetAtTime(0.0001, now, 0.2);
    }
  },

  ensureAir() {
    if (this.air || !this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2400;
    filter.Q.value = 0.45;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.air = gain;
  },

  stopBirds() {
    if (this.birdTimer) {
      clearTimeout(this.birdTimer);
      this.birdTimer = 0;
    }
  },

  scheduleBirds() {
    if (this.birdTimer || !this.enabled || this.room !== "room2") return;
    this.birdTimer = window.setTimeout(() => {
      this.birdTimer = 0;
      if (!this.enabled || this.room !== "room2") return;
      this.chirp();
      this.scheduleBirds();
    }, 900 + Math.random() * 2200);
  },

  chirp() {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const base = 1500 + Math.random() * 1600;
    const notes = 2 + (Math.random() < 0.45 ? 1 : 0);
    for (let i = 0; i < notes; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t0 = now + i * 0.09;
      osc.type = "sine";
      osc.frequency.setValueAtTime(base * (0.92 + Math.random() * 0.16), t0);
      osc.frequency.exponentialRampToValueAtTime(base * 1.4, t0 + 0.08);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.028, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    }
  },

  stopSchedule() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = 0;
    }
  },

  schedule() {
    if (this.timer || !this.enabled || this.room !== "room1") return;
    const wait = 280 + Math.random() * 2100;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      if (!this.enabled || this.room !== "room1") return;
      this.drop();
      if (Math.random() < 0.28) {
        window.setTimeout(() => {
          if (this.enabled && this.room === "room1") this.drop();
        }, 70 + Math.random() * 140);
      }
      this.schedule();
    }, wait);
  },

  drop() {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(700 + Math.random() * 1600, now);
    filter.Q.setValueAtTime(0.6 + Math.random() * 0.8, now);
    const f0 = 380 + Math.random() * 1100;
    osc.type = "sine";
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(70, f0 * (0.22 + Math.random() * 0.2)), now + 0.1);
    const vol = 0.01 + Math.random() * 0.028;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14 + Math.random() * 0.14);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.4);
  },

  loops: null,
  musicEl: null,
  musicGain: null,

  ensureMusic() {
    if (this.musicGain || !this.ctx) return;
    const music = new Audio("media/bgm.mp3");
    music.loop = true;
    music.preload = "auto";
    const source = this.ctx.createMediaElementSource(music);
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;
    source.connect(gain);
    gain.connect(this.ctx.destination);
    this.musicEl = music;
    this.musicGain = gain;
  },

  syncMusic() {
    if (!this.ctx) return;
    this.ensureMusic();
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(this.enabled ? 0.08 : 0.0001, now, 0.35);
    if (this.enabled) {
      const pending = this.musicEl.play();
      if (pending) pending.catch(() => {});
    } else {
      this.musicEl.pause();
    }
  },

  ensureWater() {
    if (this.loops || !this.ctx) return;
    const make = (type, freq) => {
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.0001;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start();
      return gain;
    };
    this.loops = {
      shower: make("bandpass", 1900),
      sink: make("lowpass", 860),
      toilet: make("bandpass", 380)
    };
  },

  setWater(levels) {
    if (!this.ctx || !this.enabled || this.room !== "room1") return;
    this.ensureWater();
    const now = this.ctx.currentTime;
    const gainOf = { shower: 0.34, sink: 0.22, toilet: 0.18 };
    Object.keys(gainOf).forEach((key) => {
      const target = Math.max(0.0001, (levels[key] || 0) * gainOf[key]);
      this.loops[key].gain.setTargetAtTime(target, now, 0.18);
    });
  },

  tone(freq, dur, vol) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }
};
