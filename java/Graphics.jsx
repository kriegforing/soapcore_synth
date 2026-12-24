import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';

// Контуры исходных пиктограмм переведены в JSX.
const paths = {
  play: (
    <>
      <path
        strokeWidth="2.3"
        fill="currentColor"
        d="M7.1 5.2Q7.1 3.8 8.5 4.65L20 11.32Q21 12 20 12.68L8.5 19.35Q7.1 20.2 7.1 18.8Z"
      />
    </>
  ),
  stop: (
    <>
      <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />
    </>
  ),
  music: (
    <>
      <path d="M9 17V6L20 3.5V15M9 10L20 7.4" />
      <ellipse cx="6" cy="17.4" rx="3" ry="2.5" />
      <ellipse cx="17" cy="15.3" rx="3" ry="2.5" />
    </>
  ),
  wave: (
    <>
      <path d="M2 12h1m3-4v8m4-13v18m4-15v12m4-9v6m3-3h1" />
    </>
  ),
  settings: (
    <>
      <path d="M2 5h4m5 0h11M2 12h11m5 0h4M2 19h6m5 0h9" />
      <circle cx="8.5" cy="5" r="2.5" />
      <circle cx="15.5" cy="12" r="2.5" />
      <circle cx="10.5" cy="19" r="2.5" />
    </>
  ),
  shuffle: (
    <>
      <path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2.4 0 4-2 5-3.5M14 9c1-1.6 2-3 4-3h3m-3-3 3 3-3 3" />
    </>
  ),
  erase: (
    <>
      <path d="M12 20H8l-5-5a2 2 0 0 1 0-3L12 3a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-8 8M7 8.5l9 9M9 20h13" />
    </>
  ),
  reset: (
    <>
      <path d="M3 4v6h6M3 10a9 9 0 1 1 1 7" />
    </>
  ),
  undo: (
    <>
      <path d="M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v2" />
    </>
  ),
  loud: (
    <>
      <path d="M3 9h4l5-5v16l-5-5H3zM15.5 8a6 6 0 0 1 0 8M18.5 4.5a10 10 0 0 1 0 15" />
    </>
  ),
  quiet: (
    <>
      <path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6" />
    </>
  ),
  full: (
    <>
      <path d="M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5" />
    </>
  ),
  restore: (
    <>
      <path d="M9 4v5H3m18 0h-6V4M3 15h6v5m6 0v-5h6" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M9 9a3 3 0 1 1 4.6 2.5c-1.2.7-1.6 1-1.6 2M12 17v.1" />
    </>
  ),
  close: (
    <>
      <path d="M5 5l14 14m0-14L5 19" />
    </>
  ),
  infinity: (
    <>
      <path d="M12 12C9.4 8.6 8.1 6.8 5.7 6.8a5.2 5.2 0 0 0 0 10.4c4 0 8.6-10.4 12.6-10.4a5.2 5.2 0 0 1 0 10.4c-2.4 0-3.7-1.8-6.3-5.2Z" />
    </>
  ),
};
export function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

const deco = [
  [5, 35, 3.8],
  [11, 47, 1.8],
  [37, 8, 2.3],
  [6, 86, 5.6],
  [26, 86, 2.6],
  [43, 94, 5],
  [95, 44, 4],
  [91, 39, 1.6],
  [66, 10, 5.7],
  [73, 50, 2.4],
  [94, 86, 2.9],
  [64, 91, 2.7],
  [29, 52, 2.8],
  [57, 4, 1.2],
  [32, 26, 1.1],
  [12, 20, 1.7],
  [3, 62, 1.3],
  [88, 90, 1.5],
];
const glints = [
  [11, 16, 5.3],
  [3, 44, 4],
  [34, 16, 5],
  [29, 82, 3.6],
  [45, 7, 3.5],
  [58, 92, 4],
  [67, 24, 3],
  [94, 29, 6],
  [92, 57, 3],
  [72, 69, 4.7],
  [20, 91, 2.3],
  [8, 60, 2.3],
  [38, 92, 2.7],
];

