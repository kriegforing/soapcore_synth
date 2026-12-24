import React, { memo, useEffect, useRef, useState } from 'react';
import { Icon, spray } from './Graphics.jsx';
import { Pad, Toy } from './Stage.jsx';

// Два склона одной волны, до и после фигурки. Положение уровня и наклон
// вычисляются в одном месте, чтобы уточка двигалась вместе с водой.
const circles = [
  [10, 64, 1.3],
  [15, 63, 0.7],
  [18, 66, 2.4],
  [25, 61, 1.06],
  [29, 62, 1.9],
  [33, 69, 0.9],
  [72, 66, 1.2],
  [77, 65, 2.6],
  [82, 63, 0.7],
  [84, 64, 1.4],
  [90, 65, 1.7],
  [20, 77, 0.82],
  [25, 80, 1.7],
  [73, 77, 0.87],
  [70, 87, 1.38],
  [36, 89, 0.63],
  [65, 75, 0.48],
  [31, 81, 0.48],
];
const Water = memo(function Water() {
  return (
    <svg className="waterfront" aria-hidden="true" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="depth" x1="0" x2=".28" y1="0" y2="1">
          <stop stopColor="#dbffff" stopOpacity=".51" />
          <stop offset=".18" stopColor="#89e5f7" stopOpacity=".5" />
          <stop offset=".52" stopColor="#57bee7" stopOpacity=".58" />
          <stop offset=".85" stopColor="#b9faff" stopOpacity=".77" />
          <stop offset="1" stopColor="#f9fcff" stopOpacity=".93" />
        </linearGradient>
        <radialGradient id="bead-light" cx=".28" cy=".24" r=".72">
          <stop stopColor="white" />
          <stop offset=".25" stopColor="#e9faff" stopOpacity=".1" />
          <stop offset=".85" stopColor="#7cc7e4" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity=".84" />
        </radialGradient>
      </defs>
      <g className="waterline">
        <path d="M-11 60 Q9 59 22 62 T52 64 T82 62 T112 62 V113 H-11Z" fill="url(#depth)" />
        <path
          d="M-11 60 Q9 59 22 62 T52 64 T82 62 T112 62"
          fill="none"
          stroke="#fff"
          opacity=".8"
          strokeWidth=".42"
        />
        <path
          d="M18 63 Q33 66 44 65.1 M65 63.6 Q76 62.6 85 63.5 M25 66 Q31 67.1 36 66.9"
          fill="none"
          strokeLinecap="round"
          stroke="white"
          opacity=".82"
          strokeWidth=".46"
        />
      </g>
      <g fill="url(#bead-light)" stroke="#fff" strokeWidth=".14" opacity=".93">
        {circles.map(([cx, cy, r], i) => (
          <circle cx={cx} cy={cy} r={r} key={i} />
        ))}
      </g>
    </svg>
  );
});

// Одна и та же пара анализаторов питает индикаторы в редакторе и воду здесь.
// Посылаем сигнал прямо в CSS, не перерисовывая всё дерево React на каждом кадре.
function useSwell(ref, instrument, playing) {
  useEffect(() => {
    const root = ref.current;
    if (!playing || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf,
      left = 0,
      right = 0,
      previous = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - previous < 32) return;
      previous = now;
      const [a, b] = instrument.audio.getLevels();
      left += (a - left) * (a > left ? 0.48 : 0.12);
      right += (b - right) * (b > right ? 0.48 : 0.12);
      const lift = 2.7 * (left + right),
        tilt = 6 * (right - left);
      root.style.transform =
        'translateY(' + (-lift).toFixed(2) + '%) rotate(' + tilt.toFixed(2) + 'deg)';
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      root.style.transform = '';
    };
  }, [ref, playing, instrument]);
}

// В ответ на касание внутри плёнки на несколько мгновений остаются
// маленькие бусины. В тот момент, когда музыка отвечает, они всплывают.
const flecks = [
  [22, 36, 6.6, -14],
  [76, 31, 5.6, 19],
  [38, 16, 4.2, 21],
  [84, 46, 3.8, 12],
  [16, 49, 3.2, 19],
  [80, 73, 4.1, -19],
  [31, 81, 4.8, 12],
  [61, 12, 2.5, -12],
];
const Confetti = memo(function Confetti() {
  return (
    <span className="confetti">
      {flecks.map(([x, y, w, r], i) => (
        <i
          key={i}
          style={{
            left: x + '%',
            top: y + '%',
            width: w + '%',
            height: w + '%',
            transform: 'rotate(' + r + 'deg)',
            animationDelay: -i * 0.68 + 's',
          }}
        />
      ))}
    </span>
  );
});

