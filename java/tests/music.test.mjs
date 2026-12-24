import test from 'node:test';
import assert from 'node:assert/strict';
import { composeBar, starNotes, seconds, voices, parts } from '../score.mjs';
import { Instrument, PhraseMemory } from '../instrument.mjs';

const active = (line) => line.filter((c) => c.state > 0);
const notes = (line) => active(line).map((c) => c.note);

test('Две дорожки по 16 шагов без пустых тактов и недопустимых значений', () => {
  for (let n = 0; n < 32 * 64; n++) {
    const f = composeBar(n, 89);
    assert.equal(f.bar, n % 32);
    assert.ok(active(f.drop).length + active(f.bubble).length > 0);
    for (const v of voices) {
      assert.equal(f[v].length, 16);
      for (const c of f[v]) {
        assert.ok([0, 1, 2].includes(c.state));
        assert.ok(Number.isFinite(c.note) && c.note >= -5 && c.note <= 21);
        assert.ok(c.velocity > 0 && c.velocity < 1.2);
      }
    }
  }
});

test('Завязка, ответ октавой ниже, реприза и новая тема', () => {
  const theme = notes(composeBar(0).drop);
  assert.deepEqual(theme, [0, 4, 9, 7]);
  assert.deepEqual(
    notes(composeBar(1).bubble).map((n) => n - 5),
    theme,
  );
  for (let i = 0; i < 32 * 16; i += 32) {
    const motif = notes(composeBar(i).drop);
    assert.deepEqual(notes(composeBar(i + 28).drop), motif);
    assert.notDeepEqual(notes(composeBar(i + 32).drop), motif);
    assert.deepEqual(composeBar(i + 5), composeBar(i + 5));
  }
});

test('Плотность действительно меняется, у голосов по очереди есть соло', () => {
  const density = parts.map((p, j) => {
    const end = parts[j + 1]?.from ?? 32;
    let hits = 0;
    for (let i = p.from; i < end; i++) for (const v of voices) hits += active(composeBar(i)[v]).length;
    return hits / (end - p.from);
  });
  assert.ok(density[2] > density[1] && density[1] > density[0]);
  assert.ok(density[4] > 3 * density[3] && density[4] > density[5] * 3);
  assert.equal(active(composeBar(0).bubble).length, 0);
  assert.equal(active(composeBar(20).drop).length, 0);
});

test('Свинг сохраняет длину цикла во всём диапазоне темпа', () => {
  for (const bpm of [50, 96, 150])
    for (const swing of [0, 12, 45]) {
      let t = 0;
      for (let i = 0; i < 512; i++) t += seconds(i % 16, bpm, swing);
      assert.ok(Math.abs(t - (32 * 4 * 60) / bpm) < 1e-8);
      if (bpm === 96) assert.ok(Math.abs(t - 80) < 1e-8);
    }
});

test('Четыре последние ноты, ответ, отражение и выход из диалога', () => {
  const memory = new PhraseMemory();
  for (const n of [0, 2, 4, 16, 9]) memory.hear('drop', n);
  const reply = composeBar(1, 0, memory.take());
  assert.deepEqual(notes(reply.bubble), [7, 9, 21, 14]);
  assert.deepEqual(notes(composeBar(2, 0, memory.take()).drop), [9, 16, 4, 2]);
  assert.equal(memory.take(), null);
  memory.hear('bubble', 0);
  assert.equal(composeBar(7, 0, memory.take()).answer, 'drop');
  memory.hear('drop', 9);
  assert.deepEqual(notes(composeBar(8, 0, memory.take()).bubble), [14]);
});

test('Один жест кисти — одна отмена. Режим и все ноты возвращаются', () => {
  const p = new Instrument(),
    initial = p.snapshot().frame;
  const paint = p.edit('drop', 1);
  p.edit('drop', 2, false, paint);
  assert.equal(p.snapshot().auto, false);
  assert.equal(p.snapshot().frame.drop[2].state, 1);
  p.undo();
  assert.deepEqual(p.snapshot().frame, initial);
  assert.equal(p.snapshot().auto, true);
  p.clear();
  assert.equal(p.snapshot().auto, false);
  assert.equal(active(p.snapshot().frame.drop).length, 0);
  p.shuffle();
  for (const v of voices) assert.ok(active(p.snapshot().frame[v]).length >= 4);
  p.reset();
  assert.deepEqual(p.snapshot().frame, initial);
  assert.equal(p.snapshot().auto, true);
});

test('Секвенсор играет 100 тактов без касаний и не сбивается после фиксации такта', () => {
  const sound = { context: { currentTime: 0 }, cancelFuture() {} };
  const p = new Instrument(sound),
    events = [];
  p.schedule = (frame, i, time) => events.push({ n: frame.number, i, time });
  p.update({ playing: true });
  p.next = 0.04;
  p.step = 0;
  p.startedBar = false;
  for (let k = 0; k < 12500; k++) {
    sound.context.currentTime = k * 0.02;
    p.tick();
  }
  assert.equal(events[1599].n, 99);
  assert.ok(Math.abs(events[1599].time + seconds(15, 96, 12) - 0.04 - 250) < 1e-7);
  events.forEach((evt, i) => {
    assert.equal(evt.i, i % 16);
    assert.equal(evt.n, Math.floor(i / 16));
  });
  p.update({ frame: p.frame });
  p.switchMode();
  const frozen = p.frame;
  for (let k = 12500; k < 13000; k++) {
    sound.context.currentTime = k * 0.02;
    p.tick();
  }
  assert.equal(p.frame, frozen);
  p.switchMode();
  for (let k = 13000; k < 13200; k++) {
    sound.context.currentTime = k * 0.02;
    p.tick();
  }
  assert.ok(p.frame.number > frozen.number);
  p.stop();
});

