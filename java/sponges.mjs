// Губки работают поверх партитуры. У них нет шагов в секвенсоре,
// они не занимают место в памяти слушателя и не меняют настройки голосов.
function glide(param, target, time, tau = 0.035) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(time);
  else param.cancelScheduledValues(time);
  param.setTargetAtTime(target, time, tau);
}

export class SpongeEffects {
  constructor(audio) {
    this.audio = audio;
    const ctx = audio.context;
    this.layers = [];
    // Цветок открывает две параллельные ветки до индивидуальных панорам
    // и выключателей голосов. Пользовательские уровни эффектов сохраняются.
    for (const voice of Object.values(audio.voices)) {
      const underwater = ctx.createBiquadFilter();
      underwater.type = 'lowpass';
      underwater.frequency.value = 480;
      underwater.Q.value = -2;
      const soft = ctx.createGain(),
        air = ctx.createGain();
      soft.gain.value = air.gain.value = 0;
      voice.filter.connect(underwater);
      underwater.connect(soft);
      soft.connect(voice.panner);
      voice.echoFilter.connect(air);
      voice.reverb.connect(air);
      air.connect(voice.panner);
      const dry = voice.dry.gain;
      this.layers.push([dry, dry.value, dry.value * 0.055], [soft.gain, 0, 0.16], [air.gain, 0, 0.2]);
    }
    // Отдельное пространство для стеклянного звона.
    this.bells = ctx.createGain();
    const direct = ctx.createGain(),
      sheen = ctx.createGain(),
      room = ctx.createConvolver();
    room.buffer = audio.makeImpulse(1.65);
    sheen.gain.value = 0.26;
    this.bells.connect(direct);
    direct.connect(audio.mix);
    this.bells.connect(room);
    room.connect(sheen);
    sheen.connect(audio.mix);
    this.layers.push([direct.gain, 1, 0.12], [sheen.gain, 0.26, 0.42]);
    this.foam = audio.makeNoise(0.52);
  }

  // У стекла нет характерного скольжения высоты капли. Три частичных
  // тона с разным временем затухания образуют один звонкий удар.
  star(notes, time, gap, reverse = false) {
    const ctx = this.audio.context;
    this.quietBells(time);
    const group = ctx.createGain();
    this.group = group;
    group.connect(this.bells);
    const pans = [];
    notes.forEach((note, i) => {
      const pan = ctx.createStereoPanner();
      pan.pan.value = (i - 2) * (reverse ? -0.36 : 0.36);
      pans.push(pan);
      pan.connect(group);
      const f = 523.25 * 2 ** (note / 12);
      const t = time + gap * i;
      const weight = [1, 0.82, 0.91, 0.78, 1.04][i];
      const ring = (ratio, tail, gain) =>
        this.audio.oscillator('sine', pan, t, tail, weight * gain, 0.006, [[0, f * ratio]]);
      ring(2.012, 0.65, 0.029);
      ring(3.83, 0.27, 0.012);
      const fundamental = ring(1, 1.47, 0.113);
      if (i === notes.length - 1)
        fundamental.addEventListener(
          'ended',
          () => {
            for (const node of pans) node.disconnect();
            group.disconnect();
            if (this.group === group) this.group = null;
          },
          { once: true },
        );
    });
  }

  quietBells(time) {
    if (this.group) glide(this.group.gain, 0, time, 0.015);
    this.group = null;
  }

  // Один такт от момента касания. Возврат планируется на звуковых часах,
  // поэтому произойдёт и в том случае, если перерисовка вкладки замедлится.
  flower(time, duration) {
    const fade = Math.min(0.5, duration / 4);
    for (const [param, normal, submerged] of this.layers) {
      glide(param, submerged, time);
      param.setTargetAtTime(normal, time + duration - fade, fade / 6);
      param.setValueAtTime(normal, time + duration);
    }
    // Мягкий шорох пены обозначает касание даже в паузе между нотами.
    const ctx = this.audio.context;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      level = ctx.createGain();
    source.buffer = this.foam;
    filter.type = 'bandpass';
    filter.Q.value = 0.85;
    filter.frequency.setValueAtTime(1900, time);
    filter.frequency.exponentialRampToValueAtTime(290, time + 0.46);
    level.gain.setValueAtTime(0, time);
    level.gain.linearRampToValueAtTime(0.088, time + 0.055);
    level.gain.exponentialRampToValueAtTime(0.0001, time + 0.49);
    source.connect(filter);
    filter.connect(level);
    level.connect(this.audio.mix);
    this.rustle = level;
    this.audio.track(source, time, time + 0.51);
    source.addEventListener(
      'ended',
      () => {
        source.disconnect();
        filter.disconnect();
        level.disconnect();
        if (this.rustle === level) this.rustle = null;
      },
      { once: true },
    );
  }

  release(time) {
    for (const [param, normal] of this.layers) {
      glide(param, normal, time);
      param.setValueAtTime(normal, time + 0.24);
    }
    if (this.rustle) glide(this.rustle.gain, 0, time, 0.015);
  }
}
