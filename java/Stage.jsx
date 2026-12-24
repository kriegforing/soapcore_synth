import React, { useEffect, useRef } from 'react';
import { Icon, spray } from './Graphics.jsx';
import { voices, parts, scale } from './score.mjs';

const voiceLabels = { drop: 'Капля', bubble: 'Пузырь' };

// Касание фиксирует один такт. Весь проведённый по нему штрих
// сохраняется в истории как одна правка.
function useBrush(instrument) {
  const stroke = useRef(null);
  function start(e) {
    if (e.button !== 0 || stroke.current) return;
    e.preventDefault();
    const b = e.currentTarget,
      { voice, step } = b.dataset;
    b.setPointerCapture(e.pointerId);
    stroke.current = {
      voice,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      stride: Math.max(5, b.getBoundingClientRect().width / 3),
      state: instrument.edit(voice, Number(step), e.shiftKey),
      visited: new Set([b]),
    };
  }
  function move(e) {
    const s = stroke.current;
    if (!s || s.pointer !== e.pointerId) return;
    const dx = e.clientX - s.x,
      dy = e.clientY - s.y;
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / s.stride));
    for (let j = 1; j <= count; j++) {
      const hit = document
        .elementFromPoint(s.x + (dx * j) / count, s.y + (dy * j) / count)
        ?.closest('.step');
      if (!hit || s.visited.has(hit) || hit.dataset.voice !== s.voice) continue;
      s.visited.add(hit);
      instrument.edit(s.voice, Number(hit.dataset.step), false, s.state);
    }
    s.x = e.clientX;
    s.y = e.clientY;
  }
  function end(e) {
    if (stroke.current?.pointer !== e.pointerId) return;
    if (e.type === 'pointerup') move(e);
    stroke.current = null;
  }
  return {
    onPointerDown: start,
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  };
}

function Bead({ voice, i, cell, lit, muted, brush, instrument }) {
  const radius = voice === 'drop' ? 44.3 : 32.8,
    a = (i * Math.PI) / 8;
  const label = voiceLabels[voice] + ' · ' + (i + 1) + ' · ' + ['пауза', 'звук', 'акцент'][cell.state];
  const keyboard = (e) => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const other = voice === 'drop' ? 'bubble' : 'drop';
    const v = ['ArrowLeft', 'ArrowRight'].includes(e.key) ? voice : other;
    const j = v === voice ? (i + (e.key === 'ArrowRight' ? 1 : 15)) % 16 : i;
    document.querySelector('.step.' + v + '[data-step="' + j + '"]').focus();
  };
  return (
    <button
      type="button"
      className={[
        'step',
        voice,
        lit ? 'is-current' : '',
        muted ? 'muted' : '',
        cell.reply ? 'answer' : '',
      ].join(' ')}
      data-voice={voice}
      data-step={i}
      data-state={cell.state}
      data-note={cell.note}
      data-tip={label}
      aria-label={label}
      aria-pressed={cell.state === 2 ? 'mixed' : cell.state === 1}
      style={{ left: 50 + radius * Math.sin(a) + '%', top: 50 - radius * Math.cos(a) + '%' }}
      {...brush}
      onKeyDown={keyboard}
      onClick={(e) => {
        if (e.detail === 0) instrument.edit(voice, i, e.shiftKey);
      }}
    >
      <span className="bead">
        <i className="beat-star" />
      </span>
    </button>
  );
}

// Разрывы дуги соответствуют шести разделам пьесы.
// Светлая жемчужина обходит большой пузырь за все 32 такта.
function Cycle({ frame, step, heard }) {
  const progress = (frame.bar + Math.max(0, step) / 16) / 32;
  return (
    <svg className="cycle" aria-hidden="true" viewBox="0 0 100 100">
      <g transform="rotate(-90 50 50)">
        {parts.map(({ from }, i) => {
          const to = parts[i + 1]?.from ?? 32,
            size = 2 * Math.PI * 48;
          return (
            <circle
              key={from}
              cx={50}
              cy={50}
              r={48}
              fill="none"
              strokeWidth={i === frame.phase ? 1.05 : 0.61}
              stroke={i === frame.phase ? (frame.answer ? '#e393cc' : '#52acc8') : '#ffffffc9'}
              transform={'rotate(' + ((from * 360) / 32 + 1.6) + ' 50 50)'}
              strokeDasharray={((to - from) / 32) * size - 2.7 + ' ' + size}
              strokeLinecap="round"
            />
          );
        })}
        <circle
          cx="98"
          cy="50"
          r="1.85"
          fill="white"
          stroke="#3b849c"
          strokeWidth=".55"
          transform={'rotate(' + progress * 360 + ' 50 50)'}
        />
      </g>
      {!!heard &&
        [0, 1, 2, 3].map((i) => (
          <circle
            key={i}
            r="1.9"
            cx={39.5 + 7 * i}
            cy="73"
            fill={i < heard ? '#5086af' : '#ffffff77'}
            stroke="#fff"
            strokeWidth=".55"
          />
        ))}
    </svg>
  );
}