test('Пять нот звезды следуют за темой волны и меняют направление', () => {
  for (const seed of [0, 1, 5, 23]) {
    for (let first = 0; first < 200; first += 32) {
      const expected = [...notes(composeBar(first, seed).drop), 12];
      assert.deepEqual(starNotes(first + 31, seed), expected);
      assert.deepEqual(starNotes(first, seed, true), expected.reverse());
    }
  }
});

function spongeFixture() {
  const calls = [];
  const sound = {
    context: { currentTime: 0 },
    async unlock() {
      return this.context;
    },
    trigger() {
      return true;
    },
    cancelFuture() {},
    sponges: Object.fromEntries(
      ['star', 'quietBells', 'flower', 'release'].map((key) => [
        key,
        (...args) => calls.push([key, ...args]),
      ]),
    ),
  };
  const p = new Instrument(sound);
  p.schedule = () => {};
  return { p, calls, clock: sound.context };
}

test('Губки могут запустить пьесу и оставляют в памяти только ноты слушателя', async () => {
  const { p, calls } = spongeFixture();
  try {
    await p.play('drop', 4);
    await p.sponge('star');
    assert.equal(p.state.playing, true);
    assert.deepEqual(calls[0], ['star', [0, 4, 9, 7, 12], 0.008, 0.125, false]);
    await p.sponge('star');
    assert.deepEqual(calls[1], ['star', [12, 7, 9, 4, 0], 0.008, 0.125, true]);
    await p.sponge('flower');
    assert.deepEqual(calls[2], ['flower', 0.008, 2.5]);
    assert.deepEqual(p.memory.pending, [{ voice: 'drop', note: 4 }]);
    assert.equal(p.state.heard, 1);
    assert.equal(p.state.auto, true);
    assert.equal(p.history.length, 0);
    assert.equal(p.state.soaked, true);
  } finally {
    p.stop();
  }
  assert.equal(p.state.soaked, false);
  assert.equal(p.state.sparkle, null);
  assert.deepEqual(calls.slice(-2), [
    ['quietBells', 0],
    ['release', 0],
  ]);
});

test('Цветок действует ровно такт при выбранном темпе, второе касание и выход снимают эффект', async () => {
  const { p, calls, clock } = spongeFixture();
  try {
    p.update({ settings: { ...p.state.settings, mix: { ...p.state.settings.mix, bpm: 120 } } });
    const settings = p.state.settings;
    await p.sponge('flower');
    assert.deepEqual(calls[0], ['flower', 0.008, 2]);
    clock.currentTime = 1.99;
    p.tick();
    assert.equal(p.state.soaked, true);
    clock.currentTime = 2.01;
    p.tick();
    assert.equal(p.state.soaked, false);
    await p.sponge('flower');
    clock.currentTime = 2.33;
    await p.sponge('flower');
    assert.deepEqual(calls.at(-1), ['release', 2.33]);
    assert.equal(p.state.soaked, false);
    await p.sponge('flower');
    p.clearSpongeEffects();
    assert.equal(p.state.soaked, false);
    assert.equal(p.state.settings, settings);
    assert.equal(p.state.playing, true);
  } finally {
    p.stop();
  }
});

test('При полной тишине и при выходе из плаката в момент запуска нет отложенного звона', async () => {
  const { p, calls } = spongeFixture();
  try {
    p.update({ settings: { ...p.state.settings, mix: { ...p.state.settings.mix, master: 0 } } });
    await p.sponge('star');
    assert.equal(calls.length, 0);
    assert.equal(p.state.playing, false);
    p.update({ settings: { ...p.state.settings, mix: { ...p.state.settings.mix, master: 70 } } });
    const starting = p.sponge('star');
    p.clearSpongeEffects();
    await starting;
    assert.equal(
      calls.some(([type]) => type === 'star'),
      false,
    );
  } finally {
    p.stop();
  }
});

test('На ходу обе партии меняют шаг между паузой, нотой и акцентом без сдвига такта', () => {
  const events = [];
  const sound = {
    context: { currentTime: 0 },
    trigger(voice, note, time, accent) {
      events.push({ voice, time, accent });
      return true;
    },
    cancelFuture() {},
  };
  const p = new Instrument(sound);
  p.update({ playing: true });
  p.step = 0;
  p.next = 0.04;
  // Идём по часам секвенсора с шагом в 20 мс. Меняем тринадцатую
  // шестнадцатую обоих голосов, пока звучит первая половина такта.
  try {
    for (let k = 0; k < 375; k++) {
      sound.context.currentTime = k * 0.02;
      if (k % 125 === 25) {
        for (const voice of voices) p.edit(voice, 12);
      }
      p.tick();
      assert.equal(p.snapshot().playing, true);
    }
    for (let bar = 0; bar < 3; bar++) {
      const first = 0.04 + bar * 2.5;
      const at = (time) => events.filter((event) => Math.abs(event.time - time) < 1e-6);
      assert.equal(at(first).length, 1);
      const played = at(first + 1.875);
      assert.deepEqual(played.map((e) => e.voice), bar === 2 ? [] : voices);
      for (const event of played) assert.equal(event.accent, bar === 1);
    }
  } finally {
    p.stop();
  }
});
