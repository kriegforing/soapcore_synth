import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Instrument } from './instrument.mjs';
import { scale } from './score.mjs';
import { Backdrop, Icon, Tooltip, VU, spray, useLayout } from './Graphics.jsx';
import { Sequencer, Toys } from './Stage.jsx';
import Listening from './Listening.jsx';
import Panels from './Panels.jsx';

const keys = {};
'ASDFGHJK'.split('').forEach((letter, i) => (keys['Key' + letter] = ['drop', scale[i]]));
'ZXCVBNM,'
  .split('')
  .forEach((letter, i) => (keys[letter === ',' ? 'Comma' : 'Key' + letter] = ['bubble', scale[i]]));

function Tool({ name, tip, icon, ...rest }) {
  return (
    <button id={name + '-button'} aria-label={tip} data-tip={tip} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

function Toolbar({ state, instrument, open, onExit }) {
  const [full, setFull] = useState(false);
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  useEffect(() => {
    const change = () =>
      setFull(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', change);
    document.addEventListener('webkitfullscreenchange', change);
    return () => {
      document.removeEventListener('fullscreenchange', change);
      document.removeEventListener('webkitfullscreenchange', change);
    };
  }, []);
  async function fullscreen() {
    try {
      if (full) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await request.call(root);
    } catch {
      instrument.update({ error: 'Полноэкранный режим недоступен в этом окне.' });
    }
  }
  const muted = !state.settings.mix.master;
  return (
    <nav className="toolbelt" aria-label="Управление плакатом">
      <div>
        <Tool
          name="undo"
          tip="Отменить последнее изменение"
          icon="undo"
          onClick={instrument.undo}
          disabled={!state.canUndo}
        />
        <Tool name="reset" tip="Вернуть исходную тему" icon="reset" onClick={instrument.reset} />
        <Tool
          name="auto"
          tip={
            state.auto
              ? 'Играет сама · нажми, чтобы оставить один такт'
              : 'Включить самостоятельную игру'
          }
          icon="infinity"
          onClick={instrument.switchMode}
          aria-pressed={state.auto}
        />
      </div>
      <div>
        <Tool
          name="volume"
          tip={muted ? 'Включить звук' : 'Выключить звук'}
          icon={muted ? 'quiet' : 'loud'}
          aria-pressed={muted}
          onClick={instrument.toggleMute}
        />
        <Tool
          name="settings"
          tip="Настроить звук и темп"
          icon="settings"
          aria-haspopup="dialog"
          onClick={open('settings')}
        />
        <Tool name="help" tip="Как играть" icon="help" aria-haspopup="dialog" onClick={open('help')} />
        {request && (
          <Tool
            name="full"
            tip={full ? 'Выйти из полноэкранного режима' : 'На весь экран'}
            icon={full ? 'restore' : 'full'}
            onClick={fullscreen}
          />
        )}
        <Tool name="studio" tip="Вернуться к прослушиванию" icon="close" onClick={onExit} />
      </div>
    </nav>
  );
}

function useKeys(instrument, panel, studio, exitStudio) {
  useEffect(() => {
    function key(e) {
      if (panel || e.altKey || e.repeat || e.defaultPrevented) return;
      if (e.ctrlKey || e.metaKey) {
        if (studio && !e.shiftKey && e.code === 'KeyZ') {
          e.preventDefault();
          instrument.undo();
        }
        return;
      }
      if (e.code === 'Escape') {
        if (studio) exitStudio();
        else if (instrument.state.playing || instrument.starting) instrument.stop();
      } else if (e.code === 'Space') {
        if (e.target.tagName === 'BUTTON' && document.body.classList.contains('keys-used')) return;
        e.preventDefault();
        instrument.toggle();
      } else if (studio && e.code === 'KeyR') {
        e.preventDefault();
        instrument.shuffle();
      } else if (keys[e.code]) {
        e.preventDefault();
        if (!studio) instrument.start();
        instrument.play(...keys[e.code], e.shiftKey);
      }
    }
    function unlock(e) {
      const ctx = instrument.audio.context;
      if (e.pointerType === 'touch' && ctx?.state === 'suspended')
        ctx.resume().catch((err) => instrument.fail(err));
    }
    document.addEventListener('keydown', key);
    document.addEventListener('pointerup', unlock, true);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerup', unlock, true);
    };
  }, [instrument, panel, studio, exitStudio]);
}

function App() {
  const [instrument] = useState(() => new Instrument());
  const state = useSyncExternalStore(instrument.subscribe, instrument.snapshot);
  const room = useRef(null),
    opener = useRef(null);
  const sizes = useLayout(room);
  const [panel, setPanel] = useState(null);
  const [studio, setStudio] = useState(false);
  const switchView = React.useCallback(() => {
    if (!studio) instrument.clearSpongeEffects();
    if (studio && !instrument.state.auto) instrument.switchMode();
    setStudio((current) => !current);
    if (document.body.classList.contains('keys-used')) {
      requestAnimationFrame(() =>
        document.getElementById('studio-button')?.focus({ preventScroll: true }),
      );
    }
  }, [studio, instrument]);
  useKeys(instrument, panel, studio, switchView);
  const open = (name) => (e) => {
    opener.current = e.currentTarget;
    setPanel(name);
  };
  const close = () => {
    setPanel(null);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };
  function water(e) {
    if (e.button !== 0 || e.target.closest('button,nav,input')) return;
    const voice = e.clientX < innerWidth / 2 ? 'drop' : 'bubble';
    if (state.settings[voice].muted) return;
    const index = Math.max(0, Math.min(7, Math.floor((1 - e.clientY / innerHeight) * 8)));
    if (!studio) instrument.start();
    instrument.play(voice, scale[index], e.shiftKey, 0.63);
    spray(room.current, 4, e.clientX, e.clientY);
  }
  useEffect(
    () => () => {
      instrument.stop();
      instrument.audio.context?.close();
    },
    [instrument],
  );
  return (
    <>
      <main
        id="poster"
        data-view={studio ? 'studio' : 'listen'}
        data-bar={state.frame.bar}
        data-answer={state.frame.answer || ''}
        data-auto={String(state.auto)}
        data-heard={state.heard}
        data-cycle={Math.floor(state.frame.number / 32)}
        data-phase={state.auto ? state.frame.phase : 'manual'}
        style={{
          '--wave-time': 240 / state.settings.mix.bpm + 's',
          '--half-wave': -120 / state.settings.mix.bpm + 's',
        }}
        className={state.playing ? 'playing' : ''}
        aria-label="Пена. Самоиграющий звуковой плакат"
        aria-hidden={panel ? 'true' : undefined}
        onPointerDown={water}
      >
        <h1 className="sr">Пена</h1>
        <Backdrop />
        <div id="room" ref={room} style={sizes.room}>
          {studio ? (
            <>
              <Toolbar state={state} instrument={instrument} open={open} onExit={switchView} />
              <Sequencer state={state} instrument={instrument} style={sizes.orbit} />
              <Toys state={state} instrument={instrument} sizes={sizes} />
              <VU engine={instrument.audio} />
            </>
          ) : (
            <Listening
              sizes={sizes.listen}
              state={state}
              instrument={instrument}
              onStudio={switchView}
            />
          )}
        </div>
        <div id="spray" aria-hidden="true" />
        <Tooltip />
        <div id="message" className="sr" role="status">
          {state.auto ? 'Самостоятельная игра' : 'Ручной режим'}
        </div>
        {state.error && (
          <div id="error-message" role="alert">
            {state.error}
          </div>
        )}
      </main>
      {panel && (
        <Panels
          panel={panel}
          onClose={close}
          settings={state.settings}
          onParam={instrument.setParam}
          onDefaults={instrument.restore}
          onListen={instrument.listen}
          playing={state.playing}
          auto={state.auto}
        />
      )}
    </>
  );
}
// Показываем композицию целиком после декодирования обоих прозрачных
// атласов. Положение и размеры предметов по-прежнему задаются в CSS.
async function prepareArt(name, url) {
  const img = new Image();
  // В одиночном HTML обе картинки встроены в код. Подставляем в CSS
  // короткий адрес, чтобы при каждом появлении ноты или пузыря браузер
  // не разбирал заново мегабайты текста. Адрес живёт до закрытия страницы.
  if (url.startsWith('data:image/png;base64,') && typeof URL.createObjectURL === 'function') {
    const raw = atob(url.slice(url.indexOf(',') + 1));
    const data = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    url = URL.createObjectURL(new Blob([data], { type: 'image/png' }));
  }
  img.src = url;
  document.documentElement.style.setProperty(name, 'url("' + img.src + '")');
  if (img.decode) await img.decode();
}
Promise.allSettled([
  prepareArt('--bath-art', '../assets/bath.png'),
  prepareArt('--glass-art', '../assets/glass.png'),
]).then(() => createRoot(document.getElementById('root')).render(<App />));
