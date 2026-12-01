(function (global) {
  'use strict';

  const SILENT_WAV_DATA_URI =
    'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

  let audioCtx = null;
  let silentAudioEl = null;
  let selectedSpanishVoice = null;
  let voiceEnabled = true;
  let soundFxEnabled = true;
  let speechQueue = [];
  let activeUtterance = null;
  let isPausedState = false;
  let wakeLockSentinel = null;
  let shouldMaintainWakeLock = false;
  let wakeLockListener = null;

  function prefersReducedMotion() {
    try {
      return Boolean(
        global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch (_) {
      return false;
    }
  }

  function vibrate(pattern) {
    if (prefersReducedMotion()) return;
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate?.(pattern);
      }
    } catch (_) {}
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    return audioCtx;
  }

  function pickSpanishVoice() {
    if (!global.speechSynthesis || typeof global.speechSynthesis.getVoices !== 'function') {
      return null;
    }
    const voices = global.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const esVoices = voices.filter(function (v) {
      const lang = String(v.lang || '').toLowerCase();
      return lang.indexOf('es') === 0;
    });

    if (!esVoices.length) {
      return voices[0] || null;
    }

    const localPreferred = esVoices.find(function (v) {
      const lang = String(v.lang || '').toLowerCase();
      return (
        v.localService === true &&
        (lang.indexOf('es-co') === 0 ||
          lang.indexOf('es-mx') === 0 ||
          lang.indexOf('es-419') === 0 ||
          lang.indexOf('es-us') === 0)
      );
    });
    if (localPreferred) return localPreferred;

    const anyLocalEs = esVoices.find(function (v) {
      return v.localService === true;
    });
    if (anyLocalEs) return anyLocalEs;

    const latamEs = esVoices.find(function (v) {
      const lang = String(v.lang || '').toLowerCase();
      return (
        lang.indexOf('es-co') === 0 ||
        lang.indexOf('es-mx') === 0 ||
        lang.indexOf('es-419') === 0 ||
        lang.indexOf('es-us') === 0
      );
    });
    return latamEs || esVoices[0];
  }

  function initVoiceSelection() {
    selectedSpanishVoice = pickSpanishVoice();
    if (global.speechSynthesis) {
      try {
        global.speechSynthesis.addEventListener('voiceschanged', function () {
          const found = pickSpanishVoice();
          if (found) {
            selectedSpanishVoice = found;
          }
        });
      } catch (_) {
        global.speechSynthesis.onvoiceschanged = function () {
          const found = pickSpanishVoice();
          if (found) {
            selectedSpanishVoice = found;
          }
        };
      }
      setTimeout(function () {
        if (!selectedSpanishVoice) {
          selectedSpanishVoice = pickSpanishVoice();
        }
      }, 100);
    }
  }

  function unlockAll() {
    const ctx = ensureAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
      } catch (_) {}
    }

    if (global.document) {
      try {
        if (!silentAudioEl) {
          silentAudioEl = global.document.createElement('audio');
          silentAudioEl.src = SILENT_WAV_DATA_URI;
          silentAudioEl.playsInline = true;
          silentAudioEl.setAttribute('playsinline', '');
          silentAudioEl.preload = 'auto';
          silentAudioEl.volume = 0.01;
        }
        const playPromise = silentAudioEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(function () {});
        }
      } catch (_) {}
    }

    initVoiceSelection();
    return true;
  }

  function splitIntoChunks(text, maxLen) {
    const limit = maxLen || 175;
    const clean = String(text || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return [];
    if (clean.length <= limit) return [clean];

    const sentences = clean.split(/(?<=[.!?;:])\s+/);
    const chunks = [];
    let current = '';

    sentences.forEach(function (sentence) {
      if (!sentence) return;
      if ((current ? current.length + 1 : 0) + sentence.length <= limit) {
        current = current ? current + ' ' + sentence : sentence;
      } else {
        if (current) {
          chunks.push(current);
          current = '';
        }
        if (sentence.length <= limit) {
          current = sentence;
        } else {
          const words = sentence.split(' ');
          words.forEach(function (w) {
            if ((current ? current.length + 1 : 0) + w.length <= limit) {
              current = current ? current + ' ' + w : w;
            } else {
              if (current) chunks.push(current);
              current = w.slice(0, limit);
            }
          });
        }
      }
    });

    if (current) {
      chunks.push(current);
    }
    return chunks;
  }

  function pumpSpeechQueue() {
    if (isPausedState || !voiceEnabled) return;
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') {
      speechQueue = [];
      return;
    }
    if (activeUtterance || speechQueue.length === 0) {
      return;
    }

    const nextChunk = speechQueue.shift();
    if (!nextChunk) return;

    try {
      const utter = new global.SpeechSynthesisUtterance(nextChunk);
      if (!selectedSpanishVoice) {
        selectedSpanishVoice = pickSpanishVoice();
      }
      if (selectedSpanishVoice) {
        utter.voice = selectedSpanishVoice;
        utter.lang = selectedSpanishVoice.lang || 'es-ES';
      } else {
        utter.lang = 'es-ES';
      }
      utter.rate = 0.98;
      utter.pitch = 1.0;
      utter.volume = 1.0;

      activeUtterance = utter;

      utter.onend = function () {
        activeUtterance = null;
        if (!isPausedState && speechQueue.length > 0) {
          pumpSpeechQueue();
        }
      };

      utter.onerror = function () {
        activeUtterance = null;
        if (!isPausedState && speechQueue.length > 0) {
          pumpSpeechQueue();
        }
      };

      global.speechSynthesis.speak(utter);
    } catch (_) {
      activeUtterance = null;
    }
  }

  function speak(text, options) {
    if (!voiceEnabled || !text) return;
    const opts = options || {};
    const interrupt = opts.interrupt !== false;

    if (interrupt) {
      cancelSpeech();
    }

    isPausedState = false;
    const chunks = splitIntoChunks(text, 172);
    chunks.forEach(function (c) {
      speechQueue.push(c);
    });
    pumpSpeechQueue();
  }

  function cancelSpeech() {
    speechQueue = [];
    activeUtterance = null;
    try {
      if (global.speechSynthesis) {
        global.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  function pauseAll() {
    isPausedState = true;
    activeUtterance = null;
    try {
      if (global.speechSynthesis) {
        global.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  function resumeAll() {
    isPausedState = false;
    if (speechQueue.length > 0) {
      pumpSpeechQueue();
    }
  }

  function playTone(freq, durationSec, type, gainPeak, startOffsetSec) {
    if (!soundFxEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }

    try {
      const start = ctx.currentTime + (startOffsetSec || 0);
      const dur = durationSec || 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(gainPeak || 0.18, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + dur + 0.01);
    } catch (_) {}
  }

  function playCountdownBeep(secondsRemaining) {
    const sec = Number(secondsRemaining);
    if (sec === 3 || sec === 2 || sec === 1) {
      vibrate([35]);
      playTone(659.25, 0.11, 'sine', 0.16, 0);
    } else if (sec === 0) {
      vibrate([70, 40, 100]);
      playTone(880.0, 0.12, 'triangle', 0.2, 0);
      playTone(1046.5, 0.2, 'sine', 0.22, 0.09);
    }
  }

  function playPhaseChime(kind) {
    if (kind === 'start') {
      vibrate([55]);
      playTone(523.25, 0.12, 'sine', 0.16, 0);
      playTone(659.25, 0.18, 'sine', 0.18, 0.09);
    } else if (kind === 'rest') {
      vibrate([40]);
      playTone(659.25, 0.14, 'sine', 0.14, 0);
      playTone(523.25, 0.2, 'sine', 0.14, 0.1);
    } else if (kind === 'side_switch') {
      vibrate([50, 40, 50]);
      playTone(587.33, 0.12, 'triangle', 0.17, 0);
      playTone(783.99, 0.16, 'triangle', 0.18, 0.1);
    } else if (kind === 'level_alert') {
      vibrate([60, 35, 60]);
      playTone(739.99, 0.11, 'sine', 0.17, 0);
      playTone(880.0, 0.15, 'sine', 0.18, 0.11);
    } else if (kind === 'victory') {
      vibrate([90, 50, 90, 50, 180]);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (n, idx) {
        playTone(n, 0.45, idx === 3 ? 'triangle' : 'sine', 0.16, idx * 0.07);
      });
    }
  }

  function notifyWakeLockChange(active) {
    if (typeof wakeLockListener === 'function') {
      try {
        wakeLockListener(Boolean(active));
      } catch (_) {}
    }
  }

  async function requestWakeLock() {
    shouldMaintainWakeLock = true;
    try {
      if (global.navigator && 'wakeLock' in global.navigator && global.navigator.wakeLock) {
        if (!wakeLockSentinel) {
          wakeLockSentinel = await global.navigator.wakeLock.request('screen');
          wakeLockSentinel.addEventListener('release', function () {
            wakeLockSentinel = null;
            notifyWakeLockChange(false);
          });
        }
        notifyWakeLockChange(true);
        return true;
      }
    } catch (_) {
      notifyWakeLockChange(false);
    }
    return false;
  }

  function releaseWakeLock() {
    shouldMaintainWakeLock = false;
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(function () {});
      wakeLockSentinel = null;
    }
    notifyWakeLockChange(false);
  }

  function setPreferences(prefs) {
    if (!prefs || typeof prefs !== 'object') return;
    if (typeof prefs.voiceGuide === 'boolean') {
      voiceEnabled = prefs.voiceGuide;
      if (!voiceEnabled) {
        cancelSpeech();
      }
    }
    if (typeof prefs.soundFx === 'boolean') {
      soundFxEnabled = prefs.soundFx;
    }
  }

  function getPreferences() {
    return {
      voiceGuide: voiceEnabled,
      soundFx: soundFxEnabled
    };
  }

  function onWakeLockChange(fn) {
    wakeLockListener = fn;
  }

  if (global.document) {
    global.document.addEventListener('visibilitychange', function () {
      if (shouldMaintainWakeLock && global.document.visibilityState === 'visible') {
        requestWakeLock();
      }
    });
  }

  initVoiceSelection();

  global.TitanVoice = {
    unlockAll: unlockAll,
    speak: speak,
    cancelSpeech: cancelSpeech,
    pauseAll: pauseAll,
    resumeAll: resumeAll,
    playCountdownBeep: playCountdownBeep,
    playPhaseChime: playPhaseChime,
    vibrate: vibrate,
    requestWakeLock: requestWakeLock,
    releaseWakeLock: releaseWakeLock,
    onWakeLockChange: onWakeLockChange,
    setPreferences: setPreferences,
    getPreferences: getPreferences,
    isWakeLockActive: function () {
      return Boolean(wakeLockSentinel);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
