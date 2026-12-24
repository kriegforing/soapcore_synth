/**
 * «Пена» · партитура одной волны.
 * Время измеряется в тактах, обе партии делят один счётчик шестнадцатых.
 * Высоты записаны в ступенях пентатоники. Длина формы постоянна,
 * мелодия и внутренний рисунок меняются при каждом новом подъёме воды.
 */
export const voices = ['drop', 'bubble'];
export const scale = [0, 2, 4, 7, 9, 12, 14, 16];
export const length = 32;
export const parts = [
  { from: 0, name: 'Капля' },
  { from: 4, name: 'Ответ' },
  { from: 12, name: 'Течение' },
  { from: 20, name: 'Отлив' },
  { from: 24, name: 'Пена' },
  { from: 28, name: 'Возвращение' },
];

// Одна строка — один такт. Слева капли, справа нижняя партия.
// a b c d — четыре звука темы, заглавная буква — акцент.
// Цифры — ступени лада, g и l — нижние соль и ля, точка — пауза.
// Последняя колонка задаёт динамику формы. Пустоты оставляют место эху.
const score = [
  // 01–04 · Капля
  ['A..b ..c. ..d. ....', '.... .... .... ....', 0.82],
  ['.... .... .b.. d...', 'a..b ..c. ..d. ....', 0.73],
  ['A... ...b .c.. d..b', '.... g... .... ..1.', 0.84],
  ['1... .... 0... ....', '..2. .1.. .... 0...', 0.68],

  // 05–12 · Ответ
  ['A..b ..c. ..d. ...b', '0... .... 3... .2..', 0.87],
  ['..b. .1.. .... c..d', 'l..a ..b. ..c. d...', 0.85],
  ['C..d .b.. ..1. 0...', '...0 ..3. 4... ..3.', 0.93],
  ['.... .1.2 ..3. ..1.', 'g..1 .... 3..1 ....', 0.78],
  ['a.b. ...c .D.. ..b.', '0... 3.2. .... a..b', 0.92],
  ['...2 .1.. c... .d..', '..l. .... a.b. ...c', 0.84],
  ['3..4 ..5. ..4. 3..2', '0... 2... g... ..a.', 0.97],
  ['1... .... .... .b.1', '..3. .2.. 1... ....', 0.73],

  // 13–20 · Течение
  ['A.b. .c.d ..5. .4.3', '0..3 ..2. 0..3 ..2.', 0.88],
  ['.2.1 ..0. .b.. d..c', 'l... a.b. .c.d ..3.', 0.91],
  ['3..2 .3.4 ..5. 3..1', 'g.1. ...3 1..0 ..g.', 0.92],
  ['.b.c .D.. 5.4. ...2', '0... 3..2 ..1. g...', 0.97],
  ['5.4. .3.2 ..a. b.cd', '..l. 0..2 4... ..3.', 0.95],
  ['..b. d.c. .5.. 7.6.', '0.2. .3.. a.b. .c.d', 1.0],
  ['5..3 .4.3 ..2. .1.2', 'g.1. ...3 1..3 ..g.', 0.94],
  ['3... ..1. .... ....', '..3. 2... ..1. 0...', 0.72],

  // 21–24 · Отлив
  ['.... .... .... ....', 'D... .c.. b... ..a.', 0.76],
  ['.... .... ..2. ....', 'l... .... .... ....', 0.6],
  ['.d.. .... .... ....', '.... .... g... ....', 0.56],
  ['.... ..2. 3..4 .5..', 'g.1. .... ..3. ..1.', 0.8],

  // 25–28 · Пена
  ['A.bc .d.3 ..5. 4.3.', '0..3 .2.. A.bc .d..', 1.0],
  ['.2.3 4.5. .7.6 5..4', 'l.0. ..2. 4..3 .2..', 1.04],
  ['5..3 .a.b c.d. .5.3', '0.2. .3.. ..2. 3.1.', 1.08],
  ['.4.3 ..2. 1... .3..', 'g.1. 3..1 ..g. ....', 0.89],

  // 29–32 · Возвращение
  ['A..b ..c. ..d. ....', '0... .... .... g...', 0.85],
  ['.... .b.. .... ..1.', 'a..b ..c. ..d. ....', 0.71],
  ['2... ..1. .... ....', '.... .... .g.. ....', 0.62],
  ['0... .... .... ....', '0... .... .... ....', 0.52],
];

// Воспроизводимая случайность. Один и тот же номер исполнения даёт
// один и тот же результат независимо от частоты перерисовки браузера.
function dice(seed) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const themes = [
  [0, 2, 4, 3],
  [0, 2, 5, 3],
  [0, 1, 4, 3],
  [0, 3, 4, 2],
  [0, 1, 3, 2],
  [0, 3, 5, 4],
];
function themeAt(cycle, seed) {
  const offset = (seed >>> 0) % themes.length;
  // Две соседние волны всегда различаются, через несколько волн
  // тема возвращается в ином окружении.
  const index = (offset + cycle + Math.floor(cycle / 3) * 2) % themes.length;
  return themes[index];
}
const degree = (d) => 12 * Math.floor(d / 5) + scale[((d % 5) + 5) % 5];
const offset = (voice) => (voice === 'drop' ? 0 : 5); // C5 и C4 у исходных C5 и G3
const partAt = (bar) => parts.filter((section) => section.from <= bar).length - 1;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// Пять лучей звезды. Четыре ноты темы и её тоника октавой выше.
export function starNotes(number, seed = 0, reverse = false) {
  const motif = themeAt(Math.floor(number / length), seed).map(degree);
  motif.push(motif[0] + 12);
  return reverse ? motif.reverse() : motif;
}