export const Backdrop = memo(function Backdrop() {
  const canvasRef = useRef(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current,
      photo = new Image();
    const fit = () => {
      if (!photo.naturalWidth) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2, 3800 / Math.max(w, h));
      const W = (canvas.width = Math.ceil(w * scale)),
        H = (canvas.height = Math.ceil(h * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      if (W < H) {
        ctx.translate(W, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.drawImage(photo, 0, 0, Math.max(W, H), Math.min(W, H));
    };
    photo.onload = fit;
    photo.src = '../assets/wet-tiles.webp';
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    return () => {
      photo.onload = null;
      observer.disconnect();
    };
  }, []);
  return (
    <>
      <canvas id="water" ref={canvasRef} aria-hidden="true" />
      <div id="light" aria-hidden="true" />
      <div id="mist" aria-hidden="true">
        {[deco, glints].map((list, k) =>
          list.map(([x, y, d], i) => (
            <i
              key={k + '-' + i}
              className={k ? 'glint' : 'floaty sprite glass-film'}
              style={{
                left: x + '%',
                top: y + '%',
                width: d + 'vmin',
                height: d + 'vmin',
                animationDelay: -((i * 3.25) % 6) + 's',
              }}
            />
          )),
        )}
      </div>
    </>
  );
});

// Вся разметка предметов вычисляется из одной пары размеров.
// В режиме прослушивания оставляем в центре место для большого пузыря.
// На телефоне четыре игрушки образуют две свободные пары сверху и снизу.
function waterLayout(W, H) {
  const portrait = W / H < 0.86,
    square = W / H < 1.24;
  const w = Math.min(W, 2.14 * H),
    h = Math.min(H, 2.35 * W);
  function at(x, y, d) {
    return { left: (W - w) / 2 + w * x, top: (H - h) / 2 + h * y, width: d, height: d };
  }
  if (portrait) {
    const center = Math.min(w * 0.876, h * 0.476),
      size = Math.min(w * 0.39, (h - center) * 0.44);
    return {
      pearl: at(0.5, 0.501, center),
      star: at(0.219, 0.176, size * 0.78),
      sphere: at(0.707, 0.149, size * 0.865),
      soap: at(0.258, 0.841, size * 1.14),
      flower: at(0.753, 0.815, size * 0.957),
    };
  }
  if (square) {
    const size = Math.min(w, h);
    return {
      pearl: at(0.499, 0.497, size * 0.579),
      star: at(0.195, 0.215, size * 0.208),
      sphere: at(0.802, 0.19, size * 0.242),
      soap: at(0.164, 0.785, size * 0.278),
      flower: at(0.807, 0.797, size * 0.246),
    };
  }
  const s = Math.min(w * 0.21, h * 0.344);
  return {
    pearl: at(0.498, 0.49, Math.min(w * 0.437, h * 0.667)),
    star: at(0.21, 0.245, s * 0.69),
    sphere: at(0.772, 0.244, s * 0.858),
    soap: at(0.152, 0.69, s * 1.015),
    flower: at(0.83, 0.702, s * 0.912),
  };
}

function layout(W, H) {
  const result = {};
  const pos = (id, x, y, s) => {
    result[id.slice(1)] = { left: x, top: y, width: s, height: s };
  };
  const tall = W / H < 0.86;
  const w = tall ? W : Math.min(W, 2.18 * H),
    h = tall ? Math.min(H, 2.38 * W) : H;
  const ox = (W - w) / 2,
    oy = (H - h) / 2;
  const toy = (q, x, y, s) => pos(q, ox + x * w, oy + y * h, s);
  let d;
  if (tall) {
    d = Math.min(w * 0.974, h * 0.505);
    const topSpace = (h - d) / 2,
      safe = H < 630 ? 45 : 59;
    const a = Math.min(w * 0.445, (topSpace - safe) * 1.13),
      b = Math.min(w * 0.34, topSpace * 0.91);
    const mid = safe + (topSpace - safe) * 0.53;
    toy('#duck-button', 0.248, mid / h, a * 1.03);
    toy('#bubble-pad', 0.747, mid / h + 0.006, a * 0.98);
    toy('#drop-pad', 0.194, 1 - (topSpace / h) * 0.5, b * 1.08);
    toy('#random-button', 0.51, 1 - (topSpace / h) * 0.39, b * 0.82);
    toy('#clear-button', 0.823, 1 - (topSpace / h) * 0.62, b);
    pos('#orbit', W / 2, H / 2 + 4, d);
  } else if (W / H < 1.23) {
    d = 0.55 * Math.min(w, h);
    const s = 0.26 * Math.min(w, h);
    toy('#duck-button', 0.16, 0.245, s * 1.1);
    toy('#bubble-pad', 0.844, 0.259, s);
    toy('#drop-pad', 0.155, 0.777, s * 1.12);
    toy('#clear-button', 0.856, 0.71, s * 1.035);
    toy('#random-button', 0.682, 0.846, s * 0.74);
    pos('#orbit', W / 2, H * 0.507, d);
  } else {
    d = Math.min(w * 0.454, h * 0.8);
    const s = Math.min(w * 0.218, h * 0.373);
    toy('#duck-button', 0.174, 0.279, s * 1.015);
    toy('#drop-pad', 0.151, 0.702, s * 1.05);
    toy('#bubble-pad', 0.803, 0.285, s * 0.936);
    toy('#clear-button', 0.867, 0.647, s * 0.883);
    toy('#random-button', 0.732, 0.836, s * 0.655);
    pos('#orbit', W / 2, H * 0.51, d);
  }

  result.listen = waterLayout(W, H);
  result.room = {
    '--pin': Math.max(26, Math.min(45, d * 0.071)) + 'px',
    '--bead-shadow': Math.max(1.5, d * 0.006) + 'px',
  };
  return result;
}
export function useLayout(room) {
  const [sizes, setSizes] = useState(() => layout(innerWidth, innerHeight));
  useLayoutEffect(() => {
    const el = room.current;
    const fit = () => setSizes(layout(el.clientWidth, el.clientHeight));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [room]);
  return sizes;
}

// Частицы существуют менее двух секунд. React предоставляет им отдельный слой.
export function spray(el, n, x, y) {
  const layer = document.getElementById('spray');
  if (
    !el ||
    !layer ||
    layer.childElementCount > 55 ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const dot = document.createElement('i'),
      size = 13 + Math.random() * 24;
    dot.className = 'sprite glass-film fizz';
    Object.assign(dot.style, {
      width: size + 'px',
      height: size + 'px',
      left: (x ?? r.left + r.width * (0.21 + Math.random() * 0.58)) + 'px',
      top: (y ?? r.top + r.height * (0.1 + Math.random() * 0.35)) + 'px',
      animationDelay: i * 0.04 + 's',
    });
    dot.style.setProperty('--dx', Math.random() * 105 - 52 + 'px');
    dot.style.setProperty('--dy', -55 - Math.random() * 100 + 'px');
    layer.appendChild(dot);
    setTimeout(() => dot.remove(), 1800);
  }
}

export function VU({ engine }) {
  const ref = useRef(null);
  useEffect(() => {
    let raf;
    const levels = [0, 0];
    const draw = () => {
      engine.getLevels().forEach((value, i) => {
        levels[i] += (value - levels[i]) * (value > levels[i] ? 0.53 : 0.13);
        ref.current.children[i].style.transform = 'scaleX(' + levels[i].toFixed(3) + ')';
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [engine]);
  return (
    <div ref={ref} className="meter" aria-hidden="true">
      <i id="meter-l" />
      <i id="meter-r" />
    </div>
  );
}

export function Tooltip() {
  const ref = useRef(null);
  useEffect(() => {
    let delay;
    const tip = ref.current;
    function hide() {
      clearTimeout(delay);
      tip.hidden = true;
    }
    function show(el) {
      if (!el || el.disabled || !el.isConnected || el.closest('[aria-hidden=true]')) return;
      tip.textContent = el.dataset.tip;
      tip.hidden = false;
      const r = el.getBoundingClientRect();
      const left = Math.max(
        9,
        Math.min(innerWidth - tip.offsetWidth - 9, r.left + (r.width - tip.offsetWidth) / 2),
      );
      const top = r.top > tip.offsetHeight + 17 ? r.top - tip.offsetHeight - 9 : r.bottom + 9;
      tip.style.left = left + 'px';
      tip.style.top = Math.min(innerHeight - tip.offsetHeight - 9, top) + 'px';
    }
    function over(e) {
      const el = e.target.closest('[data-tip]');
      if (!el || e.pointerType === 'touch' || e.buttons || el.contains(e.relatedTarget)) return;
      hide();
      delay = setTimeout(() => show(el), 430);
    }
    function out(e) {
      const el = e.target.closest('[data-tip]');
      if (el && !el.contains(e.relatedTarget)) hide();
    }
    function focus(e) {
      if (document.body.classList.contains('keys-used')) show(e.target.closest('[data-tip]'));
    }
    function down() {
      hide();
      document.body.classList.remove('keys-used');
    }
    function tab(e) {
      if (e.key === 'Tab') document.body.classList.add('keys-used');
      if (e.key === 'Escape') hide();
    }
    const events = {
      pointerover: over,
      pointerout: out,
      pointerdown: down,
      focusin: focus,
      focusout: hide,
      keydown: tab,
    };
    Object.entries(events).forEach(([k, fn]) => document.addEventListener(k, fn, true));
    return () => {
      hide();
      Object.entries(events).forEach(([k, fn]) => document.removeEventListener(k, fn, true));
    };
  }, []);
  return <div id="hint" hidden ref={ref} role="status" />;
}
