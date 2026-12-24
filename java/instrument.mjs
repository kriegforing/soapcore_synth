import { SoapAudio } from './audio.js';
import { composeBar, starNotes, shuffleManual, seconds, voices } from './score.mjs';

export const defaults = {
  mix: { bpm: 96, swing: 12, master: 70 },
  drop: { tone: 0, decay: 0.28, echo: 24, space: 30, pan: -65, muted: false },
  bubble: { tone: 0, decay: 0.44, echo: 33, space: 42, pan: 65, muted: false },
};

// В памяти одновременно хранятся входящая фраза и её незаконченный ответ.
// Новая реплика слушателя может перебить обратное эхо предыдущей.
export class PhraseMemory {
  constructor() {
    this.clear();
  }
  clear() {
    this.pending = [];
    this.echo = null;
  }
  hear(voice, note) {
    this.pending = [...this.pending, { voice, note }].slice(-4);
  }
  take() {
    if (this.pending.length) {
      const phrase = this.pending;
      this.pending = [];
      this.echo = { phrase, reverse: true };
      return { phrase, reverse: false };
    }
    const answer = this.echo;
    this.echo = null;
    return answer;
  }
}

// Часы работают отдельно от React. Подписчики получают неизменяемые
// снимки только в моменты, когда сцену действительно нужно обновить.
export class Instrument {
  constructor(audio = new SoapAudio()) {
    this.audio = audio;
    this.memory = new PhraseMemory();
    this.listeners = new Set();
    this.timers = new Set();
    this.history = [];
    this.seed = 0;
    this.frame = composeBar(0);
    this.state = {
      playing: false,
      auto: true,
      frame: this.frame,
      step: -1,
      settings: defaults,
      canUndo: false,
      error: '',
      heard: 0,
      pulse: null,
      sparkle: null,
      soaked: false,
    };
    this.volume = 70;
    this.startId = 0;
    this.revision = 0;
    this.pulseId = 0;
    this.spongeView = 0;
    this.chimes = 0;
  }
  snapshot = () => this.state;
  subscribe = (callback) => {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  };
  update(patch) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((callback) => callback());
  }
  async start() {
    if (this.state.playing || this.starting) return;
    const token = ++this.startId;
    this.starting = true;
    try {
      const ctx = await this.audio.unlock();
      if (token !== this.startId) return;
      this.step = 0;
      this.next = ctx.currentTime + 0.04;
      this.startedBar = false;
      this.update({ playing: true, error: '' });
      this.tick();
      this.interval = setInterval(this.tick, 24);
    } catch (error) {
      this.stop();
      this.fail(error);
    } finally {
      if (token === this.startId) this.starting = false;
    }
  }
  fail(error) {
    this.update({ error: 'Не удалось включить звук. ' + error.message });
  }
  stop() {
    ++this.startId;
    this.starting = false;
    clearInterval(this.interval);
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.audio.cancelFuture();
    this.clearSpongeEffects();
    this.memory.clear();
    if (this.state.auto) this.frame = composeBar(0, this.seed);
    this.update({ playing: false, frame: this.frame, step: -1, heard: 0, pulse: null });
  }
  toggle = () => (this.state.playing || this.starting ? this.stop() : this.start());
  tick = () => {
    if (!this.state.playing) return;
    const now = this.audio.context.currentTime;
    if (this.state.soaked && now >= this.flowerEnd) this.update({ soaked: false });
    if (this.state.sparkle && now >= this.sparkleEnd) this.update({ sparkle: null });
    // После сна вкладки не воспроизводим разом все пропущенные события.
    if (this.next < now - 0.1) this.next = now + 0.018;
    const { bpm, swing } = this.state.settings.mix;
    while (this.next < now + 0.1) {
      if (this.step === 0) {
        if (this.startedBar && this.state.auto)
          this.frame = composeBar(this.frame.number + 1, this.seed, this.memory.take());
        this.startedBar = true;
      }
      this.schedule(this.frame, this.step, this.next);
      this.next += seconds(this.step, bpm, swing);
      this.step = (this.step + 1) % 16;
    }
  };
  schedule(frame, i, time) {
    const hits = [];
    for (const voice of voices) {
      const c = frame[voice][i];
      if (c.state && this.audio.trigger(voice, c.note, time, c.state === 2, c.velocity))
        hits.push({ voice, accent: c.state === 2, reply: c.reply });
    }
    const revision = this.revision;
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        if (!this.state.playing) return;
        // Ручное изменение, сделанное в промежутке между планированием
        // и нотой, приоритетнее подготовленного ранее кадра.
        const current = revision === this.revision ? frame : this.state.frame;
        this.update({
          frame: current,
          step: i,
          heard: this.memory.pending.length,
          pulse: hits.length ? { id: ++this.pulseId, hits } : null,
        });
      },
      Math.max(0, 1000 * (time - this.audio.context.currentTime)),
    );
    this.timers.add(timer);
  }
  async play(
    voice,
    note,
    accent = false,
    velocity = 1,
    { remember = true, target = voice, delay = 0 } = {},
  ) {
    if (this.state.settings[voice].muted) return;
    try {
      const ctx = await this.audio.unlock();
      if (!this.audio.trigger(voice, note, ctx.currentTime + 0.008 + delay, accent, velocity)) return;
      if (remember && this.state.auto) this.memory.hear(voice, note);
      this.update({
        error: '',
        heard: this.memory.pending.length,
        pulse: { id: ++this.pulseId, hits: [{ voice: target, accent }] },
      });
    } catch (error) {
      this.fail(error);
    }
  }
  // Обе губки доступны с первого касания. Если за время запуска звука
  // слушатель ушёл в редактор или остановил пьесу, жест уже не нужен.
  async sponge(kind) {
    const view = this.spongeView;
    const { mix, drop, bubble } = this.state.settings;
    if (!mix.master || (drop.muted && bubble.muted)) return;
    if (!this.state.playing) await this.start();
    if (view !== this.spongeView || !this.state.playing) return;
    const now = this.audio.context.currentTime;
    const time = now + 0.008;
    const effects = this.audio.sponges;
    try {
      if (kind === 'star') {
        const reverse = this.chimes % 2 === 1;
        const notes = starNotes(this.state.frame.number, this.seed, reverse);
        const gap = 60 / mix.bpm / notes.length;
        effects.star(notes, time, gap, reverse);
        this.sparkleEnd = time + gap * (notes.length - 1) + 0.64;
        this.update({ sparkle: { id: ++this.chimes, reverse, gap } });
      } else if (kind === 'flower') {
        if (this.state.soaked && now < this.flowerEnd) {
          effects.release(now);
          this.update({ soaked: false });
        } else {
          const duration = 240 / mix.bpm;
          effects.flower(time, duration);
          this.flowerEnd = time + duration;
          this.update({ soaked: true });
        }
      }
    } catch (error) {
      this.fail(error);
    }
  }
  clearSpongeEffects() {
    this.spongeView++;
    this.chimes = 0;
    if (this.audio.sponges) {
      const now = this.audio.context.currentTime;
      this.audio.sponges.quietBells(now);
      if (this.state.soaked) this.audio.sponges.release(now);
    }
    if (this.state.soaked || this.state.sparkle) this.update({ soaked: false, sparkle: null });
  }
  remember() {
    const { frame, auto } = this.state;
    this.history.push({ frame, auto, seed: this.seed });
    if (this.history.length > 60) this.history.shift();
  }
  replace(frame, auto, seed = this.seed) {
    ++this.revision;
    this.frame = frame;
    this.seed = seed;
    this.memory.clear();
    this.update({ frame, auto, heard: 0, canUndo: !!this.history.length });
  }
  undo = () => {
    const last = this.history.pop();
    if (last) this.replace(last.frame, last.auto, last.seed);
  };
  reset = () => {
    this.clearSpongeEffects();
    this.remember();
    this.replace(composeBar(0), true, 0);
    if (this.state.playing) {
      this.audio.cancelFuture();
      this.timers.forEach(clearTimeout);
      this.timers.clear();
      this.step = 0;
      this.next = this.audio.context.currentTime + 0.032;
      this.startedBar = false;
      this.tick();
    }
  };
  switchMode = () => {
    this.remember();
    // Самоигра продолжается со следующего такта. В остановленной
    // композиции включение ∞ возвращает первую фразу.
    const { frame, auto, playing } = this.state;
    this.replace(!playing && !auto ? composeBar(0, this.seed) : frame, !auto);
  };
  shuffle = () => {
    this.remember();
    const { auto, frame } = this.state;
    if (auto) {
      const seed =
        (this.seed + 1 + Math.floor(Math.random() * 5) + 6 * Math.floor(Math.random() * 10000)) >>> 0;
      this.replace(composeBar(frame.number, seed), true, seed);
    } else this.replace(shuffleManual(frame), false);
  };
  clear = () => {
    this.remember();
    const frame = { ...this.state.frame, answer: false };
    voices.forEach((v) => (frame[v] = frame[v].map((c) => ({ ...c, state: 0, reply: false }))));
    this.replace(frame, false);
  };
  edit(voice, i, shift = false, paint = null) {
    if (paint === null) this.remember();
    const f = this.state.frame,
      line = f[voice].slice(),
      old = line[i].state;
    const state = paint !== null ? paint : shift ? (old === 2 ? 0 : 2) : (old + 1) % 3;
    line[i] = { ...line[i], state, reply: false, velocity: 0.94 };
    this.replace({ ...f, [voice]: line, answer: false }, false);
    return state;
  }
  setParam = (mode, key, value) => {
    const settings = this.state.settings;
    if (mode === 'mix') {
      if (key === 'master') {
        if (value > 0) this.volume = value;
        this.audio.setMaster(value / 100);
      }
      if (key === 'bpm') this.audio.setTempo(value);
    } else this.audio.setVoice(mode, key, value);
    this.update({ settings: { ...settings, [mode]: { ...settings[mode], [key]: value } } });
  };
  toggleMute = () => this.setParam('mix', 'master', this.state.settings.mix.master ? 0 : this.volume);
  restore = (mode) => Object.entries(defaults[mode]).forEach(([k, v]) => this.setParam(mode, k, v));
  listen = (mode) =>
    mode === 'mix' ? this.toggle() : this.play(mode, 0, true, 1, { remember: false });
}
