import { $ } from '../../core/dom.js';
import { get, put } from '../../core/storage.js';
import { t } from '../../core/i18n.js';
export function createFeedback(say) {
  let audio,
    sound = get('answerSound', true) === true,
    haptic = !!navigator.vibrate && get('answerHaptics', true) === true;
  function notify(key, on) {
    const a = t().answers;
    say(
      put(key === 'sound' ? 'answerSound' : 'answerHaptics', on)
        ? a[key] + ' · ' + (on ? a.on : a.off)
        : a.storageError,
    );
  }
  function touch(pattern) {
    if (!haptic) return false;
    try {
      return !!navigator.vibrate?.(pattern);
    } catch {
      return false;
    }
  }
  function ready() {
    if (!sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {
      sound = false;
      feedback();
      say(t().answers.silent);
    }
  }
  function effect(type, b = 0) {
    ready();
    if (!sound || !audio) return;
    const t = audio.currentTime;
    function envelope(src, start, d, v, rise = 0.012) {
      const g = audio.createGain();
      g.gain.setValueAtTime(0.00001, start);
      g.gain.exponentialRampToValueAtTime(v, start + rise);
      g.gain.exponentialRampToValueAtTime(0.00001, start + d);
      src.connect(g);
      g.connect(audio.destination);
    }
    function chime(f, time, d, v, end = f) {
      const o = audio.createOscillator();
      o.frequency.setValueAtTime(f, t + time);
      o.frequency.exponentialRampToValueAtTime(end, t + time + d);
      envelope(o, t + time, d, v);
      o.start(t + time);
      o.stop(t + time + d);
    }
    function rustle(time, d, f, v) {
      const buf = audio.createBuffer(1, Math.ceil(d * audio.sampleRate), audio.sampleRate),
        arr = buf.getChannelData(0);
      for (let j = 0; j < arr.length; j++)
        arr[j] = (Math.random() * 2 - 1) * (0.68 + 0.28 * Math.sin(j / 212));
      const s = audio.createBufferSource(),
        filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(f, t + time);
      filter.frequency.exponentialRampToValueAtTime(f * 0.26, t + time + d);
      s.buffer = buf;
      s.connect(filter);
      envelope(filter, t + time, d, v, d * 0.28);
      s.start(t + time);
    }
    const n = [523, 659, 392, 440, 330, 493, 587][b];
    if (type === 'press') {
      chime(n / 2, 0, 1.2, 0.032);
      chime(n, 0, 1.4, 0.012);
      return;
    }
    if (type === 'close') {
      rustle(0, 0.52, 920, 0.24);
      chime(142, 0.49, 0.32, 0.135, 46);
      rustle(0.49, 0.18, 540, 0.32);
      return;
    }
    if (type === 'open' || type === 'again') {
      const delay = type === 'open' ? 0.3 : 0;
      if (delay) {
        chime(135, 0, 0.24, 0.07, 70);
        rustle(0, 0.5, 850, 0.18);
      }
      for (let j = 0; j < 5; j++) rustle(delay + j * 0.103, 0.28, 1750 + Math.random() * 950, 0.12);
      chime(137, 0.66 + delay, 0.23, 0.067, 64);
      chime(n, 0.72 + delay, 1.24, 0.022);
      chime(n * 1.5, 0.76 + delay, 1.22, 0.008);
    } else chime(n, 0, 0.5, 0.028);
  }
  function feedback() {
    $('bookSound').setAttribute('aria-pressed', String(sound));
    $('bookBuzz').setAttribute('aria-pressed', String(haptic));
  }
  $('bookSound').onclick = () => {
    sound = !sound;
    if (sound) effect('tap');
    else if (audio) {
      audio.close().catch(() => {});
      audio = null;
    }
    feedback();
    notify('sound', sound);
  };
  $('bookBuzz').onclick = () => {
    if (!navigator.vibrate) {
      say(t().answers.unsupported);
      return;
    }
    haptic = !haptic;
    if (haptic && !touch([14, 48, 20])) {
      haptic = false;
      say(t().answers.unsupported);
    } else notify('buzz', haptic);
    feedback();
  };
  feedback();
  return { touch, ready, effect };
}