function Lagoon({ state, instrument, style }) {
  const ref = useRef(null);
  const [reveal, setReveal] = useState(false);
  const hideTimer = useRef(null);
  useEffect(() => () => clearTimeout(hideTimer.current), []);
  function hint(e) {
    if (!state.playing || e.pointerType !== 'mouse') return;
    setReveal(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setReveal(false), 1700);
  }
  const { playing, heard } = state;
  useSwell(ref, instrument, playing);
  const muted =
    state.settings.mix.master === 0 || (state.settings.bubble.muted && state.settings.drop.muted);
  const label = muted ? 'Включить звук' : playing ? 'Остановить пьесу' : 'Слушать «Пену»';
  function tap() {
    setReveal(false);
    if (muted) {
      if (!state.settings.mix.master) instrument.toggleMute();
      if (state.settings.bubble.muted && state.settings.drop.muted) {
        instrument.setParam('drop', 'muted', false);
        instrument.setParam('bubble', 'muted', false);
      }
      instrument.start();
    } else instrument.toggle();
  }
  return (
    <button
      id="play-button"
      className={'lagoon' + (reveal ? ' reveal' : '') + (muted ? ' silent' : '')}
      style={style}
      onPointerMove={hint}
      onPointerLeave={() => setReveal(false)}
      onClick={tap}
      aria-pressed={playing}
      aria-label={label}
      aria-keyshortcuts="Space"
    >
      <span className="tide" aria-hidden="true">
        <span className="echo-wave" />
        <span className="echo-wave delay" />
        <span className="lens">
          <span className="swell" ref={ref}>
            <span className="shallows" />
            <span className="ripple-shadow" />
            <span className="swimmer">
              <span className="sprite rubber" />
            </span>
            <Water />
          </span>
          <Confetti />
          <span className="remember">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={i < heard ? 'lit' : ''} />
            ))}
          </span>
        </span>
        <span className="sprite glass-film skin" />
        <i className="glint gleam" />
        <span className="cue">
          <Icon name={muted ? 'quiet' : playing ? 'stop' : 'play'} />
        </span>
      </span>
    </button>
  );
}

// Эти объекты никогда не меняют режим, не останавливают музыку
// и не стирают партитуру. Они подсказывают одному из голосов ноту.
export default function Listening({ state, instrument, sizes, onStudio }) {
  const { pulse, settings } = state;
  const root = useRef(null),
    timeouts = useRef({});
  useEffect(() => {
    if (!pulse) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const hit of pulse.hits) {
      const isDrop = hit.voice === 'drop';
      const item = document.getElementById(hit.voice + '-pad');
      if (!item || reduce) continue;
      item.classList.add('hit');
      clearTimeout(timeouts.current[hit.voice]);
      timeouts.current[hit.voice] = setTimeout(() => item.classList.remove('hit'), 180);
      // Каждый голос выпускает свою цепочку пузырей. Во время музыкального
      // ответа на поверхности появляются цветные капля или сердечко.
      const dock = root.current.querySelector(isDrop ? '.left-bank' : '.right-bank');
      const particle = document.createElement('i');
      const vivid = hit.reply || hit.accent;
      particle.className = 'sprite ' + (vivid ? (isDrop ? 'drop-gem' : 'heart') : 'glass-film');
      const w = vivid ? 12 : 5 + Math.random() * 6;
      particle.style.width = w + '%';
      particle.style.height = w + '%';
      particle.style.setProperty('--across', Math.random() * 32 - 16 + '%');
      particle.style.left = (isDrop ? 5 : 87) + Math.random() * 10 - w / 2 + '%';
      particle.style.top = 49 + Math.random() * 21 + '%';
      dock.appendChild(particle);
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
      setTimeout(() => particle.remove(), 3400);
      if (hit.accent || hit.reply) spray(item, 2);
    }
  }, [pulse]);
  useEffect(() => () => Object.values(timeouts.current).forEach(clearTimeout), []);
  const silent = !settings.mix.master || (settings.drop.muted && settings.bubble.muted);
  const { sparkle, soaked } = state;
  return (
    <div id="listening" ref={root}>
      <Lagoon state={state} instrument={instrument} style={sizes.pearl} />
      <div className="air" aria-hidden="true" style={sizes.pearl}>
        <span className="left-bank" />
        <span className="right-bank" />
        <i className="satellite sprite glass-film" />
        <i className="satellite sprite glass-film" />
        <i className="satellite sprite glass-film" />
        <i className="satellite sprite glass-film" />
      </div>
      <div id="toys">
        <Pad
          plain
          voice="drop"
          instrument={instrument}
          style={sizes.soap}
          shape="soap"
          sprite="soap-bar"
          tip="Сыграть капли на мыле"
          disabled={settings.drop.muted}
        />
        <Pad
          plain
          voice="bubble"
          instrument={instrument}
          style={sizes.sphere}
          shape="pearl"
          sprite="violet"
          tip="Сыграть пузыри на шаре"
          disabled={settings.bubble.muted}
        />
        <Toy
          plain
          id="star-pad"
          style={sizes.star}
          shape="star"
          sprite="sponge-star"
          tip="Звезда · сыграть пять стеклянных нот"
          disabled={silent}
          onClick={() => instrument.sponge('star')}
        >
          {sparkle && (
            <span className="chimes" key={sparkle.id} aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <i
                  key={i}
                  style={{
                    left: (sparkle.reverse ? 4 - i : i) * 25 + '%',
                    top: (i - 2) ** 2 * 8 + '%',
                    animationDelay: i * sparkle.gap + 's',
                  }}
                />
              ))}
            </span>
          )}
        </Toy>
        <Toy
          plain
          id="flower-pad"
          style={sizes.flower}
          shape="flower"
          sprite="sponge-flower"
          tip="Цветок · погружение под воду на один такт"
          aria-pressed={soaked}
          disabled={silent}
          onClick={() => instrument.sponge('flower')}
        >
          {soaked && <span className="foam-ring" aria-hidden="true" />}
        </Toy>
      </div>
      <button
        id="studio-button"
        className="studio-enter"
        aria-label="Открыть редактор"
        data-tip="Открыть редактор"
        onClick={onStudio}
      >
        <Icon name="settings" />
      </button>
    </div>
  );
}
