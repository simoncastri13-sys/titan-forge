(function (global) {
  'use strict';

  const STORAGE_KEY = 'titan_home_gym_state_v1';
  const RING_CIRCUMFERENCE = 691.15; // 2 * Math.PI * 110

  const STATES = {
    IDLE: 'IDLE',
    WARMUP: 'WARMUP',
    ACTIVE_SET: 'ACTIVE_SET',
    REST_TIMER: 'REST_TIMER',
    COOLDOWN: 'COOLDOWN',
    PEAK_END_SUMMARY: 'PEAK_END_SUMMARY'
  };

  function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function createDefaultState() {
    return {
      version: 1,
      nextWorkout: 'A',
      selectedWorkout: 'A',
      streakCount: 1,
      totalSessions: 0,
      coupons: 1,
      calisthenicsPhase: 1,
      lastSessionDate: null,
      habitsByDate: {},
      exerciseStats: {},
      history: []
    };
  }

  let appState = createDefaultState();
  let currentMachineState = STATES.IDLE;
  let wakeLockSentinel = null;

  let activeSession = null;
  let warmupTimerInterval = null;
  let activeSetTimerInterval = null;
  let restTimerInterval = null;
  let cooldownTimerInterval = null;

  function loadState() {
    try {
      if (!global.localStorage) return;
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        saveState();
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        appState = Object.assign(createDefaultState(), parsed);
        appState.selectedWorkout = appState.nextWorkout || 'A';
      }
    } catch (_) {
      appState = createDefaultState();
    }
  }

  function saveState() {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
      }
    } catch (_) {}
  }

  function formatSeconds(totalSeconds) {
    const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function getExerciseProgress(exId) {
    const db = global.TitanDB;
    const ex = db ? db.getExerciseById(exId) : null;
    if (!ex) {
      return {
        weight: 10,
        reps: 10,
        lastRpe: 'on_point',
        consecutiveTopHits: 0,
        calisthenicsPhase: appState.calisthenicsPhase || 1,
        lastPromotionNote: ''
      };
    }

    if (!appState.exerciseStats[exId]) {
      appState.exerciseStats[exId] = {
        weight: ex.unit === 'fase' ? (appState.calisthenicsPhase || 1) : ex.defaultWeight,
        reps: ex.defaultReps,
        lastRpe: 'on_point',
        consecutiveTopHits: 0,
        calisthenicsPhase: appState.calisthenicsPhase || 1,
        lastPromotionNote: ''
      };
    }
    return appState.exerciseStats[exId];
  }

  function formatLoadLabel(ex, weightVal) {
    const db = global.TitanDB;
    if (!ex) return String(weightVal) + ' kg';
    if (ex.unit === 'fase') {
      const phaseIdx = Math.max(0, Math.min(4, Math.round(Number(weightVal) || 0)));
      return 'Fase ' + phaseIdx + ' TS-900';
    }
    if (ex.unit === 'bw') {
      return weightVal > 0 ? '+' + Number(weightVal).toFixed(1) + ' kg' : 'Peso Corporal';
    }
    if (ex.unit === 'km/h') {
      return Number(weightVal).toFixed(1) + ' km/h';
    }
    if (ex.unit === 'seg' || ex.unit === 'reps') {
      return ex.defaultReps + ' ' + ex.unit;
    }
    if (ex.pulleyRatio && db) {
      const plate = db.getPlateForEffectiveKg(weightVal, ex.pulleyRatio);
      const effective = db.getEffectiveWeightKg(plate, ex.pulleyRatio);
      return effective.toFixed(1) + ' kg (Placa ' + plate + ')';
    }
    return Number(weightVal).toFixed(1) + ' ' + ex.unit;
  }

  function formatPlateHint(ex, weightVal) {
    const db = global.TitanDB;
    if (!ex) return '';
    if (ex.pulleyRatio && db) {
      const plate = db.getPlateForEffectiveKg(weightVal, ex.pulleyRatio);
      const effective = db.getEffectiveWeightKg(plate, ex.pulleyRatio);
      const ratioMeta = db.PULLEY_RATIOS[ex.pulleyRatio];
      const ratioText = ratioMeta ? ratioMeta.label : '1:1';
      return 'Multifuerza Placa #' + plate + ' de 10 • ' + ratioText + ' → ' + effective.toFixed(1) + ' kg reales';
    }
    if (ex.unit === 'fase' && db) {
      const phaseIdx = Math.max(0, Math.min(4, Math.round(Number(weightVal) || 0)));
      const phaseObj = db.CALISTHENICS_PHASES[phaseIdx] || db.CALISTHENICS_PHASES[0];
      return phaseObj.name;
    }
    if (ex.equipment.indexOf('Barra recta Sportiva') !== -1) {
      return 'Barra Sportiva (~8 kg) + discos laterales sin rack (levantar desde suelo con bisagra limpia)';
    }
    if (ex.equipment.indexOf('mancuernas ajustables') !== -1) {
      return 'Mancuernas ajustables (tope 10 kg c/u) • Si llegas al tope, progresa con pausa isométrica 2s';
    }
    return 'Control biomecánico estricto • Sin rebotes ni inercia';
  }

  function buildBiomechanicalSvg(svgType) {
    const palettes = {
      bg: '#151E2E',
      grid: '#1C283B',
      bone: '#94A3B8',
      joint: '#F1F5F9',
      vector: '#4EBA86',
      accent: '#FFB347',
      peak: '#DC766B'
    };

    const diagrams = {
      pulley_pull:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica tracción en polea">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<line x1="65" y1="12" x2="65" y2="108" stroke="' + palettes.grid + '" stroke-width="4"/>' +
        '<circle cx="65" cy="18" r="7" fill="none" stroke="' + palettes.accent + '" stroke-width="2.5"/>' +
        '<line x1="65" y1="18" x2="128" y2="42" stroke="' + palettes.accent + '" stroke-width="2" stroke-dasharray="4 2"/>' +
        '<circle cx="136" cy="40" r="9" fill="' + palettes.joint + '"/>' +
        '<line x1="136" y1="49" x2="132" y2="86" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="132" y1="86" x2="105" y2="88" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="134" y1="56" x2="112" y2="48" stroke="' + palettes.vector + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M154 44 L154 76 M148 68 L154 76 L160 68" stroke="' + palettes.vector + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<text x="166" y="64" fill="' + palettes.vector + '" font-size="11" font-weight="700">Escápulas ↓</text>' +
        '</svg>',

      low_row:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica remo polea baja">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<circle cx="52" cy="84" r="8" fill="none" stroke="' + palettes.accent + '" stroke-width="2.5"/>' +
        '<line x1="60" y1="84" x2="128" y2="68" stroke="' + palettes.accent + '" stroke-width="2" stroke-dasharray="4 2"/>' +
        '<circle cx="144" cy="36" r="9" fill="' + palettes.joint + '"/>' +
        '<line x1="144" y1="45" x2="144" y2="88" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="144" y1="88" x2="96" y2="88" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="144" y1="56" x2="126" y2="68" stroke="' + palettes.vector + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M115 52 L162 52 M154 46 L162 52 L154 58" stroke="' + palettes.vector + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<text x="166" y="42" fill="' + palettes.vector + '" font-size="11" font-weight="700">Retracción 90°</text>' +
        '</svg>',

      machine_press:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica press sentado 1.5:1">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<line x1="82" y1="24" x2="82" y2="100" stroke="' + palettes.peak + '" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="98" cy="38" r="9" fill="' + palettes.joint + '"/>' +
        '<line x1="96" y1="47" x2="96" y2="86" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="98" y1="56" x2="148" y2="56" stroke="' + palettes.vector + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M126 42 L172 42 M164 36 L172 42 L164 48" stroke="' + palettes.vector + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<text x="118" y="96" fill="' + palettes.accent + '" font-size="11" font-weight="700">Palanca 1.5:1 • Codos 45°</text>' +
        '</svg>',

      calisthenics_pull:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica dominadas TS 900">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<line x1="76" y1="20" x2="164" y2="20" stroke="' + palettes.accent + '" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="120" cy="36" r="8" fill="' + palettes.joint + '"/>' +
        '<line x1="120" y1="44" x2="120" y2="84" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="120" y1="52" x2="98" y2="22" stroke="' + palettes.vector + '" stroke-width="4" stroke-linecap="round"/>' +
        '<line x1="120" y1="52" x2="142" y2="22" stroke="' + palettes.vector + '" stroke-width="4" stroke-linecap="round"/>' +
        '<text x="148" y="72" fill="' + palettes.vector + '" font-size="11" font-weight="700">Excéntrica 5s</text>' +
        '</svg>',

      calisthenics_dip:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica fondos TS 900">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<line x1="74" y1="68" x2="166" y2="68" stroke="' + palettes.accent + '" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="126" cy="30" r="8" fill="' + palettes.joint + '"/>' +
        '<line x1="124" y1="38" x2="112" y2="76" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="120" y1="48" x2="104" y2="68" stroke="' + palettes.vector + '" stroke-width="4" stroke-linecap="round"/>' +
        '<text x="138" y="54" fill="' + palettes.vector + '" font-size="11" font-weight="700">Codo 90° máx</text>' +
        '</svg>',

      barbell_hinge:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica bisagra de cadera RDL">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<circle cx="148" cy="36" r="8" fill="' + palettes.joint + '"/>' +
        '<line x1="142" y1="42" x2="96" y2="64" stroke="' + palettes.vector + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="96" y1="64" x2="108" y2="102" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="132" y1="48" x2="128" y2="86" stroke="' + palettes.accent + '" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="128" cy="88" r="7" fill="' + palettes.peak + '"/>' +
        '<path d="M90 64 L64 64 M72 58 L64 64 L72 70" stroke="' + palettes.vector + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<text x="142" y="92" fill="' + palettes.vector + '" font-size="11" font-weight="700">Bisagra Cadera</text>' +
        '</svg>',

      squat:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica sentadilla profunda">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<circle cx="124" cy="30" r="8" fill="' + palettes.joint + '"/>' +
        '<line x1="122" y1="38" x2="100" y2="74" stroke="' + palettes.vector + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="100" y1="74" x2="132" y2="72" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="132" y1="72" x2="124" y2="104" stroke="' + palettes.bone + '" stroke-width="5" stroke-linecap="round"/>' +
        '<text x="144" y="64" fill="' + palettes.vector + '" font-size="11" font-weight="700">Pausa 1s fondo</text>' +
        '</svg>',

      treadmill:
        '<svg viewBox="0 0 240 120" width="100%" height="120" aria-label="Guía biomecánica caminadora BH Fitness">' +
        '<rect width="240" height="120" rx="12" fill="' + palettes.bg + '"/>' +
        '<line x1="52" y1="98" x2="188" y2="98" stroke="' + palettes.accent + '" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="122" cy="30" r="8" fill="' + palettes.joint + '"/>' +
        '<line x1="122" y1="38" x2="118" y2="70" stroke="' + palettes.vector + '" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="118" y1="70" x2="100" y2="94" stroke="' + palettes.bone + '" stroke-width="4" stroke-linecap="round"/>' +
        '<line x1="118" y1="70" x2="138" y2="94" stroke="' + palettes.bone + '" stroke-width="4" stroke-linecap="round"/>' +
        '<text x="142" y="54" fill="' + palettes.vector + '" font-size="11" font-weight="700">Postura Erguida</text>' +
        '</svg>'
    };

    return diagrams[svgType] || diagrams.pulley_pull;
  }

  async function requestWakeLock() {
    const indicator = document.getElementById('wake-lock-indicator');
    try {
      if (global.navigator && 'wakeLock' in global.navigator) {
        if (!wakeLockSentinel) {
          wakeLockSentinel = await global.navigator.wakeLock.request('screen');
          wakeLockSentinel.addEventListener('release', function () {
            wakeLockSentinel = null;
            if (indicator) {
              indicator.classList.remove('active');
            }
          });
        }
        if (indicator) {
          indicator.classList.add('active');
          indicator.setAttribute('title', 'Pantalla activa (Wake Lock ON)');
        }
      }
    } catch (_) {
      if (indicator) {
        indicator.classList.remove('active');
      }
    }
  }

  function releaseWakeLock() {
    const indicator = document.getElementById('wake-lock-indicator');
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(function () {});
      wakeLockSentinel = null;
    }
    if (indicator) {
      indicator.classList.remove('active');
    }
  }

  function stopAllTimers() {
    if (warmupTimerInterval) {
      clearInterval(warmupTimerInterval);
      warmupTimerInterval = null;
    }
    if (activeSetTimerInterval) {
      clearInterval(activeSetTimerInterval);
      activeSetTimerInterval = null;
    }
    if (restTimerInterval) {
      clearInterval(restTimerInterval);
      restTimerInterval = null;
    }
    if (cooldownTimerInterval) {
      clearInterval(cooldownTimerInterval);
      cooldownTimerInterval = null;
    }
  }

  function transitionTo(newState) {
    currentMachineState = newState;

    const screenMap = {
      IDLE: 'screen-idle',
      WARMUP: 'screen-warmup',
      ACTIVE_SET: 'screen-active-set',
      REST_TIMER: 'screen-rest',
      COOLDOWN: 'screen-cooldown',
      PEAK_END_SUMMARY: 'screen-summary'
    };

    const allScreens = document.querySelectorAll('.screen');
    allScreens.forEach(function (scr) {
      scr.classList.remove('active');
    });

    const targetId = screenMap[newState] || 'screen-idle';
    const targetScreen = document.getElementById(targetId);
    if (targetScreen) {
      targetScreen.classList.add('active');
    }

    updateTopBar();

    if (newState === STATES.IDLE) {
      stopAllTimers();
      releaseWakeLock();
      renderIdleScreen();
    } else {
      requestWakeLock();
    }

    if (global.window && typeof global.window.scrollTo === 'function') {
      global.window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function computeSessionProgressPercent() {
    if (!activeSession || currentMachineState === STATES.IDLE) return 0;
    if (currentMachineState === STATES.PEAK_END_SUMMARY) return 100;
    if (currentMachineState === STATES.WARMUP) {
      const totalWarm = activeSession.warmupIds.length || 1;
      return Math.round(((activeSession.warmupIndex + 0.5) / totalWarm) * 15);
    }
    if (currentMachineState === STATES.COOLDOWN) {
      return 92;
    }
    const totalSets = activeSession.totalPlannedSets || 1;
    const doneSets = activeSession.completedSetsCount || 0;
    return Math.min(88, 15 + Math.round((doneSets / totalSets) * 73));
  }

  function updateTopBar() {
    const topBar = document.getElementById('top-bar');
    const badge = document.getElementById('session-badge');
    const progressBar = document.getElementById('session-progress-bar');
    const progressFill = document.getElementById('session-progress-fill');
    const emergencyBtn = document.getElementById('btn-emergency-express');
    const soundBtn = document.getElementById('btn-sound-toggle');

    if (topBar) {
      topBar.setAttribute('data-machine-state', currentMachineState);
    }

    if (soundBtn && global.TitanAudio) {
      const enabled = global.TitanAudio.isEnabled();
      soundBtn.classList.toggle('muted', !enabled);
      soundBtn.setAttribute('aria-pressed', String(enabled));
    }

    const pct = computeSessionProgressPercent();
    if (progressBar) {
      progressBar.setAttribute('aria-valuenow', String(pct));
    }
    if (progressFill) {
      progressFill.style.width = pct + '%';
    }

    if (badge) {
      if (currentMachineState === STATES.IDLE) {
        badge.textContent = 'LISTO • RUTINA ' + (appState.selectedWorkout || appState.nextWorkout || 'A');
        badge.classList.remove('live', 'express');
      } else if (activeSession) {
        const modeTag = activeSession.isExpress ? '⚡ EXPRESS 20M' : '🔥 SESIÓN ' + activeSession.workoutKey;
        badge.textContent = modeTag + ' • ' + currentMachineState;
        badge.classList.add('live');
        badge.classList.toggle('express', Boolean(activeSession.isExpress));
      }
    }

    if (emergencyBtn) {
      const canConvert =
        currentMachineState === STATES.WARMUP ||
        currentMachineState === STATES.ACTIVE_SET ||
        currentMachineState === STATES.REST_TIMER;
      if (activeSession && activeSession.isExpress) {
        emergencyBtn.hidden = true;
        emergencyBtn.style.display = 'none';
      } else {
        emergencyBtn.hidden = !canConvert;
        emergencyBtn.style.display = canConvert ? '' : 'none';
      }
    }
  }

  function renderIdleScreen() {
    const db = global.TitanDB;
    if (!db) return;

    const rotationKey = appState.selectedWorkout || appState.nextWorkout || 'A';
    const rotation = db.WORKOUT_ROTATIONS[rotationKey] || db.WORKOUT_ROTATIONS.A;

    const titleEl = document.getElementById('idle-next-workout-title');
    const subtitleEl = document.getElementById('idle-next-workout-subtitle');
    const streakEl = document.getElementById('idle-streak-badge');
    const couponsEl = document.getElementById('idle-coupons-count');
    const selectorEl = document.getElementById('workout-selector');
    const listEl = document.getElementById('idle-exercise-list');

    if (titleEl) {
      titleEl.textContent = rotation.name;
    }
    if (subtitleEl) {
      const queueHint =
        rotationKey === appState.nextWorkout
          ? 'Siguiente en tu cola Zero-Guilt • '
          : 'Vista previa seleccionada • ';
      subtitleEl.textContent = queueHint + rotation.subtitle;
    }
    if (streakEl) {
      const labelSpan = streakEl.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = 'Racha ' + (appState.streakCount || 0);
      } else {
        streakEl.textContent = '🔥 Racha ' + (appState.streakCount || 0);
      }
    }
    if (couponsEl) {
      couponsEl.textContent = String(appState.coupons || 0);
    }

    if (selectorEl) {
      const tabs = selectorEl.querySelectorAll('.workout-tab');
      tabs.forEach(function (tab) {
        const key = tab.getAttribute('data-workout');
        tab.classList.toggle('active', key === rotationKey);
      });
    }

    if (listEl) {
      listEl.innerHTML = '';
      rotation.main.forEach(function (exId, idx) {
        const ex = db.getExerciseById(exId);
        if (!ex) return;
        const prog = getExerciseProgress(ex.id);
        const isExpressPick = rotation.expressMain.indexOf(ex.id) !== -1;

        const item = document.createElement('li');
        item.className = 'exercise-preview-item';
        item.innerHTML =
          '<div class="exercise-preview-main">' +
          '<span class="exercise-preview-index">' + (idx + 1) + '</span>' +
          '<div class="exercise-preview-info">' +
          '<div class="exercise-preview-name">' +
          ex.name +
          (isExpressPick ? ' <span class="express-pill">⚡ Express</span>' : '') +
          '</div>' +
          '<div class="exercise-preview-meta">' +
          ex.equipment +
          ' • ' +
          ex.defaultSets +
          'x' +
          prog.reps +
          ' • ' +
          formatLoadLabel(ex, prog.weight) +
          '</div>' +
          '</div>' +
          '</div>';
        listEl.appendChild(item);
      });
    }
  }

  function startWorkoutSession(isExpress) {
    const db = global.TitanDB;
    if (!db) return;

    if (global.TitanAudio) {
      global.TitanAudio.unlock();
      global.TitanAudio.playSetStart();
    }

    const workoutKey = appState.selectedWorkout || appState.nextWorkout || 'A';
    const rotation = db.WORKOUT_ROTATIONS[workoutKey] || db.WORKOUT_ROTATIONS.A;
    const mainIds = isExpress ? rotation.expressMain.slice() : rotation.main.slice();
    const setsMultiplier = isExpress ? 2 : null;

    let totalSets = 0;
    mainIds.forEach(function (id) {
      const ex = db.getExerciseById(id);
      if (ex) {
        totalSets += setsMultiplier || ex.defaultSets || 3;
      }
    });

    activeSession = {
      workoutKey: workoutKey,
      isExpress: Boolean(isExpress),
      startedAt: Date.now(),
      warmupIds: isExpress ? ['CARDIO_01', 'POST_01'] : rotation.warmup.slice(),
      warmupIndex: 0,
      warmupSecondsLeft: 300,
      warmupRunning: false,
      mainIds: mainIds,
      exerciseIndex: 0,
      setIndex: 1,
      setsForCurrentExercise: 3,
      currentWeight: 0,
      currentReps: 10,
      currentRpe: 'on_point',
      currentSetElapsed: 0,
      couponAppliedOnSet: false,
      bonusRestSeconds: 0,
      restSecondsTotal: 90,
      restSecondsRemaining: 90,
      lastProgressionMessage: '',
      cooldownIds: isExpress ? ['POST_03', 'POST_04'] : rotation.cooldown.slice(),
      cooldownChecked: {},
      cooldownSecondsLeft: isExpress ? 90 : 180,
      cooldownRunning: false,
      totalPlannedSets: totalSets,
      completedSetsCount: 0,
      tonnageKg: 0,
      cardioDistanceKm: isExpress ? 0.45 : 0.75,
      loggedSets: [],
      progressionsEarned: [],
      couponEarnedThisSession: false
    };

    prepareWarmupStep(0);
    transitionTo(STATES.WARMUP);
  }

  function switchSessionToExpress() {
    const db = global.TitanDB;
    if (!db) return;
    if (!activeSession || currentMachineState === STATES.IDLE) {
      startWorkoutSession(true);
      return;
    }
    if (activeSession.isExpress) return;

    const rotation = db.WORKOUT_ROTATIONS[activeSession.workoutKey] || db.WORKOUT_ROTATIONS.A;
    activeSession.isExpress = true;
    activeSession.mainIds = rotation.expressMain.slice();
    activeSession.cooldownIds = ['POST_03', 'POST_04'];
    activeSession.totalPlannedSets = activeSession.mainIds.length * 2;
    activeSession.exerciseIndex = Math.min(activeSession.exerciseIndex, activeSession.mainIds.length - 1);
    activeSession.setIndex = 1;

    if (global.TitanAudio) {
      global.TitanAudio.playCouponUsed();
    }

    if (currentMachineState === STATES.WARMUP) {
      completeWarmupPhase();
    } else {
      loadActiveSetScreen(activeSession.exerciseIndex, 1);
      transitionTo(STATES.ACTIVE_SET);
    }
  }

  function prepareWarmupStep(index) {
    const db = global.TitanDB;
    if (!db || !activeSession) return;

    const list = activeSession.warmupIds;
    const clampedIdx = Math.max(0, Math.min(list.length - 1, index));
    activeSession.warmupIndex = clampedIdx;

    if (warmupTimerInterval) {
      clearInterval(warmupTimerInterval);
      warmupTimerInterval = null;
    }
    activeSession.warmupRunning = false;

    const ex = db.getExerciseById(list[clampedIdx]);
    const defaultDur = ex && ex.durationSeconds ? ex.durationSeconds : 60;
    activeSession.warmupSecondsLeft = defaultDur;

    const badgeEl = document.getElementById('warmup-step-badge');
    const titleEl = document.getElementById('warmup-title');
    const equipEl = document.getElementById('warmup-equipment');
    const prescEl = document.getElementById('warmup-prescription');
    const cuesListEl = document.getElementById('warmup-cues-list');
    const timerEl = document.getElementById('warmup-timer-display');
    const toggleBtn = document.getElementById('btn-warmup-timer-toggle');
    const prevBtn = document.getElementById('btn-warmup-prev');
    const nextBtn = document.getElementById('btn-warmup-next');

    if (badgeEl) {
      badgeEl.textContent = 'CALENTAMIENTO • PASO ' + (clampedIdx + 1) + ' DE ' + list.length;
    }
    if (titleEl && ex) {
      titleEl.textContent = ex.name;
    }
    if (equipEl && ex) {
      equipEl.textContent = ex.equipment;
    }
    if (prescEl && ex) {
      prescEl.textContent = ex.tempo + ' • ' + formatLoadLabel(ex, ex.defaultWeight);
    }
    if (cuesListEl && ex) {
      cuesListEl.innerHTML = '';
      ex.cues.forEach(function (cue) {
        const li = document.createElement('li');
        li.textContent = cue;
        cuesListEl.appendChild(li);
      });
    }
    if (timerEl) {
      timerEl.textContent = formatSeconds(activeSession.warmupSecondsLeft);
    }
    if (toggleBtn) {
      toggleBtn.textContent = '▶ Iniciar Cronómetro';
    }
    if (prevBtn) {
      prevBtn.disabled = clampedIdx === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = clampedIdx >= list.length - 1;
    }
    updateTopBar();
  }

  function toggleWarmupTimer() {
    if (!activeSession) return;
    const timerEl = document.getElementById('warmup-timer-display');
    const toggleBtn = document.getElementById('btn-warmup-timer-toggle');

    if (activeSession.warmupRunning) {
      clearInterval(warmupTimerInterval);
      warmupTimerInterval = null;
      activeSession.warmupRunning = false;
      if (toggleBtn) toggleBtn.textContent = '▶ Reanudar Cronómetro';
      return;
    }

    activeSession.warmupRunning = true;
    if (toggleBtn) toggleBtn.textContent = '⏸ Pausar Cronómetro';

    warmupTimerInterval = setInterval(function () {
      if (!activeSession) return;
      activeSession.warmupSecondsLeft = Math.max(0, activeSession.warmupSecondsLeft - 1);
      if (timerEl) {
        timerEl.textContent = formatSeconds(activeSession.warmupSecondsLeft);
      }
      if (activeSession.warmupSecondsLeft <= 3 && activeSession.warmupSecondsLeft >= 0) {
        if (global.TitanAudio) {
          global.TitanAudio.playCountdownTick(activeSession.warmupSecondsLeft);
        }
      }
      if (activeSession.warmupSecondsLeft <= 0) {
        clearInterval(warmupTimerInterval);
        warmupTimerInterval = null;
        activeSession.warmupRunning = false;
        if (toggleBtn) toggleBtn.textContent = '✓ Tiempo Completado';
      }
    }, 1000);
  }

  function completeWarmupPhase() {
    if (!activeSession) return;
    if (warmupTimerInterval) {
      clearInterval(warmupTimerInterval);
      warmupTimerInterval = null;
    }
    loadActiveSetScreen(0, 1);
    transitionTo(STATES.ACTIVE_SET);
  }

  function loadActiveSetScreen(exerciseIdx, setNumber) {
    const db = global.TitanDB;
    if (!db || !activeSession) return;

    const exId = activeSession.mainIds[exerciseIdx];
    const ex = db.getExerciseById(exId);
    if (!ex) return;

    const prog = getExerciseProgress(ex.id);
    const totalSetsForEx = activeSession.isExpress ? 2 : ex.defaultSets || 3;

    activeSession.exerciseIndex = exerciseIdx;
    activeSession.setIndex = setNumber;
    activeSession.setsForCurrentExercise = totalSetsForEx;
    activeSession.currentWeight = prog.weight;
    activeSession.currentReps = prog.reps;
    activeSession.currentRpe = prog.lastRpe || 'on_point';
    activeSession.currentSetElapsed = 0;
    activeSession.couponAppliedOnSet = false;

    if (activeSetTimerInterval) {
      clearInterval(activeSetTimerInterval);
    }
    const elapsedEl = document.getElementById('active-set-elapsed');
    if (elapsedEl) {
      elapsedEl.textContent = '00:00';
    }
    activeSetTimerInterval = setInterval(function () {
      if (!activeSession || currentMachineState !== STATES.ACTIVE_SET) return;
      activeSession.currentSetElapsed += 1;
      if (elapsedEl) {
        elapsedEl.textContent = formatSeconds(activeSession.currentSetElapsed);
      }
    }, 1000);

    renderActiveSetDetails(ex);
    if (global.TitanAudio) {
      global.TitanAudio.playSetStart();
    }
  }

  function renderActiveSetDetails(ex) {
    if (!activeSession || !ex) return;

    const idxEl = document.getElementById('active-exercise-index');
    const setBadgeEl = document.getElementById('active-set-badge');
    const muscleEl = document.getElementById('active-muscle-tag');
    const nameEl = document.getElementById('active-exercise-name');
    const equipEl = document.getElementById('active-equipment-pill');
    const plateHintEl = document.getElementById('active-plate-hint');
    const tempoEl = document.getElementById('active-tempo-badge');
    const visualEl = document.getElementById('active-visual-guide');
    const cuesEl = document.getElementById('active-cues-list');
    const mistakeEl = document.getElementById('active-mistake-text');
    const couponBarEl = document.getElementById('active-coupon-bar');
    const couponTextEl = document.getElementById('active-coupon-text');
    const useCouponBtn = document.getElementById('btn-use-coupon');
    const weightValEl = document.getElementById('active-weight-value');
    const repsValEl = document.getElementById('active-reps-value');
    const rpeSelectorEl = document.getElementById('rpe-selector');

    if (idxEl) {
      idxEl.textContent =
        'EJERCICIO ' + (activeSession.exerciseIndex + 1) + ' / ' + activeSession.mainIds.length;
    }
    if (setBadgeEl) {
      setBadgeEl.textContent =
        'SERIE ' + activeSession.setIndex + ' DE ' + activeSession.setsForCurrentExercise;
    }
    if (muscleEl) {
      muscleEl.textContent = ex.muscle;
    }
    if (nameEl) {
      nameEl.textContent = ex.name;
    }
    if (equipEl) {
      equipEl.textContent = ex.equipment;
    }
    if (plateHintEl) {
      plateHintEl.textContent = formatPlateHint(ex, activeSession.currentWeight);
    }
    if (tempoEl) {
      tempoEl.textContent = 'Tempo ' + ex.tempo;
    }
    if (visualEl) {
      visualEl.innerHTML = buildBiomechanicalSvg(ex.svgType);
    }
    if (cuesEl) {
      cuesEl.innerHTML = '';
      ex.cues.forEach(function (cue) {
        const li = document.createElement('li');
        li.textContent = cue;
        cuesEl.appendChild(li);
      });
    }
    if (mistakeEl) {
      mistakeEl.textContent = '⚠️ Evita: ' + ex.commonMistake;
    }

    if (couponBarEl) {
      if (appState.coupons > 0 && !activeSession.couponAppliedOnSet) {
        couponBarEl.hidden = false;
        couponBarEl.style.display = '';
        if (couponTextEl) {
          couponTextEl.textContent =
            '🎟️ ' + appState.coupons + ' cupón(es): Canjea -2 reps o +15s descanso sin culpa';
        }
        if (useCouponBtn) {
          useCouponBtn.disabled = false;
        }
      } else if (activeSession.couponAppliedOnSet) {
        couponBarEl.hidden = false;
        couponBarEl.style.display = '';
        if (couponTextEl) {
          couponTextEl.textContent = '✓ Cupón Zero-Guilt activo: -2 reps y +15s descanso aplicados';
        }
        if (useCouponBtn) {
          useCouponBtn.disabled = true;
        }
      } else {
        couponBarEl.hidden = true;
        couponBarEl.style.display = 'none';
      }
    }

    if (weightValEl) {
      if (ex.unit === 'fase') {
        weightValEl.textContent = 'Fase ' + Math.round(activeSession.currentWeight);
      } else if (ex.unit === 'bw' && activeSession.currentWeight === 0) {
        weightValEl.textContent = 'BW';
      } else {
        weightValEl.textContent = Number(activeSession.currentWeight).toFixed(1) + ' ' + ex.unit;
      }
    }
    if (repsValEl) {
      repsValEl.textContent = String(activeSession.currentReps);
    }

    if (rpeSelectorEl) {
      const btns = rpeSelectorEl.querySelectorAll('.rpe-btn');
      btns.forEach(function (btn) {
        const rpe = btn.getAttribute('data-rpe');
        btn.classList.toggle('active', rpe === activeSession.currentRpe);
      });
    }
  }

  function adjustActiveWeight(deltaDirection) {
    const db = global.TitanDB;
    if (!db || !activeSession) return;
    const ex = db.getExerciseById(activeSession.mainIds[activeSession.exerciseIndex]);
    if (!ex) return;

    if (ex.pulleyRatio) {
      const currentPlate = db.getPlateForEffectiveKg(activeSession.currentWeight, ex.pulleyRatio);
      const nextPlate = Math.max(1, Math.min(10, currentPlate + deltaDirection));
      activeSession.currentWeight = db.getEffectiveWeightKg(nextPlate, ex.pulleyRatio);
    } else if (ex.unit === 'fase') {
      const nextPhase = Math.max(0, Math.min(4, Math.round(activeSession.currentWeight) + deltaDirection));
      activeSession.currentWeight = nextPhase;
    } else if (ex.equipment.indexOf('8lb') !== -1) {
      activeSession.currentWeight = Math.max(0, Number((activeSession.currentWeight + deltaDirection * 1.8).toFixed(1)));
    } else {
      const step = ex.equipment.indexOf('Barra recta') !== -1 ? 2.5 : 1.0;
      activeSession.currentWeight = Math.max(0, Number((activeSession.currentWeight + deltaDirection * step).toFixed(1)));
    }

    renderActiveSetDetails(ex);
  }

  function adjustActiveReps(delta) {
    const db = global.TitanDB;
    if (!db || !activeSession) return;
    const ex = db.getExerciseById(activeSession.mainIds[activeSession.exerciseIndex]);
    if (!ex) return;

    activeSession.currentReps = Math.max(1, Math.min(50, activeSession.currentReps + delta));
    renderActiveSetDetails(ex);
  }

  function swapActiveExercise() {
    const db = global.TitanDB;
    if (!db || !activeSession) return;
    const currentId = activeSession.mainIds[activeSession.exerciseIndex];
    const currentEx = db.getExerciseById(currentId);
    if (!currentEx) return;

    const pool =
      currentEx.alternatives && currentEx.alternatives.length > 0
        ? currentEx.alternatives
        : db
            .getExercisesByCategory(currentEx.category)
            .map(function (item) {
              return item.id;
            })
            .filter(function (id) {
              return id !== currentId;
            });

    if (!pool.length) return;
    const replacementId = pool[0];
    activeSession.mainIds[activeSession.exerciseIndex] = replacementId;
    loadActiveSetScreen(activeSession.exerciseIndex, activeSession.setIndex);
  }

  function applyIntrinsicCoupon() {
    const db = global.TitanDB;
    if (!db || !activeSession) return;
    if (appState.coupons <= 0 || activeSession.couponAppliedOnSet) return;

    appState.coupons -= 1;
    activeSession.couponAppliedOnSet = true;
    activeSession.currentReps = Math.max(3, activeSession.currentReps - 2);
    activeSession.bonusRestSeconds += 15;
    saveState();

    if (global.TitanAudio) {
      global.TitanAudio.playCouponUsed();
    }

    const ex = db.getExerciseById(activeSession.mainIds[activeSession.exerciseIndex]);
    renderActiveSetDetails(ex);
  }

  function evaluateProgressiveOverload(ex) {
    const db = global.TitanDB;
    if (!db || !ex) return '';

    const prog = getExerciseProgress(ex.id);
    const prevWeight = prog.weight;
    const prevReps = prog.reps;

    prog.weight = activeSession.currentWeight;
    prog.reps = activeSession.currentReps;
    prog.lastRpe = activeSession.currentRpe;

    const topReps = ex.maxReps || ex.defaultReps || 12;
    const rpeQualifies =
      activeSession.currentRpe === 'easy' || activeSession.currentRpe === 'on_point';

    if (activeSession.currentReps >= topReps && rpeQualifies) {
      prog.consecutiveTopHits = (prog.consecutiveTopHits || 0) + 1;
    } else if (activeSession.currentRpe === 'limit') {
      prog.consecutiveTopHits = 0;
    }

    let alertMsg = '';

    if (prog.consecutiveTopHits >= 2) {
      prog.consecutiveTopHits = 0;
      if (ex.pulleyRatio) {
        const curPlate = db.getPlateForEffectiveKg(prog.weight, ex.pulleyRatio);
        if (curPlate < 10) {
          const nextPlate = curPlate + 1;
          prog.weight = db.getEffectiveWeightKg(nextPlate, ex.pulleyRatio);
          prog.reps = ex.minReps || ex.defaultReps;
          alertMsg =
            '🚀 Sobrecarga Progresiva: ' +
            ex.name +
            ' sube a Placa #' +
            nextPlate +
            ' (' +
            prog.weight.toFixed(1) +
            ' kg)';
        } else {
          prog.reps = topReps + 2;
          alertMsg = '🚀 Sobrecarga Progresiva: ' + ex.name + ' promueve a ' + prog.reps + ' reps';
        }
      } else if (ex.unit === 'fase') {
        const nextPhase = Math.min(4, Math.round(prog.weight) + 1);
        prog.weight = nextPhase;
        appState.calisthenicsPhase = Math.max(appState.calisthenicsPhase || 1, nextPhase);
        alertMsg =
          '🚀 Desbloqueo Calistenia TS-900: ' + ex.name + ' avanza a Fase ' + nextPhase;
      } else if (ex.unit === 'kg') {
        const isDumbbellCapped =
          ex.equipment.indexOf('mancuernas ajustables') !== -1 && prog.weight >= 10;
        if (isDumbbellCapped) {
          prog.reps = topReps + 2;
          alertMsg =
            '🚀 Tope 10kg alcanzado en ' +
            ex.name +
            ': promueve a ' +
            prog.reps +
            ' reps con pausa isométrica 2s';
        } else {
          const step = ex.equipment.indexOf('Barra recta') !== -1 ? 2.5 : 1.0;
          prog.weight = Number((prog.weight + step).toFixed(1));
          prog.reps = ex.minReps || ex.defaultReps;
          alertMsg =
            '🚀 Sobrecarga Progresiva: ' +
            ex.name +
            ' sube a ' +
            prog.weight.toFixed(1) +
            ' kg';
        }
      } else {
        prog.reps = prevReps + 2;
        alertMsg =
          '🚀 Sobrecarga Progresiva: ' + ex.name + ' sube a ' + prog.reps + ' repeticiones';
      }
    } else if (activeSession.currentRpe === 'easy' && prog.reps < topReps) {
      prog.reps = Math.min(topReps, prevReps + 1);
      alertMsg = '📈 Ajuste predictivo: ' + ex.name + ' → ' + prog.reps + ' reps objetivo';
    }

    if (alertMsg) {
      prog.lastPromotionNote = alertMsg;
      activeSession.progressionsEarned.push(alertMsg);
    }

    saveState();
    return alertMsg;
  }

  function confirmActiveSet() {
    const db = global.TitanDB;
    if (!db || !activeSession) return;

    if (activeSetTimerInterval) {
      clearInterval(activeSetTimerInterval);
      activeSetTimerInterval = null;
    }

    const exId = activeSession.mainIds[activeSession.exerciseIndex];
    const ex = db.getExerciseById(exId);
    if (!ex) return;

    const effectiveLoadForTonnage =
      ex.unit === 'kg'
        ? activeSession.currentWeight
        : ex.unit === 'fase' || ex.unit === 'bw'
        ? 45
        : 0;

    activeSession.tonnageKg += Math.round(effectiveLoadForTonnage * activeSession.currentReps);
    activeSession.completedSetsCount += 1;

    activeSession.loggedSets.push({
      exerciseId: ex.id,
      exerciseName: ex.name,
      setNumber: activeSession.setIndex,
      weight: activeSession.currentWeight,
      reps: activeSession.currentReps,
      rpe: activeSession.currentRpe,
      elapsedSeconds: activeSession.currentSetElapsed
    });

    const isLastSetOfExercise =
      activeSession.setIndex >= activeSession.setsForCurrentExercise;
    const isLastExercise =
      activeSession.exerciseIndex >= activeSession.mainIds.length - 1;

    let progressionMsg = '';
    if (isLastSetOfExercise) {
      progressionMsg = evaluateProgressiveOverload(ex);
    } else {
      const prog = getExerciseProgress(ex.id);
      prog.weight = activeSession.currentWeight;
      prog.reps = activeSession.currentReps;
      prog.lastRpe = activeSession.currentRpe;
      saveState();
    }

    activeSession.lastProgressionMessage = progressionMsg;

    if (isLastSetOfExercise && isLastExercise) {
      startCooldownPhase();
      return;
    }

    const baseRest = activeSession.isExpress ? 60 : ex.restSeconds || 90;
    const totalRest = baseRest + (activeSession.bonusRestSeconds || 0);
    activeSession.bonusRestSeconds = 0;

    startRestPhase(totalRest, isLastSetOfExercise);
  }

  function startRestPhase(durationSeconds, advanceToNextExercise) {
    const db = global.TitanDB;
    if (!db || !activeSession) return;

    activeSession.advanceToNextExerciseAfterRest = Boolean(advanceToNextExercise);
    activeSession.restSecondsTotal = Math.max(15, durationSeconds);
    activeSession.restSecondsRemaining = activeSession.restSecondsTotal;

    const nextExIndex = advanceToNextExercise
      ? activeSession.exerciseIndex + 1
      : activeSession.exerciseIndex;
    const nextSetNum = advanceToNextExercise ? 1 : activeSession.setIndex + 1;
    const nextEx = db.getExerciseById(activeSession.mainIds[nextExIndex]);
    const nextProg = nextEx ? getExerciseProgress(nextEx.id) : null;

    const nextTitleEl = document.getElementById('rest-next-title');
    const nextLoadEl = document.getElementById('rest-next-load');
    const alertEl = document.getElementById('rest-progression-alert');
    const statusLabelEl = document.getElementById('rest-status-label');

    if (nextTitleEl && nextEx) {
      nextTitleEl.textContent =
        nextEx.name + ' (Serie ' + nextSetNum + ')';
    }
    if (nextLoadEl && nextEx && nextProg) {
      nextLoadEl.textContent =
        nextEx.equipment +
        ' • ' +
        formatLoadLabel(nextEx, nextProg.weight) +
        ' × ' +
        nextProg.reps +
        ' reps';
    }
    if (alertEl) {
      if (activeSession.lastProgressionMessage) {
        alertEl.textContent = activeSession.lastProgressionMessage;
        alertEl.hidden = false;
        alertEl.style.display = '';
      } else {
        alertEl.textContent = 'Respira nasal 4s-6s y recupera ATP-PCr';
        alertEl.hidden = false;
        alertEl.style.display = '';
      }
    }
    if (statusLabelEl) {
      statusLabelEl.textContent = 'RECUPERACIÓN ACTIVA';
    }

    updateRestRingUI();
    transitionTo(STATES.REST_TIMER);

    if (restTimerInterval) {
      clearInterval(restTimerInterval);
    }
    restTimerInterval = setInterval(function () {
      if (!activeSession || currentMachineState !== STATES.REST_TIMER) return;
      activeSession.restSecondsRemaining = Math.max(0, activeSession.restSecondsRemaining - 1);
      updateRestRingUI();

      if (
        activeSession.restSecondsRemaining <= 3 &&
        activeSession.restSecondsRemaining >= 0
      ) {
        if (global.TitanAudio) {
          global.TitanAudio.playCountdownTick(activeSession.restSecondsRemaining);
        }
      }

      if (activeSession.restSecondsRemaining <= 0) {
        clearInterval(restTimerInterval);
        restTimerInterval = null;
        finishRestPhase();
      }
    }, 1000);
  }

  function updateRestRingUI() {
    if (!activeSession) return;
    const rem = activeSession.restSecondsRemaining;
    const total = Math.max(1, activeSession.restSecondsTotal);
    const fraction = Math.max(0, Math.min(1, rem / total));
    const offset = Number((RING_CIRCUMFERENCE * (1 - fraction)).toFixed(2));

    const svgRing = document.getElementById('rest-svg-ring');
    const ringTrack = document.getElementById('rest-ring-track');
    const ringProgress = document.getElementById('rest-ring-progress');
    const timeEl = document.getElementById('rest-time-remaining');
    const statusEl = document.getElementById('rest-status-label');

    if (svgRing) {
      svgRing.setAttribute('data-urgent', rem <= 5 ? 'true' : 'false');
    }
    if (ringTrack) {
      ringTrack.setAttribute('r', '110');
    }
    if (ringProgress) {
      ringProgress.setAttribute('stroke-dasharray', String(RING_CIRCUMFERENCE));
      ringProgress.setAttribute('stroke-dashoffset', String(offset));
    }
    if (timeEl) {
      timeEl.textContent = formatSeconds(rem);
    }
    if (statusEl) {
      statusEl.textContent = rem <= 3 ? '¡A LA CARGA!' : 'RECUPERACIÓN ATP';
    }
  }

  function adjustRestTimer(deltaSeconds) {
    if (!activeSession || currentMachineState !== STATES.REST_TIMER) return;
    activeSession.restSecondsRemaining = Math.max(
      0,
      activeSession.restSecondsRemaining + deltaSeconds
    );
    activeSession.restSecondsTotal = Math.max(
      activeSession.restSecondsTotal,
      activeSession.restSecondsRemaining
    );
    updateRestRingUI();
    if (activeSession.restSecondsRemaining <= 0) {
      finishRestPhase();
    }
  }

  function finishRestPhase() {
    if (!activeSession) return;
    if (restTimerInterval) {
      clearInterval(restTimerInterval);
      restTimerInterval = null;
    }

    if (activeSession.advanceToNextExerciseAfterRest) {
      loadActiveSetScreen(activeSession.exerciseIndex + 1, 1);
    } else {
      loadActiveSetScreen(activeSession.exerciseIndex, activeSession.setIndex + 1);
    }
    transitionTo(STATES.ACTIVE_SET);
  }

  function startCooldownPhase() {
    const db = global.TitanDB;
    if (!db || !activeSession) return;

    stopAllTimers();
    const badgeEl = document.getElementById('cooldown-step-badge');
    const titleEl = document.getElementById('cooldown-title');
    const subtitleEl = document.getElementById('cooldown-subtitle');
    const checklistEl = document.getElementById('cooldown-checklist');
    const timerEl = document.getElementById('cooldown-timer-display');
    const toggleBtn = document.getElementById('btn-cooldown-timer-toggle');

    if (badgeEl) {
      badgeEl.textContent = 'FASE FINAL • DESCOMPRESIÓN ESPINAL';
    }
    if (titleEl) {
      titleEl.textContent = 'Enfriamiento & Higiene Postural';
    }
    if (subtitleEl) {
      subtitleEl.textContent =
        'Marca cada hito de descompresión en Training Station 900 y Mat gris';
    }
    if (timerEl) {
      timerEl.textContent = formatSeconds(activeSession.cooldownSecondsLeft);
    }
    if (toggleBtn) {
      toggleBtn.textContent = '▶ Iniciar Reloj de Enfriamiento';
    }

    if (checklistEl) {
      checklistEl.innerHTML = '';
      activeSession.cooldownIds.forEach(function (id) {
        const ex = db.getExerciseById(id);
        if (!ex) return;
        const li = document.createElement('li');
        li.className = 'cooldown-check-row';
        li.innerHTML =
          '<label class="cooldown-check-item">' +
          '<input type="checkbox" data-cooldown-id="' +
          ex.id +
          '" />' +
          '<div class="cooldown-check-text">' +
          '<strong>' +
          ex.name +
          '</strong>' +
          '<span> ' +
          ex.equipment +
          ' • ' +
          ex.tempo +
          '</span>' +
          '</div>' +
          '</label>';
        checklistEl.appendChild(li);
      });
    }

    transitionTo(STATES.COOLDOWN);
  }

  function toggleCooldownTimer() {
    if (!activeSession) return;
    const timerEl = document.getElementById('cooldown-timer-display');
    const toggleBtn = document.getElementById('btn-cooldown-timer-toggle');

    if (activeSession.cooldownRunning) {
      clearInterval(cooldownTimerInterval);
      cooldownTimerInterval = null;
      activeSession.cooldownRunning = false;
      if (toggleBtn) toggleBtn.textContent = '▶ Reanudar Reloj';
      return;
    }

    activeSession.cooldownRunning = true;
    if (toggleBtn) toggleBtn.textContent = '⏸ Pausar Reloj';

    cooldownTimerInterval = setInterval(function () {
      if (!activeSession) return;
      activeSession.cooldownSecondsLeft = Math.max(0, activeSession.cooldownSecondsLeft - 1);
      if (timerEl) {
        timerEl.textContent = formatSeconds(activeSession.cooldownSecondsLeft);
      }
      if (activeSession.cooldownSecondsLeft <= 0) {
        clearInterval(cooldownTimerInterval);
        cooldownTimerInterval = null;
        activeSession.cooldownRunning = false;
        if (toggleBtn) toggleBtn.textContent = '✓ Enfriamiento Listo';
      }
    }, 1000);
  }

  function finishWorkoutToSummary() {
    const db = global.TitanDB;
    if (!db || !activeSession) return;

    stopAllTimers();

    const durationMins = Math.max(
      1,
      Math.round((Date.now() - activeSession.startedAt) / 60000)
    );

    appState.totalSessions = (appState.totalSessions || 0) + 1;
    appState.streakCount = (appState.streakCount || 0) + 1;
    appState.lastSessionDate = getTodayIso();

    const nextKey = db.getNextRotationKey(activeSession.workoutKey);
    appState.nextWorkout = nextKey;
    appState.selectedWorkout = nextKey;

    if (appState.streakCount % 2 === 0) {
      appState.coupons = (appState.coupons || 0) + 1;
      activeSession.couponEarnedThisSession = true;
    }

    appState.history.unshift({
      date: getTodayIso(),
      workoutKey: activeSession.workoutKey,
      isExpress: activeSession.isExpress,
      durationMins: durationMins,
      tonnageKg: activeSession.tonnageKg,
      setsCompleted: activeSession.completedSetsCount,
      distanceKm: activeSession.cardioDistanceKm,
      progressions: activeSession.progressionsEarned.slice()
    });
    if (appState.history.length > 60) {
      appState.history.length = 60;
    }

    saveState();

    if (global.TitanAudio) {
      global.TitanAudio.playVictoryChord();
    }

    const titleEl = document.getElementById('summary-title');
    const subEl = document.getElementById('summary-subtitle');
    const modeBadgeEl = document.getElementById('summary-mode-badge');
    const tonnageEl = document.getElementById('summary-tonnage');
    const durEl = document.getElementById('summary-duration');
    const setsEl = document.getElementById('summary-sets-completed');
    const distEl = document.getElementById('summary-distance');
    const progListEl = document.getElementById('summary-progressions-list');
    const rewardCardEl = document.getElementById('summary-reward-card');
    const couponEarnedEl = document.getElementById('summary-coupon-earned');

    if (titleEl) {
      titleEl.textContent = '¡Sesión ' + activeSession.workoutKey + ' Completada!';
    }
    if (subEl) {
      subEl.textContent =
        'Cola Zero-Guilt actualizada → Próxima sesión: Rutina ' + appState.nextWorkout;
    }
    if (modeBadgeEl) {
      modeBadgeEl.textContent = activeSession.isExpress
        ? '⚡ MODO EXPRESS 20 MIN (100% CRÉDITO SEMANAL)'
        : '🔥 SESIÓN ESTÁNDAR COMPLETA';
    }
    if (tonnageEl) {
      tonnageEl.textContent = activeSession.tonnageKg.toLocaleString();
    }
    if (durEl) {
      durEl.textContent = durationMins + ' min';
    }
    if (setsEl) {
      setsEl.textContent = String(activeSession.completedSetsCount);
    }
    if (distEl) {
      distEl.textContent = activeSession.cardioDistanceKm.toFixed(2) + ' km';
    }

    if (progListEl) {
      progListEl.innerHTML = '';
      if (activeSession.progressionsEarned.length > 0) {
        activeSession.progressionsEarned.forEach(function (msg) {
          const li = document.createElement('li');
          li.textContent = msg;
          progListEl.appendChild(li);
        });
      } else {
        const li = document.createElement('li');
        li.textContent =
          '✓ Cargas consolidadas con técnica limpia. Mantén RPE <= En el Punto en la siguiente sesión para promover placa/carga.';
        progListEl.appendChild(li);
      }
    }

    if (rewardCardEl && couponEarnedEl) {
      rewardCardEl.style.display = '';
      if (activeSession.couponEarnedThisSession) {
        couponEarnedEl.textContent =
          '🎟️ +1 Cupón Intrínseco desbloqueado por racha (' +
          appState.coupons +
          ' disponibles)';
      } else {
        couponEarnedEl.textContent =
          '🔥 Racha activa de ' +
          appState.streakCount +
          ' sesiones • Cupones disponibles: ' +
          appState.coupons;
      }
    }

    transitionTo(STATES.PEAK_END_SUMMARY);
  }

  function renderPlateCalcModal() {
    const db = global.TitanDB;
    const container = document.getElementById('plate-calc-content');
    if (!db || !container) return;

    let html =
      '<div class="plate-calc-section">' +
      '<h4>Tabla Real de Placas — Multifuerza Gold\'s Gym (12.5 lb / 5.67 kg c/u)</h4>' +
      '<div class="plate-table-wrapper">' +
      '<table class="plate-table">' +
      '<thead><tr><th>Placa</th><th>Nominal</th><th>Polea 1:1</th><th>Press 1.5:1</th></tr></thead>' +
      '<tbody>';

    db.GOLD_GYM_PLATES.forEach(function (row) {
      html +=
        '<tr>' +
        '<td><strong>#' +
        row.plate +
        '</strong></td>' +
        '<td>' +
        row.nominalLb +
        ' lb</td>' +
        '<td>' +
        row.effectiveKg.high_pulley.toFixed(1) +
        ' kg</td>' +
        '<td><strong>' +
        row.effectiveKg.chest_press.toFixed(1) +
        ' kg</strong></td>' +
        '</tr>';
    });

    html +=
      '</tbody></table></div></div>' +
      '<div class="plate-calc-section">' +
      '<h4>Progresión Calistenia Sin Bandas — Training Station 900</h4>' +
      '<div class="calisthenics-phases-list">';

    db.CALISTHENICS_PHASES.forEach(function (p) {
      const isCurrent = p.phase === (appState.calisthenicsPhase || 1);
      html +=
        '<div class="phase-card' +
        (isCurrent ? ' active-phase' : '') +
        '">' +
        '<div class="phase-title">' +
        p.name +
        (isCurrent ? ' • [TU FASE ACTUAL]' : '') +
        '</div>' +
        '<div class="phase-detail"><strong>Tracción:</strong> ' +
        p.pullTarget +
        '</div>' +
        '<div class="phase-detail"><strong>Empuje:</strong> ' +
        p.pushTarget +
        '</div>' +
        '</div>';
    });

    html += '</div></div>';
    container.innerHTML = html;
  }

  function renderCatalogModal(categoryFilter) {
    const db = global.TitanDB;
    const container = document.getElementById('catalog-list-content');
    if (!db || !container) return;

    const filter = categoryFilter || 'all';
    const buttons = document.querySelectorAll('.catalog-filter-btn');
    buttons.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-category') === filter);
    });

    const items = db.getExercisesByCategory(filter);
    container.innerHTML = '';

    items.forEach(function (ex) {
      const prog = getExerciseProgress(ex.id);
      const card = document.createElement('div');
      card.className = 'catalog-exercise-card';
      card.innerHTML =
        '<div class="catalog-card-header">' +
        '<span class="catalog-id-pill">' +
        ex.id +
        '</span>' +
        '<strong>' +
        ex.name +
        '</strong>' +
        '</div>' +
        '<div class="catalog-card-meta">' +
        ex.muscle +
        ' • ' +
        ex.equipment +
        '</div>' +
        '<div class="catalog-card-prescription">' +
        'Actual: ' +
        formatLoadLabel(ex, prog.weight) +
        ' × ' +
        prog.reps +
        ' reps • Tempo ' +
        ex.tempo +
        '</div>' +
        '<div class="catalog-card-mistake">⚠️ ' +
        ex.commonMistake +
        '</div>';
      container.appendChild(card);
    });
  }

  function syncDailyHabitsUI() {
    const today = getTodayIso();
    const habits = appState.habitsByDate[today] || {
      water: false,
      fiber: false,
      nosoda: false
    };

    const chkWater = document.getElementById('chk-water');
    const chkFiber = document.getElementById('chk-fiber');
    const chkNosoda = document.getElementById('chk-nosoda');

    if (chkWater) chkWater.checked = Boolean(habits.water);
    if (chkFiber) chkFiber.checked = Boolean(habits.fiber);
    if (chkNosoda) chkNosoda.checked = Boolean(habits.nosoda);
  }

  function updateDailyHabit() {
    const today = getTodayIso();
    const chkWater = document.getElementById('chk-water');
    const chkFiber = document.getElementById('chk-fiber');
    const chkNosoda = document.getElementById('chk-nosoda');

    appState.habitsByDate[today] = {
      water: chkWater ? chkWater.checked : false,
      fiber: chkFiber ? chkFiber.checked : false,
      nosoda: chkNosoda ? chkNosoda.checked : false
    };
    saveState();
  }

  function exportBackupJson() {
    try {
      const payload = JSON.stringify(appState, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'titan-home-gym-backup-' + getTodayIso() + '.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (_) {}
  }

  function importBackupJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (evt) {
      try {
        const parsed = JSON.parse(String(evt.target.result || '{}'));
        if (parsed && typeof parsed === 'object' && parsed.nextWorkout) {
          appState = Object.assign(createDefaultState(), parsed);
          saveState();
          syncDailyHabitsUI();
          renderIdleScreen();
        }
      } catch (_) {}
    };
    reader.readAsText(file);
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('open');
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('open');
    }
  }

  function bindEvents() {
    const soundBtn = document.getElementById('btn-sound-toggle');
    if (soundBtn) {
      soundBtn.addEventListener('click', function () {
        if (!global.TitanAudio) return;
        const next = !global.TitanAudio.isEnabled();
        global.TitanAudio.setEnabled(next);
        if (next) {
          global.TitanAudio.playSetStart();
        }
        updateTopBar();
      });
    }

    const emergencyExpressBtn = document.getElementById('btn-emergency-express');
    if (emergencyExpressBtn) {
      emergencyExpressBtn.addEventListener('click', function () {
        switchSessionToExpress();
      });
    }

    const selectorEl = document.getElementById('workout-selector');
    if (selectorEl) {
      selectorEl.addEventListener('click', function (evt) {
        const tab = evt.target.closest('.workout-tab');
        if (!tab) return;
        const key = tab.getAttribute('data-workout');
        if (key) {
          appState.selectedWorkout = key;
          renderIdleScreen();
          updateTopBar();
        }
      });
    }

    const startWorkoutBtn = document.getElementById('btn-start-workout');
    if (startWorkoutBtn) {
      startWorkoutBtn.addEventListener('click', function () {
        startWorkoutSession(false);
      });
    }

    const startExpressBtn = document.getElementById('btn-start-express');
    if (startExpressBtn) {
      startExpressBtn.addEventListener('click', function () {
        startWorkoutSession(true);
      });
    }

    const openPlateBtn = document.getElementById('btn-open-plate-calc');
    if (openPlateBtn) {
      openPlateBtn.addEventListener('click', function () {
        renderPlateCalcModal();
        openModal('modal-plate-calc');
      });
    }

    const openCatalogBtn = document.getElementById('btn-open-catalog');
    if (openCatalogBtn) {
      openCatalogBtn.addEventListener('click', function () {
        renderCatalogModal('all');
        openModal('modal-catalog');
      });
    }

    const openDataBtn = document.getElementById('btn-open-data');
    if (openDataBtn) {
      openDataBtn.addEventListener('click', function () {
        syncDailyHabitsUI();
        openModal('modal-data');
      });
    }

    const warmupToggleBtn = document.getElementById('btn-warmup-timer-toggle');
    if (warmupToggleBtn) {
      warmupToggleBtn.addEventListener('click', toggleWarmupTimer);
    }

    const warmupPrevBtn = document.getElementById('btn-warmup-prev');
    if (warmupPrevBtn) {
      warmupPrevBtn.addEventListener('click', function () {
        if (activeSession && activeSession.warmupIndex > 0) {
          prepareWarmupStep(activeSession.warmupIndex - 1);
        }
      });
    }

    const warmupNextBtn = document.getElementById('btn-warmup-next');
    if (warmupNextBtn) {
      warmupNextBtn.addEventListener('click', function () {
        if (
          activeSession &&
          activeSession.warmupIndex < activeSession.warmupIds.length - 1
        ) {
          prepareWarmupStep(activeSession.warmupIndex + 1);
        } else {
          completeWarmupPhase();
        }
      });
    }

    const warmupCompleteBtn = document.getElementById('btn-warmup-complete');
    if (warmupCompleteBtn) {
      warmupCompleteBtn.addEventListener('click', completeWarmupPhase);
    }

    const weightMinusBtn = document.getElementById('btn-weight-minus');
    if (weightMinusBtn) {
      weightMinusBtn.addEventListener('click', function () {
        adjustActiveWeight(-1);
      });
    }

    const weightPlusBtn = document.getElementById('btn-weight-plus');
    if (weightPlusBtn) {
      weightPlusBtn.addEventListener('click', function () {
        adjustActiveWeight(1);
      });
    }

    const repsMinusBtn = document.getElementById('btn-reps-minus');
    if (repsMinusBtn) {
      repsMinusBtn.addEventListener('click', function () {
        adjustActiveReps(-1);
      });
    }

    const repsPlusBtn = document.getElementById('btn-reps-plus');
    if (repsPlusBtn) {
      repsPlusBtn.addEventListener('click', function () {
        adjustActiveReps(1);
      });
    }

    const rpeSelectorEl = document.getElementById('rpe-selector');
    if (rpeSelectorEl) {
      rpeSelectorEl.addEventListener('click', function (evt) {
        const btn = evt.target.closest('.rpe-btn');
        if (!btn || !activeSession) return;
        const rpe = btn.getAttribute('data-rpe');
        if (rpe) {
          activeSession.currentRpe = rpe;
          const allBtns = rpeSelectorEl.querySelectorAll('.rpe-btn');
          allBtns.forEach(function (b) {
            b.classList.toggle('active', b.getAttribute('data-rpe') === rpe);
          });
        }
      });
    }

    const swapBtn = document.getElementById('btn-swap-exercise');
    if (swapBtn) {
      swapBtn.addEventListener('click', swapActiveExercise);
    }

    const useCouponBtn = document.getElementById('btn-use-coupon');
    if (useCouponBtn) {
      useCouponBtn.addEventListener('click', applyIntrinsicCoupon);
    }

    const confirmSetBtn = document.getElementById('btn-confirm-set');
    if (confirmSetBtn) {
      confirmSetBtn.addEventListener('click', confirmActiveSet);
    }

    const restMinusBtn = document.getElementById('btn-rest-minus-15');
    if (restMinusBtn) {
      restMinusBtn.addEventListener('click', function () {
        adjustRestTimer(-15);
      });
    }

    const restPlusBtn = document.getElementById('btn-rest-plus-15');
    if (restPlusBtn) {
      restPlusBtn.addEventListener('click', function () {
        adjustRestTimer(15);
      });
    }

    const restSkipBtn = document.getElementById('btn-rest-skip');
    if (restSkipBtn) {
      restSkipBtn.addEventListener('click', finishRestPhase);
    }

    const cooldownToggleBtn = document.getElementById('btn-cooldown-timer-toggle');
    if (cooldownToggleBtn) {
      cooldownToggleBtn.addEventListener('click', toggleCooldownTimer);
    }

    const finishCooldownBtn = document.getElementById('btn-finish-cooldown');
    if (finishCooldownBtn) {
      finishCooldownBtn.addEventListener('click', finishWorkoutToSummary);
    }

    const summaryExportBtn = document.getElementById('btn-summary-export');
    if (summaryExportBtn) {
      summaryExportBtn.addEventListener('click', exportBackupJson);
    }

    const summaryDoneBtn = document.getElementById('btn-summary-done');
    if (summaryDoneBtn) {
      summaryDoneBtn.addEventListener('click', function () {
        activeSession = null;
        transitionTo(STATES.IDLE);
      });
    }

    const exportJsonBtn = document.getElementById('btn-export-json');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', exportBackupJson);
    }

    const importJsonInput = document.getElementById('input-import-json');
    if (importJsonInput) {
      importJsonInput.addEventListener('change', function (evt) {
        const file = evt.target.files && evt.target.files[0];
        if (file) {
          importBackupJson(file);
        }
      });
    }

    const resetDataBtn = document.getElementById('btn-reset-data');
    if (resetDataBtn) {
      resetDataBtn.addEventListener('click', function () {
        appState = createDefaultState();
        saveState();
        syncDailyHabitsUI();
        renderIdleScreen();
        closeModal('modal-data');
      });
    }

    ['chk-water', 'chk-fiber', 'chk-nosoda'].forEach(function (chkId) {
      const el = document.getElementById(chkId);
      if (el) {
        el.addEventListener('change', updateDailyHabit);
      }
    });

    const catalogModal = document.getElementById('modal-catalog');
    if (catalogModal) {
      catalogModal.addEventListener('click', function (evt) {
        const filterBtn = evt.target.closest('.catalog-filter-btn');
        if (filterBtn) {
          renderCatalogModal(filterBtn.getAttribute('data-category'));
        }
      });
    }

    const closeBtns = document.querySelectorAll('.btn-close-modal');
    closeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetModalId = btn.getAttribute('data-close-modal');
        if (targetModalId) {
          closeModal(targetModalId);
        } else {
          const parentModal = btn.closest('.modal-overlay');
          if (parentModal && parentModal.id) {
            closeModal(parentModal.id);
          }
        }
      });
    });

    const overlays = document.querySelectorAll('.modal-overlay');
    overlays.forEach(function (overlay) {
      overlay.addEventListener('click', function (evt) {
        if (evt.target === overlay && overlay.id) {
          closeModal(overlay.id);
        }
      });
    });

    document.addEventListener('visibilitychange', function () {
      if (
        document.visibilityState === 'visible' &&
        currentMachineState !== STATES.IDLE
      ) {
        requestWakeLock();
      }
    });
  }

  function registerServiceWorker() {
    if (
      global.navigator &&
      'serviceWorker' in global.navigator &&
      (global.location.protocol === 'https:' ||
        global.location.hostname === 'localhost' ||
        global.location.hostname === '127.0.0.1')
    ) {
      global.navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  function init() {
    loadState();
    bindEvents();
    syncDailyHabitsUI();
    renderPlateCalcModal();
    renderCatalogModal('all');
    transitionTo(STATES.IDLE);
    registerServiceWorker();
  }

  if (global.document) {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  global.TitanApp = {
    STATES: STATES,
    init: init,
    startWorkoutSession: startWorkoutSession,
    switchSessionToExpress: switchSessionToExpress,
    exportBackupJson: exportBackupJson,
    getState: function () {
      return appState;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
