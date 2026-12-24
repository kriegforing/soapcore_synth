import React from 'react';
import { Icon } from './Graphics.jsx';

const sections = { mix: 'Общие', drop: 'Капля', bubble: 'Пузырь' };
const mixControls = [
  ['bpm', 'Темп', 50, 150],
  ['swing', 'Свинг', 0, 45],
  ['master', 'Громкость', 0, 100],
];
const voiceControls = [
  ['tone', 'Тон', -12, 12],
  ['decay', 'Хвост', 0.12, 0.8, 0.01],
  ['echo', 'Эхо', 0, 80],
  ['space', 'Пена', 0, 80],
  ['pan', 'Панорама', -100, 100],
];

function format(key, value) {
  switch (key) {
    case 'bpm':
      return value + ' BPM';
    case 'tone':
      return (value > 0 ? '+' : '') + value + ' пт';
    case 'decay':
      return value.toFixed(2).replace('.', ',') + ' с';
    case 'pan':
      return value === 0 ? 'центр' : (value < 0 ? 'L ' : 'R ') + Math.abs(value);
    default:
      return value + '%';
  }
}

// Видимая дорожка и стеклянная капля следуют за обычным ползунком.
// У него сохраняются управление с клавиатуры и точный шаг изменения.
const waveY = (x) => 22 - 7.5 * Math.sin(2 * Math.PI * x);
const point = (x) => (240 * x).toFixed(2) + ' ' + waveY(x).toFixed(2);
const points = Array.from({ length: 101 }, (_, i) => point(i / 100));
const track = 'M' + points.join(' L');

function WaveControl({ mode, spec, value, onParam }) {
  const [key, label, min, max, step = 1] = spec;
  const id = mode === 'mix' ? key : mode + '-' + key;
  const p = (value - min) / (max - min);
  const filled = points.slice(0, Math.floor(p * 100) + 1);
  const text = format(key, value);

  return (
    <div className="control">
      <label htmlFor={id}>{label}</label>
      <div className="sea">
        <svg viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true">
          <path className="trough" d={track} />
          <path className="amount" d={'M' + filled.join(' L') + ' L' + point(p)} />
        </svg>
        <span className="gem" style={{ left: p * 100 + '%', top: (waveY(p) / 44) * 100 + '%' }} />
        <input
          type="range"
          id={id}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={text}
          data-voice-param={mode === 'mix' ? undefined : mode + ':' + key}
          onInput={(event) => onParam(mode, key, event.currentTarget.valueAsNumber)}
        />
      </div>
      <output htmlFor={id} id={id + '-value'}>
        {text}
      </output>
    </div>
  );
}

