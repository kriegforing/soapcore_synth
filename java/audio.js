import { SpongeEffects } from './sponges.mjs';

/* ПЕНА. / АУДИОДВИЖОК
   Web Audio API: два синтезируемых голоса, независимые параллельные
   эффекты delay/reverb, стереопанорама, мастер-компрессор и индикаторы.
   Никаких аудиосэмплов, библиотек и сетевых запросов. */
export class SoapAudio {
  constructor() {
    this.context = null;
    this.voices = {};
    this.master = null;
    this.meters = [];
    this.sources = new Set();
    this.noise = null;
    this.tempo = 96;
    this.settings = {
      master: 0.7,
      drop: { tone: 0, decay: 0.28, echo: 24, space: 30, pan: -65, muted: false },
      bubble: { tone: 0, decay: 0.44, echo: 33, space: 42, pan: 65, muted: false },
    };
  }

  async unlock() {
    if (!this.context) this.build();
    // Политика браузеров требует начать звук после жеста пользователя.
    if (this.context.state !== 'running') await this.context.resume();
    return this.context;
  }

  build(offlineContext = null) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error('В этом браузере нет поддержки Web Audio API.');
    const ctx = (this.context = offlineContext || new AudioContext());
    this.mix = ctx.createGain();
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.knee.value = 16;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.2;
    this.master = ctx.createGain();
    this.master.gain.value = this.settings.master;
    this.mix.connect(this.compressor);
    this.compressor.connect(this.master);
    this.master.connect(ctx.destination);