export function Sequencer({ instrument, state, style }) {
  const { auto, playing, frame, step, settings, heard } = state;
  const brush = useBrush(instrument);
  const text = playing
    ? 'Остановить · Пробел'
    : auto
      ? 'Слушать «Пену» · Пробел'
      : 'Запустить ритм · Пробел';
  const tip = auto && playing ? parts[frame.phase].name + ' · ' + (frame.bar + 1) + '/32 · Стоп' : text;
  return (
    <section
      id="orbit"
      style={style}
      data-bar={frame.bar}
      data-cycle={Math.floor(frame.number / 32)}
      data-answer={frame.answer || ''}
      data-heard={heard}
      aria-label="Два круга ритма, начало сверху"
    >
      <div className="trace outer" aria-hidden="true" />
      <div className="trace inner" aria-hidden="true" />
      <div
        id="pointer"
        aria-hidden="true"
        style={{ transform: 'rotate(' + Math.max(0, step) * 22.5 + 'deg)' }}
      />
      <button
        id="play-button"
        aria-label={text}
        data-tip={tip}
        aria-pressed={playing}
        onClick={instrument.toggle}
      >
        <span className="play-halo" aria-hidden="true" />
        <span className="sprite glass-film" aria-hidden="true" />
        {auto && (playing || heard > 0) && <Cycle frame={frame} step={step} heard={heard} />}
        <span id="play-symbol" aria-hidden="true">
          <Icon name={playing ? 'stop' : 'play'} />
        </span>
      </button>
      <div id="sequence-grid">
        {voices.map((v) => (
          <div key={v} role="group" aria-label={voiceLabels[v]}>
            {frame[v].map((cell, i) => (
              <Bead
                key={i}
                voice={v}
                i={i}
                cell={cell}
                brush={brush}
                instrument={instrument}
                lit={i === step}
                muted={settings[v].muted}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function Toy({
  id,
  shape,
  sprite,
  icon,
  style,
  tip,
  disabled,
  children,
  plain = false,
  ...rest
}) {
  return (
    <button
      id={id}
      style={style}
      className={'toy ' + shape}
      aria-label={tip}
      data-tip={plain ? undefined : tip}
      disabled={disabled}
      {...rest}
    >
      <span className="body" aria-hidden="true">
        <span className={'sprite ' + sprite} />
      </span>
      {!plain && (
        <span className="pin" aria-hidden="true">
          <Icon name={icon} />
        </span>
      )}
      {children}
    </button>
  );
}

export function Pad({ voice, instrument, ...props }) {
  const fingers = useRef(new Map()).current;
  function sound(e) {
    if (!fingers.has(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(0.999, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const i = Math.floor(x * 8),
      last = fingers.get(e.pointerId);
    if (last === i) return;
    fingers.set(e.pointerId, i);
    const count = last < 0 ? 1 : Math.abs(i - last),
      direction = Math.sign(i - last);
    for (let j = 0; j < count; j++) {
      const key = i - (count - j - 1) * direction;
      instrument.play(voice, scale[key], e.shiftKey, 1.05 - 0.57 * y, { delay: j * 0.014 });
    }
  }
  function start(e) {
    if (e.button !== 0 || e.currentTarget.disabled) return;
    e.preventDefault();
    if (props.plain) instrument.start();
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, -1);
    sound(e);
  }
  function end(e) {
    if (e.type === 'pointerup') sound(e);
    fingers.delete(e.pointerId);
  }
  return (
    <Toy
      {...props}
      icon="music"
      data-audition={voice}
      id={voice + '-pad'}
      onPointerDown={start}
      onPointerMove={sound}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onClick={(e) => {
        if (!e.detail) {
          if (props.plain) instrument.start();
          instrument.play(voice, 0, e.shiftKey);
        }
      }}
    />
  );
}

export function Toys({ instrument, sizes, state }) {
  const { auto, settings, pulse } = state;
  const timers = useRef({});
  useEffect(() => {
    for (const hit of pulse?.hits || []) {
      const id = hit.voice === 'duck' ? 'duck-button' : hit.voice + '-pad';
      const el = document.getElementById(id);
      if (!el) continue;
      el.classList.add('hit');
      clearTimeout(timers.current[id]);
      timers.current[id] = setTimeout(() => el.classList.remove('hit'), 146);
      spray(el, hit.accent ? 4 : 2);
    }
  }, [pulse]);
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  return (
    <div id="toys">
      <Toy
        id="duck-button"
        style={sizes['duck-button']}
        shape="duck"
        sprite="rubber"
        icon="wave"
        tip="Уточка · сыграть плюх"
        disabled={settings.bubble.muted}
        onClick={() => instrument.play('bubble', 7, true, 1, { target: 'duck', remember: false })}
      />
      <Pad
        voice="drop"
        instrument={instrument}
        style={sizes['drop-pad']}
        shape="soap"
        sprite="soap-bar"
        tip="Капли · проведи по мылу"
        disabled={settings.drop.muted}
      />
      <Pad
        voice="bubble"
        instrument={instrument}
        style={sizes['bubble-pad']}
        shape="pearl"
        sprite="violet"
        tip="Пузыри · проведи по шару"
        disabled={settings.bubble.muted}
      />
      <Toy
        id="random-button"
        style={sizes['random-button']}
        shape="star"
        sprite="sponge-star"
        icon="shuffle"
        tip={auto ? 'Новая вариация · R' : 'Случайный ритм · R'}
        onClick={(e) => {
          spray(e.currentTarget, 6);
          instrument.shuffle();
        }}
      />
      <Toy
        id="clear-button"
        style={sizes['clear-button']}
        shape="flower"
        sprite="sponge-flower"
        icon="erase"
        tip="Стереть ритм и рисовать свой"
        onClick={(e) => {
          spray(e.currentTarget, 5);
          instrument.clear();
        }}
      />
    </div>
  );
}
