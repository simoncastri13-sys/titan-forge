(function (global) {
  'use strict';

  const SILENT_WAV_DATA_URI =
    'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

  let audioCtx = null;
  let masterCompressor = null;
  let silentAudioEl = null;
  let selectedSpanishVoice = null;
  let voiceEnabled = true;
  let soundFxEnabled = true;
  let speechQueue = [];
  let activeUtterance = null;
  let utterWatchdogTimer = null;
  let speakDelayTimer = null;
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
    if (audioCtx && !masterCompressor) {
      try {
        masterCompressor = audioCtx.createDynamicsCompressor();
        masterCompressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
        masterCompressor.knee.setValueAtTime(12, audioCtx.currentTime);
        masterCompressor.ratio.setValueAtTime(6, audioCtx.currentTime);
        masterCompressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
        masterCompressor.release.setValueAtTime(0.18, audioCtx.currentTime);
        masterCompressor.connect(audioCtx.destination);
      } catch (_) {
        masterCompressor = null;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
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

  function clearUtterWatchdog() {
    if (utterWatchdogTimer) {
      clearTimeout(utterWatchdogTimer);
      utterWatchdogTimer = null;
    }
  }

  function pumpSpeechQueue() {
    if (isPausedState || !voiceEnabled) return;
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') {
      speechQueue = [];
      return;
    }
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    try {
      if (global.speechSynthesis.paused) {
        global.speechSynthesis.resume();
      }
    } catch (_) {}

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
      clearUtterWatchdog();
      utterWatchdogTimer = setTimeout(function () {
        if (activeUtterance === utter) {
          activeUtterance = null;
          try {
            global.speechSynthesis.cancel();
          } catch (_) {}
          if (!isPausedState && speechQueue.length > 0) {
            pumpSpeechQueue();
          }
        }
      }, 10000);

      utter.onend = function () {
        clearUtterWatchdog();
        activeUtterance = null;
        if (!isPausedState && speechQueue.length > 0) {
          pumpSpeechQueue();
        }
      };

      utter.onerror = function () {
        clearUtterWatchdog();
        activeUtterance = null;
        if (!isPausedState && speechQueue.length > 0) {
          pumpSpeechQueue();
        }
      };

      global.speechSynthesis.speak(utter);
    } catch (_) {
      clearUtterWatchdog();
      activeUtterance = null;
    }
  }

  function speak(text, options) {
    if (!voiceEnabled || !text) return;
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    const opts = options || {};
    const interrupt = opts.interrupt !== false;
    const delayMs = Number(opts.delayMs) || 0;

    if (interrupt) {
      cancelSpeech();
    }

    isPausedState = false;
    const chunks = splitIntoChunks(text, 172);
    chunks.forEach(function (c) {
      speechQueue.push(c);
    });
    if (delayMs > 0) {
      speakDelayTimer = setTimeout(function () {
        speakDelayTimer = null;
        pumpSpeechQueue();
      }, delayMs);
    } else {
      pumpSpeechQueue();
    }
  }

  function cancelSpeech() {
    clearUtterWatchdog();
    if (speakDelayTimer) {
      clearTimeout(speakDelayTimer);
      speakDelayTimer = null;
    }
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
      const dur = durationSec || 0.16;
      const peak = Math.max(0.7, Math.min(0.88, Number(gainPeak) || 0.78));
      const waveType = type || 'triangle';

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = waveType;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      const destinationNode = masterCompressor || ctx.destination;

      if (waveType === 'sawtooth' || waveType === 'square') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2800, start);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(destinationNode);

      osc.start(start);
      osc.stop(start + dur + 0.015);
    } catch (_) {}
  }

  function playCountdownBeep(secondsRemaining) {
    const sec = Number(secondsRemaining);
    if (sec === 3 || sec === 2 || sec === 1) {
      vibrate([45]);
      playTone(783.99, 0.13, 'triangle', 0.78, 0);
    } else if (sec === 0) {
      vibrate([90, 45, 120]);
      playTone(987.77, 0.13, 'sawtooth', 0.84, 0);
      playTone(1318.51, 0.24, 'triangle', 0.88, 0.1);
    }
  }

  function playPhaseChime(kind) {
    if (kind === 'start') {
      vibrate([65]);
      playTone(587.33, 0.13, 'triangle', 0.80, 0);
      playTone(880.0, 0.22, 'sawtooth', 0.85, 0.1);
    } else if (kind === 'rest') {
      vibrate([50]);
      playTone(783.99, 0.15, 'triangle', 0.74, 0);
      playTone(523.25, 0.24, 'triangle', 0.76, 0.12);
    } else if (kind === 'exercise_done') {
      vibrate([70, 45, 90]);
      playTone(523.25, 0.12, 'triangle', 0.78, 0);
      playTone(659.25, 0.14, 'triangle', 0.80, 0.1);
      playTone(783.99, 0.24, 'triangle', 0.84, 0.21);
    } else if (kind === 'side_switch') {
      vibrate([60, 40, 60]);
      playTone(659.25, 0.13, 'triangle', 0.78, 0);
      playTone(880.0, 0.18, 'triangle', 0.82, 0.11);
    } else if (kind === 'level_alert') {
      vibrate([140, 80, 140]);
      playTone(1046.5, 0.14, 'sawtooth', 0.88, 0);
      playTone(1318.51, 0.18, 'sawtooth', 0.88, 0.15);
      playTone(1046.5, 0.14, 'sawtooth', 0.86, 0.34);
      playTone(1396.91, 0.22, 'sawtooth', 0.88, 0.49);
    } else if (kind === 'victory') {
      vibrate([100, 55, 100, 55, 200]);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (n, idx) {
        playTone(n, 0.46, idx === 3 ? 'sawtooth' : 'triangle', 0.84, idx * 0.08);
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