    const splitter = ctx.createChannelSplitter(2);
    this.master.connect(splitter);
    // Индикаторы показывают реальный сигнал левого и правого каналов.
    for (let channel = 0; channel < 2; channel++) {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      splitter.connect(analyser, channel);
      this.meters.push({ analyser, data: new Float32Array(analyser.fftSize) });
    }
    this.noise = this.makeNoise(0.18);
    this.voices.drop = this.makeVoice('drop', 0.95, 4900, 0.75);
    this.voices.bubble = this.makeVoice('bubble', 1.45, 2050, 0.5);
    this.applyVoice('drop', true);
    this.applyVoice('bubble', true);
    this.sponges = new SpongeEffects(this);
  }

  makeNoise(seconds) {
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // Самостоятельно построенный импульс для свёрточной реверберации.
  // Моно-реверб помещён ДО панорамы: каждый голос остаётся в своём канале.
  makeImpulse(seconds) {
    const ctx = this.context;
    const length = Math.ceil(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.38 + white * 0.62;
      data[i] = previous * Math.pow(1 - i / length, 2.8) * (1 - Math.exp(-i / 35));
    }
    return buffer;
  }

  makeVoice(name, reverbSeconds, cutoff, delayRatio) {
    const ctx = this.context;
    const input = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.45;
    const dry = ctx.createGain();
    dry.gain.value = name === 'drop' ? 0.83 : 0.9;
    const delay = ctx.createDelay(2);
    delay.delayTime.value = (60 / this.tempo) * delayRatio;
    const feedback = ctx.createGain();
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = name === 'drop' ? 2300 : 1250;
    const echoWet = ctx.createGain();
    const reverb = ctx.createConvolver();
    reverb.buffer = this.makeImpulse(reverbSeconds);
    const reverbWet = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const gate = ctx.createGain();

    // Ветка сухого сигнала, две независимые ветки эффектов, затем суммирование.
    input.connect(filter);
    filter.connect(dry);
    dry.connect(panner);
    filter.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay); // обратная связь < 1, стабильное затухание эха
    echoFilter.connect(echoWet);
    echoWet.connect(panner);
    filter.connect(reverb);
    reverb.connect(reverbWet);
    reverbWet.connect(panner);
    panner.connect(gate);
    gate.connect(this.mix);
    return {
      input,
      filter,
      dry,
      delay,
      feedback,
      echoFilter,
      echoWet,
      reverb,
      reverbWet,
      panner,
      gate,
      delayRatio,
    };
  }

  // Экспоненциальное сглаживание параметров — аудио-easing без щелчков.
  smooth(param, value, immediate = false, tau = 0.035) {
    const now = this.context.currentTime;
    param.cancelScheduledValues(now);
    if (immediate) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, tau);
  }

  applyVoice(name, immediate = false) {
    if (!this.context) return;
    const v = this.voices[name];
    const s = this.settings[name];
    this.smooth(v.echoWet.gain, (s.echo / 100) * 0.65, immediate);
    this.smooth(v.feedback.gain, 0.12 + (s.echo / 100) * 0.5, immediate);
    this.smooth(v.reverbWet.gain, (s.space / 100) * 0.7, immediate);
    this.smooth(v.panner.pan, s.pan / 100, immediate);
    this.smooth(v.gate.gain, s.muted ? 0 : 1, immediate);
  }

  setVoice(name, param, value) {
    this.settings[name][param] = value;
    // Тон и хвост считываются для каждого следующего звука.
    if (['echo', 'space', 'pan', 'muted'].includes(param)) this.applyVoice(name);
  }

  setMaster(value) {
    this.settings.master = Math.max(0, Math.min(1, value));
    if (this.master) this.smooth(this.master.gain, this.settings.master);
  }

  setTempo(bpm) {
    this.tempo = bpm;
    if (!this.context) return;
    for (const v of Object.values(this.voices)) {
      this.smooth(v.delay.delayTime, (60 / bpm) * v.delayRatio, false, 0.1);
    }
  }

  // Отслеживание источников нужно для отмены ещё не начавшихся звуков при Stop.
  track(source, start, end) {
    const record = { source, start, end };
    this.sources.add(record);
    source.onended = () => this.sources.delete(record);
    source.start(start);
    source.stop(end);
  }

  cancelFuture() {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const record of this.sources) {
      if (record.start > now) {
        try {
          record.source.stop(now);
        } catch (_) {
          /* источник уже завершён */
        }
      }
    }
  }

  // Короткий синус с управляемой частотой. Огибающая ADSR упрощена до A/D.
  oscillator(type, destination, start, duration, level, attack, pitchPoints) {
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, pitchPoints[0][1]), start);
    for (const [offset, hz] of pitchPoints.slice(1)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, hz), start + offset);
    }
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(destination);
    this.track(osc, start, start + duration + 0.025);
    osc.addEventListener(
      'ended',
      () => {
        osc.disconnect();
        amp.disconnect();
      },
      { once: true },
    );
    return osc;
  }

  splash(destination, start, level, frequency) {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 1.4;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(level, start + 0.0025);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.048);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(destination);
    this.track(source, start, start + 0.06);
    source.addEventListener(
      'ended',
      () => {
        source.disconnect();
        filter.disconnect();
        amp.disconnect();
      },
      { once: true },
    );
  }

  trigger(name, semitones, time, accent = false, velocity = 1) {
    if (!this.context || this.settings[name].muted) return false;
    const s = this.settings[name];
    const bus = this.voices[name].input;
    const start = Math.max(this.context.currentTime + 0.002, time);
    const f = (name === 'drop' ? 523.25 : 196) * Math.pow(2, (semitones + s.tone) / 12);
    const volume = (accent ? 1.3 : 0.84) * velocity;
    const d = s.decay;

    if (name === 'drop') {
      // Капля: нисходящее глиссандо, дополнительный обертон и короткий плеск.
      this.oscillator('sine', bus, start, d, 0.21 * volume, 0.004, [
        [0, f * 1.78],
        [Math.min(0.033, d * 0.25), f],
        [d * 0.9, f * 0.79],
      ]);
      const overtone = d * 0.48;
      this.oscillator('sine', bus, start, overtone, 0.044 * volume, 0.003, [
        [0, f * 2.8],
        [overtone * 0.85, f * 1.82],
      ]);
      this.splash(bus, start, 0.043 * volume, Math.min(5100, f * 3.8));
    } else {
      // Бульк: восходящий/нисходящий тон и более тихий второй пузырь.
      this.oscillator('sine', bus, start, d, 0.28 * volume, 0.014, [
        [0, f * 0.61],
        [d * 0.17, f * 1.58],
        [d * 0.88, f * 0.89],
      ]);
      const secondStart = start + Math.min(0.068, d * 0.32);
      const secondDecay = d * 0.67;
      this.oscillator('triangle', bus, secondStart, secondDecay, 0.085 * volume, 0.009, [
        [0, f * 0.91],
        [secondDecay * 0.22, f * 1.9],
        [secondDecay * 0.92, f * 0.8],
      ]);
    }
    return true;
  }

  getLevels() {
    if (!this.context || this.context.state !== 'running') return [0, 0];
    return this.meters.map(({ analyser, data }) => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (const sample of data) sum += sample * sample;
      const rms = Math.sqrt(sum / data.length);
      const db = 20 * Math.log10(Math.max(rms, 1e-6));
      return Math.max(0, Math.min(1, (db + 55) / 50));
    });
  }
}