export function composeBar(number, seed = 0, answer = null) {
  const cycle = Math.floor(number / length),
    bar = number % length;
  const [high, low, energy] = score[bar];
  const phase = partAt(bar),
    theme = themeAt(cycle, seed);
  const random = dice((seed ^ Math.imul(number + 1, 0x9e3779b1)) >>> 0);
  const frame = { number, bar, phase, energy, answer: false };
  for (const voice of voices) {
    const text = (voice === 'drop' ? high : low).replace(/ /g, '');
    const symbols = Array.from(text);
    const inner = bar >= 4 && bar <= 27 && phase !== 3;
    // Внутренние фразы иногда отражаются или идут с конца.
    let notes = theme;
    if (inner && (bar % 4 === 1 || bar % 4 === 2)) {
      const pick = random();
      if (pick < 0.33) notes = [...theme].reverse();
      else if (pick < 0.66) notes = theme.map((n) => 5 - n);
    }
    const row = symbols.map((symbol, i) => {
      const ch = symbol.toLowerCase(),
        k = 'abcd'.indexOf(ch);
      const d =
        ch === 'g' ? -2 : ch === 'l' ? -1 : k >= 0 ? notes[k] : ch === '.' ? theme[i % 4] : Number(ch);
      const accent = symbol !== ch;
      const strength = energy * (0.93 + 0.09 * random()) * (i % 4 === 0 ? 1 : 0.9);
      return {
        state: ch === '.' ? 0 : accent ? 2 : 1,
        note: degree(d) + offset(voice),
        velocity: strength,
      };
    });
    if (inner) {
      // Часть проходящих нот меняет направление. Опорные доли и тема остаются.
      const candidates = [];
      for (let i = 1; i < 16; i++) {
        if (i % 4 && /[0-7]/.test(symbols[i])) candidates.push(i);
      }
      if (candidates.length) {
        const i = candidates[Math.floor(random() * candidates.length)];
        const delta = random() < 0.5 ? -1 : 1;
        row[i].note =
          degree(clamp(Number(symbols[i]) + delta, 0, voice === 'drop' ? 7 : 4)) + offset(voice);
        // Затакт перед слабой долей или перенос ноты. Не заполняем все паузы.
        if (i > 1 && !row[i - 1].state && !row[i - 2].state && random() < 0.48) {
          row[i - 1] = { ...row[i], velocity: row[i].velocity * 0.7 };
          if (phase === 1 || random() < 0.5) row[i].state = 0;
          else row[i - 1].note = degree(Number(symbols[i])) + offset(voice);
        }
      }
    }
    frame[voice] = row;
  }
  if (answer) singBack(frame, answer);
  return frame;
}

// Память слушателя. В первом такте отвечает другой голос через октаву.
// Во втором исходный голос произносит тему с конца и тише.
function singBack(frame, { phrase, reverse }) {
  if (!phrase.length) return;
  const voice = reverse
    ? phrase[phrase.length - 1].voice
    : phrase[phrase.length - 1].voice === 'drop'
      ? 'bubble'
      : 'drop';
  const line = frame[voice];
  line.forEach((c) => (c.state = 0));
  const slots = reverse ? [2, 6, 9, 13] : [0, 3, 6, 10];
  const phraseToPlay = reverse ? [...phrase].reverse() : phrase;
  phraseToPlay.forEach((key, i) => {
    const note = key.note - offset(key.voice) + offset(voice);
    line[slots[i]] = {
      state: !i && !reverse ? 2 : 1,
      note,
      velocity: reverse ? 0.66 : 0.99,
      reply: true,
    };
  });
  frame.answer = voice;
}

export function seconds(step, bpm, swing) {
  return (15 / bpm) * (1 + ((step % 2 ? -1 : 1) * swing) / 100);
}

// В ручном режиме звезда меняет оба рисунка, сохраняя лад.
export function shuffleManual(frame) {
  const next = { ...frame, answer: false };
  for (const voice of voices) {
    const slots = Array.from({ length: 16 }, (_, i) => i);
    const count = 4 + Math.floor(Math.random() * 5);
    const chosen = new Set();
    while (chosen.size < count)
      chosen.add(slots.splice(Math.floor(Math.random() * slots.length), 1)[0]);
    next[voice] = frame[voice].map((_, i) => ({
      state: chosen.has(i) ? (Math.random() < 0.23 ? 2 : 1) : 0,
      note: scale[Math.floor(Math.random() * (voice === 'drop' ? 8 : 5))],
      velocity: 0.92,
    }));
  }
  return next;
}
