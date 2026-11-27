(function (global) {
  'use strict';

  let audioCtx = null;
  let soundEnabled = true;
  let unlocked = false;

  try {
    const saved = global.localStorage ? global.localStorage.getItem('titan_sound_enabled') : null;
    if (saved !== null) {
      soundEnabled = saved !== 'false';
    }
  } catch (_) {
    soundEnabled = true;
  }

  function getContext() {
    if (!audioCtx) {
      const AudioContextClass = global.AudioContext || global.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    return audioCtx;
  }

  function vibrate(pattern) {
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate(pattern);
      }
    } catch (_) {
      // Dispositivo sin soporte de vibración
    }
  }

  function unlock() {
    const ctx = getContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    if (!unlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        unlocked = true;
      } catch (_) {
        // Ignorar si aún no hay gesto activo
      }
    }
    return true;
  }

  function setEnabled(bool) {
    soundEnabled = Boolean(bool);
    try {
      if (global.localStorage) {
        global.localStorage.setItem('titan_sound_enabled', String(soundEnabled));
      }
    } catch (_) {}
    if (soundEnabled) {
      unlock();
    }
    return soundEnabled;
  }

  function isEnabled() {
    return soundEnabled;
  }

  function playSetStart() {
    vibrate([60]);
    if (!soundEnabled) return;
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.23);
    } catch (_) {}
  }

  function playCountdownTick(sec) {
    const remaining = Number(sec);
    if (remaining === 3 || remaining === 2 || remaining === 1) {
      vibrate([40]);
      if (!soundEnabled) return;
      const ctx = getContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.13);
      } catch (_) {}
    } else if (remaining === 0) {
      vibrate([80, 40, 120]);
      if (!soundEnabled) return;
      const ctx = getContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.setValueAtTime(1320, now + 0.09);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.29);
      } catch (_) {}
    }
  }

  function playCouponUsed() {
    vibrate([50, 30, 70]);
    if (!soundEnabled) return;
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    try {
      const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 - F#5 - A5 - D6
      const now = ctx.currentTime;
      notes.forEach(function (freq, index) {
        const start = now + index * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.18, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + 0.19);
      });
    } catch (_) {}
  }

  function playVictoryChord() {
    vibrate([100, 50, 100, 50, 200]);
    if (!soundEnabled) return;
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    try {
      // Acorde mayor Do5 (523.25Hz) - Mi5 (659.25Hz) - Sol5 (783.99Hz) - Do6 (1046.50Hz)
      const chord = [523.25, 659.25, 783.99, 1046.50];
      const now = ctx.currentTime;
      chord.forEach(function (freq, idx) {
        const start = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = idx === 3 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.75);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + 0.77);
      });
    } catch (_) {}
  }

  if (global.document) {
    ['pointerdown', 'touchstart', 'click'].forEach(function (evtName) {
      global.document.addEventListener(
        evtName,
        function onFirstGesture() {
          unlock();
        },
        { once: true, passive: true }
      );
    });
  }

  global.TitanAudio = {
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    playSetStart: playSetStart,
    playCountdownTick: playCountdownTick,
    playCouponUsed: playCouponUsed,
    playVictoryChord: playVictoryChord
  };
})(typeof window !== 'undefined' ? window : globalThis);