function Settings({ settings, onParam, onDefaults, onListen, playing }) {
  const [mode, setMode] = React.useState('mix');
  const main = mode === 'mix';

  return (
    <div id="settings">
      <div className="modes" role="group" aria-label="Что настроить">
        {Object.keys(sections).map((name) => (
          <button
            key={name}
            data-mode={name}
            aria-pressed={mode === name}
            onClick={() => setMode(name)}
          >
            {name === 'mix' ? (
              <i data-icon="wave">
                <Icon name="wave" />
              </i>
            ) : (
              <i className={'sprite ' + (name === 'drop' ? 'drop-gem' : 'violet')} />
            )}
            {sections[name]}
          </button>
        ))}
      </div>
      <div id="curves">
        {Object.keys(sections).map((name) => {
          const controls = name === 'mix' ? mixControls : voiceControls;
          const values = settings[name];
          const muteLabel = values.muted ? 'Включить голос' : 'Выключить голос';
          return (
            <div key={name} data-section={name} hidden={mode !== name}>
              {controls.map((spec) => (
                <WaveControl
                  key={spec[0]}
                  spec={spec}
                  mode={name}
                  value={values[spec[0]]}
                  onParam={onParam}
                />
              ))}
              {name !== 'mix' && (
                <button
                  className="link-button mute"
                  data-mute={name}
                  aria-pressed={values.muted}
                  aria-label={muteLabel + ' «' + sections[name] + '»'}
                  onClick={() => onParam(name, 'muted', !values.muted)}
                >
                  <i>
                    <Icon name={values.muted ? 'quiet' : 'loud'} />
                  </i>
                  <span>{muteLabel}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
      <footer>
        <button id="defaults" className="link-button" onClick={() => onDefaults(mode)}>
          <i>
            <Icon name="reset" />
          </i>
          По умолчанию
        </button>
        <button
          id="listen"
          className="link-button"
          disabled={!main && settings[mode].muted}
          onClick={() => onListen(mode)}
        >
          <i>
            <Icon name={main && playing ? 'stop' : 'play'} />
          </i>
          <span>{main ? (playing ? 'Стоп' : 'Играть') : 'Проба'}</span>
        </button>
      </footer>
    </div>
  );
}

function Hint({ sprite, title, children }) {
  return (
    <div className="how">
      {sprite ? (
        <i className={'sprite ' + sprite} aria-hidden="true" />
      ) : (
        <i className="help-icon">
          <Icon name="settings" />
        </i>
      )}
      <p>
        <b>{title}</b>
        {children}
      </p>
    </div>
  );
}

function Guide({ auto }) {
  return (
    <section id="guide" aria-label="Подсказки">
      <Hint sprite="rubber" title="Плакат с уточкой">
        Нажми ×, чтобы вернуться к плакату. Пузырь с уточкой запускает и останавливает пьесу. «Пена»
        запомнит до четырёх нот, сыгранных на мыле, шаре или воде.
      </Hint>
      <Hint sprite="sponge-star" title="Губки на плакате">
        Звезда играет пять стеклянных нот. Коснись ещё раз, и они прозвучат в обратном порядке. Цветок
        на такт уводит музыку под воду. Повторное касание вернёт её раньше.
      </Hint>
      <Hint
        sprite="glass-film"
        title={auto ? 'Редактор · самостоятельная игра' : 'Редактор · один такт'}
      >
        Нажми ▶ для запуска. Когда светится ∞, музыка меняется сама. Нажми ∞, чтобы зациклить такт, или
        вернись на плакат, чтобы пьеса продолжилась.
      </Hint>
      <Hint sprite="violet" title="Рисуй ритм">
        Снаружи звучат капли, внутри — пузыри. Коснись бусины, чтобы зафиксировать такт. Нажимай для
        смены состояния или веди по кругу.
      </Hint>
      <div className="example" aria-label="Состояния шага">
        <span>
          <i className="sample" />
          Пауза
        </span>
        <span>
          <i className="sample on" />
          Звук
        </span>
        <span>
          <i className="sample on strong">✦</i>Акцент
        </span>
      </div>
      <Hint sprite="sponge-flower" title="Игрушки в редакторе">
        Звезда создаёт вариацию, цветок стирает ритм. Уточка добавляет плюх. Веди по мылу или шару,
        чтобы сыграть мелодию. ↶ отменяет правку, ⟲ возвращает исходную тему.
      </Hint>
      <Hint title="Настройки">Потяни каплю вдоль волны, чтобы менять темп, эффекты и панораму.</Hint>
      <p className="keys">
        <kbd>A S D F G H J K</kbd> капли
        <br />
        <kbd>Z X C V B N M ,</kbd> пузыри
        <br />
        <kbd>Пробел</kbd> пуск / стоп · <kbd>R</kbd> вариация
        <br />
        <kbd>Esc</kbd> закрыть окно или редактор
      </p>
    </section>
  );
}

export default function Panels({
  panel,
  onClose,
  settings,
  onParam,
  onDefaults,
  onListen,
  playing,
  auto,
}) {
  const closeButton = React.useRef(null);
  const help = panel === 'help';

  React.useLayoutEffect(() => {
    closeButton.current.focus({ preventScroll: true });
  }, [panel]);

  function handleKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    } else if (event.key === 'Tab') {
      const nodes = event.currentTarget.querySelectorAll('button:enabled,input:enabled');
      const visible = Array.from(nodes).filter((el) => el.getClientRects().length);
      const first = visible[0],
        last = visible[visible.length - 1];
      if (event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
  }

  return (
    <div
      id="veil"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-name"
        onKeyDown={handleKey}
      >
        <header>
          <h2 id="sheet-name">{help ? 'Как играть' : 'Звук'}</h2>
          <button id="close" ref={closeButton} className="flat" aria-label="Закрыть" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        {help ? (
          <Guide auto={auto} />
        ) : (
          <Settings
            settings={settings}
            onParam={onParam}
            onDefaults={onDefaults}
            onListen={onListen}
            playing={playing}
          />
        )}
      </section>
    </div>
  );
}
