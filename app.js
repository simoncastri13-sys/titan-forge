(function (global) {
  'use strict';

  const PACE_SECONDS = {
    rapido: 2.5,
    medio: 4.0,
    lento: 6.0
  };

  const FATIGUE_FACTORS = [0, 0.05, 0.12];
  const UNILATERAL_SWITCH_SECONDS = 8;

  const MONTH_NAMES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre'
  ];

  let settings = null;
  let progressState = null;
  let wallet = null;
  let historyList = [];
  let allHabitsMap = {};
  let customExercisesMap = {};
  let alayaPlan = null;

  let currentTab = 'rutina';
  let calendarCursor = { year: new Date().getFullYear(), month: new Date().getMonth() };
  let selectedCalendarDate = toLocalDateIso(new Date());
  let selectedAlayaGroup = 'todos';
  let selectedBankCategory = 'todos';
  let bankSearchQuery = '';
  let pendingBankMediaFile = null;
  let selectedRoomCircuitOverride = null;

  let undoActionFn = null;
  let undoTimeoutId = null;

  const objectUrlBuckets = {
    player: [],
    transition: [],
    bankList: [],
    bankForm: []
  };

  let activeWorkout = null;
  let playerTickInterval = null;
  let transitionTimerInterval = null;
  let treadmillFlashTimeout = null;

  function byId(id) {
    return document.getElementById(id);
  }

  function toLocalDateIso(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function parseIsoLocal(isoStr) {
    if (!isoStr || typeof isoStr !== 'string') return new Date();
    const parts = isoStr.split('-');
    if (parts.length !== 3) return new Date();
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function formatFriendlyDate(isoStr) {
    const d = parseIsoLocal(isoStr);
    const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    return (
      dayNames[d.getDay()] +
      ' ' +
      d.getDate() +
      ' de ' +
      MONTH_NAMES[d.getMonth()]
    );
  }

  function formatTimerClock(totalSec) {
    const safe = Math.max(0, Math.ceil(Number(totalSec) || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function revokeBucketUrls(bucketName) {
    const list = objectUrlBuckets[bucketName];
    if (!Array.isArray(list)) return;
    while (list.length > 0) {
      const url = list.pop();
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
  }

  function resolveMediaUrlForBucket(ex, bucketName) {
    if (!ex) return { url: '', type: 'image' };
    if (ex.mediaBlob instanceof Blob) {
      const blobUrl = URL.createObjectURL(ex.mediaBlob);
      if (objectUrlBuckets[bucketName]) {
        objectUrlBuckets[bucketName].push(blobUrl);
      }
      const isVid = String(ex.mediaBlob.type || '').indexOf('video') === 0 || ex.mediaType === 'video';
      return { url: blobUrl, type: isVid ? 'video' : 'image' };
    }
    return {
      url: ex.mediaUrl || './assets/exercises/movilidad-gato-vaca.jpeg',
      type: ex.mediaType === 'video' ? 'video' : 'image'
    };
  }

  function applyMediaToElements(imgEl, videoEl, mediaInfo, altText) {
    if (!imgEl || !videoEl) return;
    if (mediaInfo.type === 'video' && mediaInfo.url) {
      imgEl.hidden = true;
      imgEl.removeAttribute('src');
      videoEl.hidden = false;
      videoEl.defaultMuted = true;
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.loop = true;
      videoEl.autoplay = true;
      videoEl.setAttribute('muted', '');
      videoEl.setAttribute('playsinline', '');
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.setAttribute('loop', '');
      videoEl.setAttribute('autoplay', '');
      const targetSrc = mediaInfo.url.indexOf('blob:') === 0
        ? mediaInfo.url
        : mediaInfo.url.split('#')[0] + '#t=0.05';
      if (videoEl.getAttribute('src') !== targetSrc) {
        videoEl.src = targetSrc;
        videoEl.load();
      }
      const tryPlay = function () {
        const p = videoEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {});
        }
      };
      videoEl.onloadeddata = tryPlay;
      tryPlay();
    } else {
      try {
        videoEl.pause();
      } catch (_) {}
      videoEl.onloadeddata = null;
      videoEl.removeAttribute('src');
      videoEl.load();
      videoEl.hidden = true;
      imgEl.hidden = false;
      imgEl.alt = altText || '';
      if (mediaInfo.url) {
        imgEl.src = mediaInfo.url;
      } else {
        imgEl.removeAttribute('src');
      }
    }
  }

  function getMergedExercisesList() {
    const baseList = global.TitanData ? global.TitanData.EXERCISES : [];
    const merged = [];
    const seenIds = {};

    baseList.forEach(function (baseEx) {
      const override = customExercisesMap[baseEx.id];
      if (override) {
        merged.push(Object.assign({}, baseEx, override));
      } else {
        merged.push(Object.assign({}, baseEx));
      }
      seenIds[baseEx.id] = true;
    });

    Object.keys(customExercisesMap).forEach(function (customId) {
      if (!seenIds[customId]) {
        merged.push(Object.assign({}, customExercisesMap[customId]));
      }
    });

    return merged;
  }

  function resolveExercise(exId) {
    if (!exId) return null;
    const base = global.TitanData ? global.TitanData.getExerciseById(exId) : null;
    const custom = customExercisesMap[exId] || null;
    if (base && custom) {
      return Object.assign({}, base, custom);
    }
    if (custom) {
      return Object.assign(
        {
          category: 'pierna',
          equipment: 'Equipo en casa',
          setupBuffer: 4,
          defaultSets: 3,
          defaultReps: 10,
          restSeconds: 50,
          loadHint: 'A tu ritmo cómodo',
          cues: 'Realiza el movimiento con calma y buena postura.',
          softAlternativeId: 'mov_gato_vaca'
        },
        custom
      );
    }
    return base ? Object.assign({}, base) : null;
  }

  function getEffectivePrescription(ex, mode, activeWildcard) {
    if (!ex) {
      return { sets: 2, reps: 10, seconds: 30, restSeconds: 45, loadHint: '' };
    }
    const saved =
      progressState &&
      progressState.exerciseProgress &&
      progressState.exerciseProgress[ex.id]
        ? progressState.exerciseProgress[ex.id]
        : null;

    const completedTotal = progressState ? Number(progressState.completedTotal) || 0 : 0;
    const phase =
      global.TitanData && typeof global.TitanData.resolveTrainingPhase === 'function'
        ? global.TitanData.resolveTrainingPhase(completedTotal)
        : completedTotal >= 8
        ? 2
        : 1;

    if (ex.phase1Prescription && ex.phase2Prescription) {
      const phaseCfg = phase === 2 ? ex.phase2Prescription : ex.phase1Prescription;
      let pSets = phaseCfg.sets;
      let pSeconds = phaseCfg.seconds;
      let pRest = phaseCfg.restSeconds || ex.restSeconds || 35;
      const deltaSec = saved && typeof saved.phaseSecondsDelta === 'number' ? saved.phaseSecondsDelta : 0;

      if (ex.isAbdomen) {
        const minAb = phase === 2 ? 28 : 22;
        const maxAb = phase === 2 ? 32 : 25;
        pSeconds = Math.max(minAb, Math.min(maxAb, pSeconds + deltaSec));
      } else if (ex.isJumpRope) {
        const minJr = phase === 2 ? 50 : 45;
        const maxJr = phase === 2 ? 55 : 50;
        pSeconds = Math.max(minJr, Math.min(maxJr, pSeconds + deltaSec));
      }

      if (mode === 'corta' && pSets > 2) {
        pSets = 2;
      }
      if (mode === 'micro5m') {
        pSets = 1;
      }
      if (activeWildcard === 'wc_una_serie_menos' && pSets > 1) {
        pSets = pSets - 1;
      }
      if (activeWildcard === 'wc_aire_extra') {
        pRest += 15;
      }

      return {
        sets: Math.max(1, pSets),
        reps: ex.defaultReps || 10,
        seconds: pSeconds,
        restSeconds: Math.max(15, pRest),
        loadHint: (saved && saved.loadHint) || ex.loadHint || ''
      };
    }

    let sets = saved && saved.sets ? saved.sets : ex.defaultSets || 3;
    let reps = saved && saved.reps ? saved.reps : ex.defaultReps || 10;
    let seconds = saved && saved.seconds ? saved.seconds : ex.defaultSeconds || 35;
    let restSeconds = ex.restSeconds || 45;

    if (mode === 'corta' && sets > 2) {
      sets = 2;
    }
    if (mode === 'micro5m') {
      sets = 1;
    }
    if (activeWildcard === 'wc_una_serie_menos' && !ex.isTimed && sets > 1) {
      sets = sets - 1;
    }
    if (activeWildcard === 'wc_aire_extra') {
      restSeconds += 15;
    }

    return {
      sets: Math.max(1, sets),
      reps: Math.max(4, reps),
      seconds: Math.max(15, seconds),
      restSeconds: Math.max(15, restSeconds),
      loadHint: (saved && saved.loadHint) || ex.loadHint || ''
    };
  }

  // Fórmula automática obligatoria: Math.ceil(reps * t_rep * (1 + f_fatiga)) + b_transicion
  function calculateSetWorkSeconds(ex, setZeroIndex, prescription) {
    const buffer = ex && ex.setupBuffer === 6 ? 6 : 4;
    if (ex && ex.isTreadmill) {
      const useSoft =
        (settings && settings.focus === 'suave') ||
        (progressState && progressState.activeWildcard === 'wc_modo_suave');
      const segs =
        useSoft && Array.isArray(ex.treadmillSegmentsSoft)
          ? ex.treadmillSegmentsSoft
          : ex.treadmillSegments;
      if (Array.isArray(segs) && segs.length > 0) {
        return segs.reduce(function (acc, s) {
          return acc + (Number(s.seconds) || 60);
        }, 0);
      }
      return prescription.seconds || 180;
    }

    if (ex && ex.isDirectFixedTimed) {
      return Math.max(
        15,
        Math.round(Number(prescription.seconds) || Number(ex.defaultSeconds) || 24)
      );
    }

    if (ex && ex.isTimed) {
      const paceScale = settings && settings.pace === 'lento' ? 1.15 : 1.0;
      return Math.ceil(prescription.seconds * paceScale) + buffer;
    }

    const paceKey = (settings && settings.pace) || 'medio';
    const tRep = PACE_SECONDS[paceKey] || 4.0;
    const fFatiga =
      setZeroIndex <= 0
        ? FATIGUE_FACTORS[0]
        : setZeroIndex === 1
        ? FATIGUE_FACTORS[1]
        : FATIGUE_FACTORS[2];

    return Math.ceil(prescription.reps * tRep * (1 + fFatiga)) + buffer;
  }

  function showUndoToast(message, undoCallback) {
    const toast = byId('undo-toast');
    const textEl = byId('undo-toast-text');
    if (!toast || !textEl) return;

    if (undoTimeoutId) {
      clearTimeout(undoTimeoutId);
      undoTimeoutId = null;
    }

    undoActionFn = typeof undoCallback === 'function' ? undoCallback : null;
    const undoBtn = byId('btn-undo-action');
    if (undoBtn) {
      undoBtn.hidden = !undoActionFn;
    }

    textEl.textContent = message;
    toast.hidden = false;

    undoTimeoutId = setTimeout(function () {
      toast.hidden = true;
      undoActionFn = null;
    }, 5500);
  }

  function hideUndoToast() {
    const toast = byId('undo-toast');
    if (toast) {
      toast.hidden = true;
    }
    if (undoTimeoutId) {
      clearTimeout(undoTimeoutId);
      undoTimeoutId = null;
    }
    undoActionFn = null;
  }

  function openSheet(dialogId) {
    const dlg = byId(dialogId);
    if (!dlg) return;
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) {
        dlg.showModal();
      }
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function closeSheet(dialogId) {
    const dlg = byId(dialogId);
    if (!dlg) return;
    if (typeof dlg.close === 'function' && dlg.open) {
      dlg.close();
    } else {
      dlg.removeAttribute('open');
    }
    if (dialogId === 'dialog-bank') {
      revokeBucketUrls('bankList');
    } else if (dialogId === 'dialog-bank-form') {
      revokeBucketUrls('bankForm');
    }
  }

  function applyGlobalSettingsToDOM() {
    if (!settings) return;
    const font = settings.fontSize === 'large' ? 'large' : 'normal';
    document.documentElement.setAttribute('data-font-size', font);

    if (global.TitanVoice) {
      global.TitanVoice.setPreferences({
        voiceGuide: Boolean(settings.voiceGuide),
        soundFx: Boolean(settings.soundFx)
      });
    }

    const paceGroup = byId('settings-pace-group');
    if (paceGroup) {
      paceGroup.querySelectorAll('.settings-pace-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-pace') === settings.pace);
      });
    }

    const fontGroup = byId('settings-font-group');
    if (fontGroup) {
      fontGroup.querySelectorAll('.settings-font-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-font') === font);
      });
    }

    const roomLvlGroup = byId('settings-room-level-group');
    if (roomLvlGroup) {
      const curLvl = String(settings.roomBreakLevel || 'auto');
      roomLvlGroup.querySelectorAll('.settings-room-level-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-room-level') === curLvl);
      });
    }

    const voiceChk = byId('toggle-voice-guide');
    if (voiceChk) {
      voiceChk.checked = Boolean(settings.voiceGuide);
    }

    const sfxChk = byId('toggle-sound-fx');
    if (sfxChk) {
      sfxChk.checked = Boolean(settings.soundFx);
    }

    syncMuteButtonUI();
  }

  function syncMuteButtonUI() {
    const muteBtn = byId('btn-player-mute');
    if (!muteBtn || !settings) return;
    const isMuted = !settings.voiceGuide && !settings.soundFx;
    muteBtn.classList.toggle('muted', isMuted);
    muteBtn.setAttribute('data-muted', isMuted ? 'true' : 'false');
  }

  function switchTab(tabName) {
    currentTab = tabName;
    const views = {
      calendario: 'view-calendario',
      alimentacion: 'view-alimentacion',
      rutina: 'view-rutina',
      cupones: 'view-cupones',
      ajustes: 'view-ajustes'
    };

    Object.keys(views).forEach(function (key) {
      const el = byId(views[key]);
      if (el) {
        el.classList.toggle('active', key === tabName);
      }
    });

    const nav = byId('bottom-nav');
    if (nav) {
      nav.querySelectorAll('.nav-tab').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
      });
    }

    if (tabName === 'calendario') {
      renderCalendarView();
    } else if (tabName === 'alimentacion') {
      renderAlimentacionView();
    } else if (tabName === 'rutina') {
      renderRutinaView();
    } else if (tabName === 'cupones') {
      renderCuponesView();
    } else if (tabName === 'ajustes') {
      applyGlobalSettingsToDOM();
    }

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  // ==========================================================
  // ONBOARDING (3 PASOS)
  // ==========================================================
  function showOnboardingStep(stepNum) {
    [1, 2, 3].forEach(function (n) {
      const stepEl = byId('onb-step-' + n);
      if (stepEl) {
        stepEl.classList.toggle('active', n === stepNum);
      }
    });
  }

  function syncOnboardingSelections() {
    const overlay = byId('onboarding-overlay');
    if (!overlay || !settings) return;

    overlay.querySelectorAll('.font-choice-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-font') === settings.fontSize);
    });
    overlay.querySelectorAll('.profile-choice-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-focus') === settings.focus);
    });
    overlay.querySelectorAll('.pace-choice-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-pace') === settings.pace);
    });
  }

  // ==========================================================
  // PESTAÑA RUTINA
  // ==========================================================
  function getWeekTrainedDatesSet() {
    const trained = new Set();
    historyList.forEach(function (item) {
      if (item && item.date && item.mode !== 'pieza') {
        trained.add(item.date);
      }
    });
    return trained;
  }

  function hasMainWorkoutOnDate(dateIso) {
    return historyList.some(function (item) {
      return item && item.date === dateIso && item.mode !== 'pieza' && item.mode !== 'micro5m';
    });
  }

  function countRoomBreaksOnDate(dateIso) {
    return historyList.filter(function (item) {
      return item && item.date === dateIso && item.mode === 'pieza';
    }).length;
  }

  function daysSinceLastWorkout() {
    if (!progressState || !progressState.lastWorkoutDate) {
      return 0;
    }
    const last = parseIsoLocal(progressState.lastWorkoutDate);
    const now = parseIsoLocal(toLocalDateIso(new Date()));
    const diffMs = now.getTime() - last.getTime();
    return Math.floor(diffMs / 86400000);
  }

  function renderWeekStrip() {
    const strip = byId('week-strip');
    if (!strip) return;

    const today = new Date();
    const todayDow = today.getDay(); // 0 domingo, 1 lunes...
    const diffToMonday = todayDow === 0 ? -6 : 1 - todayDow;
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToMonday);

    const trainedSet = getWeekTrainedDatesSet();
    const todayIso = toLocalDateIso(today);

    const dowIsoMap = {};
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      dowIsoMap[String(d.getDay())] = toLocalDateIso(d);
    }

    strip.querySelectorAll('.week-day').forEach(function (el) {
      const dow = el.getAttribute('data-dow');
      const dateIso = dowIsoMap[dow] || '';
      const isDone = trainedSet.has(dateIso);
      const isToday = dateIso === todayIso;
      el.classList.toggle('done', isDone);
      el.classList.toggle('today', isToday);
    });
  }

  function renderRutinaView() {
    if (!global.TitanData || !progressState || !settings) return;

    renderWeekStrip();

    const comebackBanner = byId('gentle-comeback-banner');
    if (comebackBanner) {
      const inactiveDays = daysSinceLastWorkout();
      comebackBanner.hidden = !(progressState.completedTotal > 0 && inactiveDays >= 2);
    }

    const plan = global.TitanData.buildWorkoutPlan({
      lastSessionIndex: progressState.lastSessionIndex,
      completedTotal: progressState.completedTotal,
      focus: settings.focus,
      mode: 'completa',
      activeWildcard: progressState.activeWildcard
    });

    const badgeEl = byId('today-workout-badge');
    const titleEl = byId('today-workout-title');
    const durEl = byId('today-workout-duration');
    const musclesEl = byId('today-workout-muscles');
    const blocksEl = byId('today-blocks-preview');
    const wildcardEl = byId('today-active-wildcard');
    const cardEl = byId('today-workout-card');

    if (cardEl) {
      cardEl.setAttribute('data-session-index', String(plan.sessionIndex));
    }
    if (badgeEl) {
      badgeEl.textContent = plan.badge;
    }
    if (titleEl) {
      titleEl.textContent = plan.title;
    }
    if (durEl) {
      durEl.textContent = plan.durationLabel;
    }
    if (musclesEl) {
      musclesEl.textContent = plan.muscles.join(' · ');
    }

    if (blocksEl) {
      blocksEl.innerHTML = '';
      plan.blocks.forEach(function (block, idx) {
        const row = document.createElement('div');
        const countLabel =
          block.exerciseIds.length === 1
            ? '1 bloque guiado'
            : block.exerciseIds.length + ' movimientos';
        row.innerHTML =
          '<span>' +
          (idx + 1) +
          '. ' +
          block.label +
          '</span>' +
          '<span class="badge badge-green">' +
          countLabel +
          '</span>';
        blocksEl.appendChild(row);
      });
    }

    if (wildcardEl) {
      if (progressState.activeWildcard) {
        const wcObj = global.TitanData.WILDCARDS_CATALOG.find(function (w) {
          return w.id === progressState.activeWildcard;
        });
        wildcardEl.textContent = wcObj ? wcObj.badge : '🌿 Comodín activo para hoy';
        wildcardEl.hidden = false;
      } else {
        wildcardEl.hidden = true;
      }
    }

    renderRoomBreakCard();
  }

  function renderRoomBreakCard() {
    if (!global.TitanData || !global.TitanData.buildRoomBreakPlan || !progressState || !settings) {
      return;
    }

    const todayIso = toLocalDateIso(new Date());
    const trainedMainToday = hasMainWorkoutOnDate(todayIso);
    const breaksToday = countRoomBreaksOnDate(todayIso);

    const roomPlan = global.TitanData.buildRoomBreakPlan({
      roomBreaksTotal: progressState.roomBreaksTotal || 0,
      roomBreakLevel: settings.roomBreakLevel || 'auto',
      durationMode: settings.roomBreakDuration || 'corta',
      circuitIndex: selectedRoomCircuitOverride,
      trainedMainToday: trainedMainToday,
      lastRoomBreakIndex: progressState.lastRoomBreakIndex
    });

    const badgeEl = byId('room-break-badge');
    const todayPillEl = byId('room-break-today-pill');
    const titleEl = byId('room-break-title');
    const hintEl = byId('room-break-hint');
    const circuitsEl = byId('room-break-circuits');
    const durGroupEl = byId('room-break-duration-group');
    const previewLineEl = byId('room-break-preview-line');
    const startBtnEl = byId('btn-start-room-break');

    if (badgeEl) {
      badgeEl.textContent = roomPlan.badge;
    }
    if (todayPillEl) {
      if (breaksToday > 0) {
        todayPillEl.hidden = false;
        todayPillEl.textContent =
          breaksToday === 1 ? 'Hoy: 1 hecha' : 'Hoy: ' + breaksToday + ' hechas';
      } else {
        todayPillEl.hidden = true;
      }
    }
    if (titleEl) {
      titleEl.textContent = roomPlan.title;
    }
    if (hintEl) {
      hintEl.textContent = trainedMainToday
        ? 'Hoy ya entrenaste: te sugerimos postura y activación suave para no sobrecargar.'
        : 'Solo tu cuerpo, cero máquinas. Ideal entre partidas de Play sin quedar adolorido.';
    }

    if (circuitsEl) {
      circuitsEl.querySelectorAll('.room-circuit-btn').forEach(function (btn) {
        const idx = Number(btn.getAttribute('data-circuit-index'));
        btn.classList.toggle('active', idx === roomPlan.circuitIndex);
      });
    }

    if (durGroupEl) {
      durGroupEl.querySelectorAll('.room-dur-btn').forEach(function (btn) {
        btn.classList.toggle(
          'active',
          btn.getAttribute('data-room-dur') === roomPlan.durationMode
        );
      });
    }

    if (previewLineEl) {
      const ptsLabel =
        breaksToday < 3 ? '+15 puntos' : 'Tope diario de puntos alcanzado (sigue sumando nivel)';
      previewLineEl.textContent =
        roomPlan.rounds +
        ' vueltas (' +
        roomPlan.estimatedMinutes +
        ' min) · ' +
        roomPlan.workSec +
        ' s activo / ' +
        roomPlan.restSec +
        ' s aire · ' +
        ptsLabel;
    }

    if (startBtnEl) {
      startBtnEl.textContent =
        '🎮 Hacer pausa en la pieza (' + roomPlan.estimatedMinutes + ' min)';
    }
  }

  // ==========================================================
  // PESTAÑA CALENDARIO
  // ==========================================================
  function renderCalendarView() {
    const labelEl = byId('cal-month-label');
    const summaryEl = byId('cal-month-summary');
    const gridEl = byId('cal-grid');
    if (!labelEl || !gridEl) return;

    const year = calendarCursor.year;
    const month = calendarCursor.month;
    labelEl.textContent = MONTH_NAMES[month] + ' ' + year;

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Lunes = 0

    const sessionsByDate = {};
    let monthSessionsCount = 0;
    let monthRoomBreaksCount = 0;
    historyList.forEach(function (entry) {
      if (!entry || !entry.date) return;
      if (!sessionsByDate[entry.date]) {
        sessionsByDate[entry.date] = [];
      }
      sessionsByDate[entry.date].push(entry);
      const d = parseIsoLocal(entry.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        if (entry.mode === 'pieza') {
          monthRoomBreaksCount += 1;
        } else {
          monthSessionsCount += 1;
        }
      }
    });

    if (summaryEl) {
      if (monthSessionsCount === 0 && monthRoomBreaksCount === 0) {
        summaryEl.textContent = 'Cada día es una buena oportunidad para moverte.';
      } else if (monthSessionsCount === 0 && monthRoomBreaksCount > 0) {
        summaryEl.textContent =
          'Llevas ' +
          monthRoomBreaksCount +
          (monthRoomBreaksCount === 1 ? ' pausa activa este mes.' : ' pausas activas este mes.') +
          ' ¡Cada bloque suma!';
      } else {
        const extraBreaks =
          monthRoomBreaksCount > 0
            ? ' y ' +
              monthRoomBreaksCount +
              (monthRoomBreaksCount === 1 ? ' pausa en pieza' : ' pausas en pieza')
            : '';
        summaryEl.textContent =
          'Llevas ' +
          monthSessionsCount +
          (monthSessionsCount === 1 ? ' entrenamiento' : ' entrenamientos') +
          extraBreaks +
          ' este mes. ¡Excelente constancia!';
      }
    }

    const todayIso = toLocalDateIso(new Date());
    gridEl.innerHTML = '';

    for (let b = 0; b < startOffset; b += 1) {
      const emptyCell = document.createElement('div');
      emptyCell.className = 'cal-day empty';
      emptyCell.setAttribute('aria-hidden', 'true');
      gridEl.appendChild(emptyCell);
    }

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
      const dateIso =
        year +
        '-' +
        String(month + 1).padStart(2, '0') +
        '-' +
        String(dayNum).padStart(2, '0');

      const daySessions = sessionsByDate[dateIso] || [];
      const dayHabits = allHabitsMap[dateIso] || null;
      const hasHabits = Boolean(
        dayHabits &&
          (dayHabits.agua ||
            dayHabits.fibra ||
            dayHabits.cara_lavar ||
            dayHabits.cara_productos)
      );

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day';
      btn.setAttribute('data-date', dateIso);

      if (dateIso === todayIso) {
        btn.classList.add('today');
      }
      if (daySessions.length > 0) {
        const isMicroOnly = daySessions.every(function (s) {
          return s.mode === 'micro5m' || s.mode === 'pieza';
        });
        btn.classList.add(isMicroOnly ? 'partial' : 'done');
      } else if (hasHabits) {
        btn.classList.add('partial');
      }
      if (dateIso === selectedCalendarDate) {
        btn.classList.add('selected');
      }

      btn.innerHTML =
        '<span>' +
        dayNum +
        '</span>' +
        (daySessions.length > 0 || hasHabits ? '<span class="cal-dot"></span>' : '');

      gridEl.appendChild(btn);
    }

    renderCalendarDetail(selectedCalendarDate, sessionsByDate);
  }

  function renderCalendarDetail(dateIso, sessionsByDateMap) {
    const detailCard = byId('cal-detail-card');
    const dateEl = byId('cal-detail-date');
    const metaEl = byId('cal-detail-meta');
    const tagsEl = byId('cal-detail-tags');
    if (!detailCard || !dateEl || !metaEl || !tagsEl) return;

    dateEl.textContent = formatFriendlyDate(dateIso);
    tagsEl.innerHTML = '';

    const sessions =
      sessionsByDateMap && sessionsByDateMap[dateIso]
        ? sessionsByDateMap[dateIso]
        : historyList.filter(function (h) {
            return h.date === dateIso;
          });

    const habits = allHabitsMap[dateIso] || null;
    const habitLabels = [];
    if (habits) {
      if (habits.agua) habitLabels.push('💧 Agua cumplida');
      if (habits.fibra) habitLabels.push('🥗 Fibra del día');
      if (habits.cara_lavar) habitLabels.push('✨ Rostro limpio');
      if (habits.cara_productos) habitLabels.push('🧴 Cuidado facial');
    }

    if (sessions.length === 0 && habitLabels.length === 0) {
      metaEl.textContent = 'Día de descanso y recuperación tranquila.';
      return;
    }

    if (sessions.length > 0) {
      const mainSessions = sessions.filter(function (s) {
        return s.mode !== 'pieza';
      });
      const roomSessions = sessions.filter(function (s) {
        return s.mode === 'pieza';
      });

      if (mainSessions.length > 0) {
        const latest = mainSessions[0];
        let summaryLine =
          latest.title +
          ' · ' +
          latest.durationMinutes +
          ' min · +' +
          latest.pointsEarned +
          ' puntos';

        if (roomSessions.length > 0) {
          const roomMins = roomSessions.reduce(function (acc, r) {
            return acc + (Number(r.durationMinutes) || 0);
          }, 0);
          summaryLine +=
            ' · 🎮 +' +
            roomSessions.length +
            (roomSessions.length === 1 ? ' pausa en pieza (' : ' pausas en pieza (') +
            roomMins +
            ' min)';
        }
        metaEl.textContent = summaryLine;

        (latest.muscles || []).slice(0, 3).forEach(function (m) {
          const span = document.createElement('span');
          span.className = 'tag badge-green';
          span.textContent = m;
          tagsEl.appendChild(span);
        });
      } else {
        const roomMins = roomSessions.reduce(function (acc, r) {
          return acc + (Number(r.durationMinutes) || 0);
        }, 0);
        const roomPts = roomSessions.reduce(function (acc, r) {
          return acc + (Number(r.pointsEarned) || 0);
        }, 0);
        metaEl.textContent =
          '🎮 ' +
          roomSessions.length +
          (roomSessions.length === 1
            ? ' pausa activa en la pieza'
            : ' pausas activas en la pieza') +
          ' · ' +
          roomMins +
          ' min · +' +
          roomPts +
          ' puntos';

        (roomSessions[0].muscles || []).slice(0, 3).forEach(function (m) {
          const span = document.createElement('span');
          span.className = 'tag badge-green';
          span.textContent = m;
          tagsEl.appendChild(span);
        });
      }
    } else {
      metaEl.textContent = 'Hábitos personales registrados en este día.';
    }

    habitLabels.forEach(function (hl) {
      const span = document.createElement('span');
      span.className = 'tag badge-blue';
      span.textContent = hl;
      tagsEl.appendChild(span);
    });
  }

  // ==========================================================
  // PESTAÑA ALIMENTACIÓN Y HÁBITOS
  // ==========================================================
  function renderAlimentacionView() {
    const todayIso = toLocalDateIso(new Date());
    const todayHabits = allHabitsMap[todayIso] || {
      date: todayIso,
      agua: false,
      fibra: false,
      cara_lavar: false,
      cara_productos: false
    };

    const habitsListEl = byId('daily-habits-list');
    if (habitsListEl) {
      habitsListEl.querySelectorAll('.habit-card').forEach(function (card) {
        const key = card.getAttribute('data-habit');
        const done = Boolean(todayHabits[key]);
        card.classList.toggle('done', done);
        card.setAttribute('aria-pressed', done ? 'true' : 'false');
        const stateSpan = card.querySelector('.habit-state');
        if (stateSpan) {
          stateSpan.textContent = done ? '✓ Listo' : 'Marcar';
        }
      });
    }

    const planCard = byId('alaya-plan-card');
    if (planCard && alayaPlan) {
      const desEl = byId('alaya-desayuno');
      const almEl = byId('alaya-almuerzo');
      const cenEl = byId('alaya-cena');
      const noteEl = byId('alaya-note');

      if (desEl) desEl.textContent = alayaPlan.desayuno || '';
      if (almEl) almEl.textContent = alayaPlan.almuerzo || '';
      if (cenEl) cenEl.textContent = alayaPlan.cena || '';
      if (noteEl) noteEl.textContent = alayaPlan.note || '';
    }

    renderAlayaEquivalencias();
  }

  function renderAlayaEquivalencias() {
    const filtersEl = byId('alaya-group-filters');
    const listEl = byId('alaya-equivalencias-list');
    if (!filtersEl || !listEl || !global.TitanData) return;

    filtersEl.innerHTML = '';
    global.TitanData.ALAYA_GROUPS.forEach(function (grp) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (grp.id === selectedAlayaGroup ? ' active' : '');
      btn.setAttribute('data-alaya-group', grp.id);
      btn.textContent = grp.label;
      filtersEl.appendChild(btn);
    });

    listEl.innerHTML = '';
    const items = global.TitanData.ALAYA_EQUIVALENCIAS.filter(function (item) {
      return selectedAlayaGroup === 'todos' || item.group === selectedAlayaGroup;
    });

    items.forEach(function (item) {
      const row = document.createElement('div');
      row.innerHTML =
        '<strong>' +
        item.food +
        '</strong>' +
        '<span class="card-text-muted">Medida en casa: ' +
        item.measure +
        '</span>';
      listEl.appendChild(row);
    });
  }

  async function toggleHabit(habitKey) {
    if (!habitKey || !global.TitanStore) return;
    const todayIso = toLocalDateIso(new Date());
    const current = await global.TitanStore.getHabitsForDate(todayIso);
    const prevValue = Boolean(current[habitKey]);
    const nextValue = !prevValue;
    const rewarded = Object.assign({}, current.rewardedHabits || {});

    let pointsDelta = 0;
    if (nextValue && !rewarded[habitKey]) {
      pointsDelta = 5;
      rewarded[habitKey] = true;
    } else if (!nextValue && rewarded[habitKey]) {
      pointsDelta = -5;
      rewarded[habitKey] = false;
    }

    const saved = await global.TitanStore.saveHabitsForDate(todayIso, {
      [habitKey]: nextValue,
      rewardedHabits: rewarded
    });
    allHabitsMap[todayIso] = saved;

    if (pointsDelta !== 0) {
      wallet = await global.TitanStore.saveWallet({
        points: (wallet ? wallet.points : 0) + pointsDelta
      });
    }

    if (global.TitanVoice && nextValue) {
      global.TitanVoice.playPhaseChime('start');
    }

    renderAlimentacionView();

    const meta =
      global.TitanData && global.TitanData.HABITS_META[habitKey]
        ? global.TitanData.HABITS_META[habitKey]
        : { label: 'Hábito actualizado' };

    showUndoToast(
      nextValue ? '✓ ' + meta.label + ' (+5 pts)' : 'Desmarcado: ' + meta.label,
      async function () {
        const revertedRewarded = Object.assign({}, saved.rewardedHabits || {});
        if (pointsDelta > 0) {
          revertedRewarded[habitKey] = false;
        } else if (pointsDelta < 0) {
          revertedRewarded[habitKey] = true;
        }
        const reverted = await global.TitanStore.saveHabitsForDate(todayIso, {
          [habitKey]: prevValue,
          rewardedHabits: revertedRewarded
        });
        allHabitsMap[todayIso] = reverted;
        if (pointsDelta !== 0) {
          wallet = await global.TitanStore.saveWallet({
            points: (wallet ? wallet.points : 0) - pointsDelta
          });
        }
        renderAlimentacionView();
      }
    );
  }

  // ==========================================================
  // PESTAÑA CUPONES Y RECOMPENSAS
  // ==========================================================
  function countSessionsThisWeek() {
    const today = new Date();
    const todayDow = today.getDay();
    const diffToMonday = todayDow === 0 ? -6 : 1 - todayDow;
    const mondayIso = toLocalDateIso(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToMonday)
    );
    return historyList.filter(function (item) {
      return item && item.date && item.date >= mondayIso && item.mode !== 'pieza';
    }).length;
  }

  function countRoomBreaksThisWeek() {
    const today = new Date();
    const todayDow = today.getDay();
    const diffToMonday = todayDow === 0 ? -6 : 1 - todayDow;
    const mondayIso = toLocalDateIso(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() + diffToMonday)
    );
    return historyList.filter(function (item) {
      return item && item.date && item.date >= mondayIso && item.mode === 'pieza';
    }).length;
  }

  async function renderCuponesView() {
    if (!global.TitanData || !global.TitanStore) return;

    const balanceEl = byId('coupons-points-balance');
    const weeklyEl = byId('coupons-weekly-progress');
    const totalEl = byId('coupons-total-sessions');
    const wildcardsGrid = byId('wildcards-grid');
    const rewardsGrid = byId('rewards-grid');
    const historyUl = byId('redeemed-history-list');

    const pts = wallet ? wallet.points : 0;
    const weekCount = countSessionsThisWeek();
    const weekBreaks = countRoomBreaksThisWeek();
    const totalCount = progressState ? progressState.completedTotal || 0 : 0;
    const totalBreaks = progressState ? progressState.roomBreaksTotal || 0 : 0;

    if (balanceEl) balanceEl.textContent = String(pts);
    if (weeklyEl) {
      const baseWeek = weekCount === 1 ? '1 entreno' : weekCount + ' entrenos';
      weeklyEl.textContent =
        weekBreaks > 0
          ? baseWeek + ' · ' + weekBreaks + (weekBreaks === 1 ? ' pausa' : ' pausas')
          : weekCount === 1
          ? '1 entrenamiento'
          : weekCount + ' entrenamientos';
    }
    if (totalEl) {
      const baseTot = totalCount === 1 ? '1 sesión' : totalCount + ' sesiones';
      totalEl.textContent =
        totalBreaks > 0 ? baseTot + ' · ' + totalBreaks + ' pausas' : baseTot;
    }

    if (wildcardsGrid) {
      wildcardsGrid.innerHTML = '';
      global.TitanData.WILDCARDS_CATALOG.forEach(function (wc) {
        const isActive = progressState && progressState.activeWildcard === wc.id;
        const canAfford = pts >= wc.cost;
        const card = document.createElement('article');
        card.className = isActive ? 'active' : canAfford ? 'available' : 'locked';
        card.innerHTML =
          '<span class="badge badge-amber">' +
          wc.cost +
          ' puntos</span>' +
          '<strong>' +
          wc.title +
          '</strong>' +
          '<p class="card-text-muted">' +
          wc.description +
          '</p>' +
          '<button type="button" data-redeem-wildcard="' +
          wc.id +
          '" ' +
          (isActive || !canAfford ? 'disabled' : '') +
          '>' +
          (isActive
            ? '✓ Listo para tu sesión de hoy'
            : canAfford
            ? 'Usar hoy (' + wc.cost + ' pts)'
            : 'Te faltan ' + (wc.cost - pts) + ' pts') +
          '</button>';
        wildcardsGrid.appendChild(card);
      });
    }

    if (rewardsGrid) {
      rewardsGrid.innerHTML = '';
      global.TitanData.REWARDS_CATALOG.forEach(function (rw) {
        const canAfford = pts >= rw.cost;
        const card = document.createElement('article');
        card.className = canAfford ? 'available' : 'locked';
        card.innerHTML =
          '<span class="badge badge-green">' +
          rw.cost +
          ' puntos</span>' +
          '<strong>' +
          rw.title +
          '</strong>' +
          '<p class="card-text-muted">' +
          rw.description +
          '</p>' +
          '<button type="button" data-redeem-reward="' +
          rw.id +
          '" ' +
          (!canAfford ? 'disabled' : '') +
          '>' +
          (canAfford
            ? 'Canjear premio (' + rw.cost + ' pts)'
            : 'Te faltan ' + (rw.cost - pts) + ' pts') +
          '</button>';
        rewardsGrid.appendChild(card);
      });
    }

    if (historyUl) {
      const redeemed = await global.TitanStore.getRedeemedHistory();
      historyUl.innerHTML = '';
      if (!redeemed.length) {
        const li = document.createElement('li');
        li.textContent = 'Aquí aparecerán los premios y comodines que canjees.';
        historyUl.appendChild(li);
      } else {
        redeemed.slice(0, 15).forEach(function (rec) {
          const li = document.createElement('li');
          li.textContent =
            '🎁 ' +
            rec.title +
            ' · ' +
            formatFriendlyDate(rec.date || toLocalDateIso(new Date()));
          historyUl.appendChild(li);
        });
      }
    }
  }

  async function redeemWildcard(wildcardId) {
    if (!global.TitanData || !global.TitanStore) return;
    const wc = global.TitanData.WILDCARDS_CATALOG.find(function (w) {
      return w.id === wildcardId;
    });
    if (!wc || !wallet || wallet.points < wc.cost) return;

    const prevWildcard = progressState.activeWildcard;
    wallet = await global.TitanStore.saveWallet({ points: wallet.points - wc.cost });
    progressState = await global.TitanStore.saveProgressState({ activeWildcard: wc.id });
    const record = await global.TitanStore.addRedeemedCoupon({
      type: 'wildcard',
      itemId: wc.id,
      title: wc.title,
      cost: wc.cost,
      date: toLocalDateIso(new Date())
    });

    if (global.TitanVoice) {
      global.TitanVoice.playPhaseChime('start');
    }

    await renderCuponesView();
    renderRutinaView();

    showUndoToast('🌿 Activaste: ' + wc.title, async function () {
      await global.TitanStore.removeRedeemedCoupon(record.id);
      wallet = await global.TitanStore.saveWallet({ points: wallet.points + wc.cost });
      progressState = await global.TitanStore.saveProgressState({
        activeWildcard: prevWildcard
      });
      await renderCuponesView();
      renderRutinaView();
    });
  }

  async function redeemReward(rewardId) {
    if (!global.TitanData || !global.TitanStore) return;
    const rw = global.TitanData.REWARDS_CATALOG.find(function (r) {
      return r.id === rewardId;
    });
    if (!rw || !wallet || wallet.points < rw.cost) return;

    wallet = await global.TitanStore.saveWallet({ points: wallet.points - rw.cost });
    const record = await global.TitanStore.addRedeemedCoupon({
      type: 'reward',
      itemId: rw.id,
      title: rw.title,
      cost: rw.cost,
      date: toLocalDateIso(new Date())
    });

    if (global.TitanVoice) {
      global.TitanVoice.playPhaseChime('victory');
    }

    await renderCuponesView();

    showUndoToast('🎉 Canjeaste: ' + rw.title, async function () {
      await global.TitanStore.removeRedeemedCoupon(record.id);
      wallet = await global.TitanStore.saveWallet({ points: wallet.points + rw.cost });
      await renderCuponesView();
    });
  }

  // ==========================================================
  // BANCO DE EJERCICIOS VIVO (INDEXEDDB + BLOBS)
  // ==========================================================
  function renderBankDialog() {
    const filtersEl = byId('bank-category-filters');
    const listEl = byId('bank-exercises-list');
    if (!filtersEl || !listEl || !global.TitanData) return;

    revokeBucketUrls('bankList');

    filtersEl.innerHTML = '';
    global.TitanData.CATEGORIES.forEach(function (cat) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (cat.id === selectedBankCategory ? ' active' : '');
      btn.setAttribute('data-bank-cat', cat.id);
      btn.textContent = cat.label;
      filtersEl.appendChild(btn);
    });

    const query = String(bankSearchQuery || '').trim().toLowerCase();
    const allItems = getMergedExercisesList().filter(function (ex) {
      const matchesCat =
        selectedBankCategory === 'todos' || ex.category === selectedBankCategory;
      const matchesSearch =
        !query ||
        String(ex.name || '').toLowerCase().indexOf(query) !== -1 ||
        String(ex.muscle || '').toLowerCase().indexOf(query) !== -1;
      return matchesCat && matchesSearch;
    });

    listEl.innerHTML = '';
    allItems.forEach(function (ex) {
      const media = resolveMediaUrlForBucket(ex, 'bankList');
      const card = document.createElement('article');

      const videoSrc = media.type === 'video' && media.url
        ? (media.url.indexOf('blob:') === 0 ? media.url : media.url.split('#')[0] + '#t=0.05')
        : media.url;
      const mediaHtml =
        media.type === 'video'
          ? '<video src="' + videoSrc + '" autoplay muted loop playsinline webkit-playsinline preload="auto"></video>'
          : '<img src="' + media.url + '" alt="' + ex.name.replace(/"/g, '') + '" loading="lazy">';

      card.innerHTML =
        mediaHtml +
        '<div class="tag-row">' +
        '<span class="badge badge-green">' +
        (ex.muscle || 'Cuerpo completo') +
        '</span>' +
        (ex.unilateral ? '<span class="badge badge-blue">Un lado y luego el otro</span>' : '') +
        '</div>' +
        '<strong>' +
        ex.name +
        '</strong>' +
        '<p class="card-text-muted">' +
        (ex.cues || '') +
        '</p>' +
        '<button type="button" class="btn btn-ghost btn-lg btn-block" data-edit-bank-id="' +
        ex.id +
        '">✏️ Personalizar nombre o foto/video</button>';

      listEl.appendChild(card);
    });
  }

  function openBankFormForExercise(exId) {
    revokeBucketUrls('bankForm');
    pendingBankMediaFile = null;

    const idInput = byId('bank-edit-id');
    const nameInput = byId('bank-input-name');
    const muscleSelect = byId('bank-input-muscle');
    const uniInput = byId('bank-input-unilateral');
    const fileInput = byId('bank-input-media');
    const previewBox = byId('bank-media-preview');
    const formTitle = byId('bank-form-title');

    if (fileInput) {
      fileInput.value = '';
    }
    if (previewBox) {
      previewBox.innerHTML = '';
    }

    if (exId) {
      const ex = resolveExercise(exId);
      if (formTitle) formTitle.textContent = 'Personalizar ejercicio';
      if (idInput) idInput.value = ex ? ex.id : '';
      if (nameInput) nameInput.value = ex ? ex.name : '';
      if (muscleSelect && ex) {
        muscleSelect.value = ex.muscle || 'Cuerpo completo';
        if (!muscleSelect.value) {
          muscleSelect.selectedIndex = 0;
        }
      }
      if (uniInput) uniInput.checked = Boolean(ex && ex.unilateral);
      if (ex && previewBox) {
        const media = resolveMediaUrlForBucket(ex, 'bankForm');
        previewBox.innerHTML =
          media.type === 'video'
            ? '<video src="' + media.url + '" autoplay loop muted playsinline></video>'
            : '<img src="' + media.url + '" alt="">';
      }
    } else {
      if (formTitle) formTitle.textContent = 'Nuevo ejercicio en casa';
      if (idInput) idInput.value = '';
      if (nameInput) nameInput.value = '';
      if (muscleSelect) muscleSelect.selectedIndex = 0;
      if (uniInput) uniInput.checked = false;
    }

    openSheet('dialog-bank-form');
  }

  async function saveBankFormItem() {
    if (!global.TitanStore) return;
    const idInput = byId('bank-edit-id');
    const nameInput = byId('bank-input-name');
    const muscleSelect = byId('bank-input-muscle');
    const uniInput = byId('bank-input-unilateral');

    const cleanName = nameInput ? nameInput.value.trim() : '';
    if (!cleanName) {
      if (nameInput) nameInput.focus();
      return;
    }

    const editId = idInput && idInput.value ? idInput.value : 'custom_' + Date.now();
    const existing = resolveExercise(editId) || {};
    const muscleLabel = muscleSelect ? muscleSelect.value : 'Cuerpo completo';

    let category = existing.category || 'pierna';
    if (!existing.category) {
      const mLow = muscleLabel.toLowerCase();
      if (mLow.indexOf('espalda') !== -1) category = 'espalda';
      else if (mLow.indexOf('pecho') !== -1) category = 'pecho';
      else if (mLow.indexOf('hombro') !== -1 || mLow.indexOf('brazo') !== -1)
        category = 'brazos_hombros';
      else if (mLow.indexOf('abdomen') !== -1) category = 'abdomen';
      else category = 'pierna';
    }

    const recordToSave = Object.assign({}, existing, {
      id: editId,
      name: cleanName,
      muscle: muscleLabel,
      category: category,
      unilateral: Boolean(uniInput && uniInput.checked),
      isCustom: !global.TitanData.getExerciseById(editId)
    });

    if (pendingBankMediaFile instanceof Blob) {
      recordToSave.mediaBlob = pendingBankMediaFile;
      recordToSave.mediaType =
        String(pendingBankMediaFile.type || '').indexOf('video') === 0 ? 'video' : 'image';
    }

    const saved = await global.TitanStore.saveCustomExercise(recordToSave);
    customExercisesMap[saved.id] = saved;
    pendingBankMediaFile = null;

    closeSheet('dialog-bank-form');
    renderBankDialog();
    renderRutinaView();
    showUndoToast('✓ Guardado en tu Banco de Ejercicios', null);
  }

  // ==========================================================
  // REPRODUCTOR MANOS LIBRES (FLUJO 100% AUTOMÁTICO ENTRE SERIES)
  // ==========================================================
  function buildExerciseTimelineSteps(ex, mode, activeWildcard, nextExerciseName) {
    if (mode === 'pieza') {
      const workSec =
        activeWorkout && activeWorkout.roomWorkSec ? activeWorkout.roomWorkSec : 28;
      const restSec =
        activeWorkout && activeWorkout.roomRestSec ? activeWorkout.roomRestSec : 15;
      const roomSteps = [
        {
          kind: 'work',
          pill: 'Calistenia · ' + workSec + ' s',
          cue: ex.cues || '',
          voiceIntro: ex.name + '. ' + (ex.cues || ''),
          durationSec: workSec,
          isTreadmill: false
        }
      ];
      if (nextExerciseName) {
        roomSteps.push({
          kind: 'rest',
          pill: 'Toma aire · Sigue: ' + nextExerciseName,
          cue: 'Respira suave (' + restSec + ' s). El siguiente movimiento arranca solo.',
          voiceIntro:
            'Descansa ' + restSec + ' segundos. Prepárate para ' + nextExerciseName + '.',
          durationSec: restSec,
          isTreadmill: false
        });
      }
      return {
        prescription: { sets: 1, reps: 0, seconds: workSec, restSeconds: restSec, loadHint: '' },
        steps: roomSteps
      };
    }

    const presc = getEffectivePrescription(ex, mode, activeWildcard);
    const steps = [];

    for (let s = 0; s < presc.sets; s += 1) {
      const workSec = calculateSetWorkSeconds(ex, s, presc);
      const setLabel =
        presc.sets > 1 ? 'Serie ' + (s + 1) + ' de ' + presc.sets : 'Movimiento guiado';

      if (ex.unilateral) {
        steps.push({
          kind: 'work',
          pill: setLabel + ' · Primer lado',
          cue: 'Primer lado: ' + (ex.cues || ''),
          voiceIntro:
            (s === 0 ? ex.name + '. ' : 'Serie ' + (s + 1) + '. ') +
            'Comienza con el primer lado. ' +
            (ex.cues || ''),
          durationSec: workSec,
          isTreadmill: false
        });

        steps.push({
          kind: 'side_switch',
          pill: 'Cambio de lado',
          cue: 'Cambia de lado con calma y acomoda tu postura.',
          voiceIntro: 'Muy bien. Cambia de lado sin prisa.',
          durationSec: UNILATERAL_SWITCH_SECONDS,
          isTreadmill: false
        });

        steps.push({
          kind: 'work',
          pill: setLabel + ' · Segundo lado',
          cue: 'Segundo lado: mantén el mismo ritmo controlado.',
          voiceIntro: 'Ahora el segundo lado. Adelante.',
          durationSec: workSec,
          isTreadmill: false
        });
      } else if (ex.isTreadmill) {
        const useSoft =
          (settings && settings.focus === 'suave') ||
          activeWildcard === 'wc_modo_suave';
        const segments =
          useSoft && Array.isArray(ex.treadmillSegmentsSoft)
            ? ex.treadmillSegmentsSoft
            : ex.treadmillSegments || [{ seconds: workSec, level: 3, cue: ex.cues }];

        const cleanSegments = segments.map(function (seg) {
          return {
            seconds: Math.max(15, Math.round(Number(seg.seconds) || 60)),
            level: Math.max(0, Math.min(14, Math.round(Number(seg.level) || 2))),
            cue: seg.cue || ex.cues
          };
        });

        const totalTreadmillSec = cleanSegments.reduce(function (sum, seg) {
          return sum + seg.seconds;
        }, 0);

        steps.push({
          kind: 'work',
          pill: 'Caminadora P0-MANUAL',
          cue: cleanSegments[0].cue,
          voiceIntro:
            ex.name +
            '. Pon tu caminadora en P0 Manual, Nivel ' +
            cleanSegments[0].level +
            '. ' +
            cleanSegments[0].cue,
          durationSec: totalTreadmillSec,
          isTreadmill: true,
          treadmillSegments: cleanSegments
        });
      } else {
        const repsVoice = ex.isTimed
          ? ''
          : 'Objetivo cómodo: ' + presc.reps + ' repeticiones. ';
        steps.push({
          kind: 'work',
          pill: setLabel,
          cue: (ex.isTimed ? '' : presc.reps + ' repeticiones · ') + (ex.cues || ''),
          voiceIntro:
            (s === 0 ? ex.name + '. ' + repsVoice + (ex.cues || '') : 'Serie ' + (s + 1) + '. Adelante, a tu ritmo.'),
          durationSec: workSec,
          isTreadmill: false
        });
      }

      if (s < presc.sets - 1) {
        steps.push({
          kind: 'rest',
          pill: 'Descanso automático',
          cue: 'Suelta los hombros y toma aire profundo. La siguiente serie inicia sola.',
          voiceIntro:
            'Descansa ' +
            presc.restSeconds +
            ' segundos. Respira tranquilo, yo te aviso para la siguiente serie.',
          durationSec: presc.restSeconds,
          isTreadmill: false
        });
      }
    }

    return {
      prescription: presc,
      steps: steps
    };
  }

  function startWorkoutSession(mode) {
    if (!global.TitanData || !progressState || !settings) return;

    if (global.TitanVoice) {
      global.TitanVoice.unlockAll();
      global.TitanVoice.requestWakeLock();
    }

    const plan = global.TitanData.buildWorkoutPlan({
      lastSessionIndex: progressState.lastSessionIndex,
      completedTotal: progressState.completedTotal,
      focus: settings.focus,
      mode: mode || 'completa',
      activeWildcard: progressState.activeWildcard
    });

    const queueItems = [];
    plan.blocks.forEach(function (blk) {
      blk.exerciseIds.forEach(function (exId) {
        const ex = resolveExercise(exId);
        if (ex) {
          queueItems.push({
            blockLabel: blk.label,
            exerciseId: ex.id
          });
        }
      });
    });

    if (!queueItems.length) return;

    activeWorkout = {
      sessionIndex: plan.sessionIndex,
      mode: plan.mode,
      title: plan.title,
      muscles: plan.muscles.slice(),
      queue: queueItems,
      currentExerciseIdx: 0,
      currentSteps: [],
      currentStepIdx: 0,
      stepTotalSec: 30,
      stepRemainingSec: 30,
      isPaused: false,
      selectedFeedback: 'bien',
      startedAtMs: Date.now(),
      completedExercisesCount: 0,
      announcedSegmentAlertKey: ''
    };

    document.body.setAttribute('data-session-active', 'true');
    const playerEl = byId('workout-player');
    if (playerEl) {
      playerEl.hidden = false;
    }

    loadPlayerExercise(0);
  }

  function startRoomBreakSession() {
    if (!global.TitanData || !global.TitanData.buildRoomBreakPlan || !progressState || !settings) {
      return;
    }

    if (global.TitanVoice) {
      global.TitanVoice.unlockAll();
      global.TitanVoice.requestWakeLock();
    }

    const todayIso = toLocalDateIso(new Date());
    const trainedMainToday = hasMainWorkoutOnDate(todayIso);

    const plan = global.TitanData.buildRoomBreakPlan({
      roomBreaksTotal: progressState.roomBreaksTotal || 0,
      roomBreakLevel: settings.roomBreakLevel || 'auto',
      durationMode: settings.roomBreakDuration || 'corta',
      circuitIndex: selectedRoomCircuitOverride,
      trainedMainToday: trainedMainToday,
      lastRoomBreakIndex: progressState.lastRoomBreakIndex
    });

    const queueItems = [];
    plan.blocks.forEach(function (blk) {
      blk.exerciseIds.forEach(function (exId) {
        const ex = resolveExercise(exId);
        if (ex) {
          queueItems.push({
            blockLabel: blk.label,
            exerciseId: ex.id
          });
        }
      });
    });

    if (!queueItems.length) return;

    activeWorkout = {
      sessionIndex: progressState.lastSessionIndex,
      circuitIndex: plan.circuitIndex,
      roomLevel: plan.level,
      roomWorkSec: plan.workSec,
      roomRestSec: plan.restSec,
      mode: 'pieza',
      title: plan.title,
      muscles: plan.muscles.slice(),
      queue: queueItems,
      currentExerciseIdx: 0,
      currentSteps: [],
      currentStepIdx: 0,
      stepTotalSec: plan.workSec,
      stepRemainingSec: plan.workSec,
      isPaused: false,
      selectedFeedback: 'bien',
      startedAtMs: Date.now(),
      completedExercisesCount: 0,
      announcedSegmentAlertKey: ''
    };

    document.body.setAttribute('data-session-active', 'true');
    const playerEl = byId('workout-player');
    if (playerEl) {
      playerEl.hidden = false;
    }

    loadPlayerExercise(0);
  }

  function showPlayerStage(stageName) {
    const activeStage = byId('player-active-stage');
    const transitionStage = byId('player-transition-stage');
    const victoryStage = byId('player-victory-stage');

    if (activeStage) activeStage.hidden = stageName !== 'active';
    if (transitionStage) transitionStage.hidden = stageName !== 'transition';
    if (victoryStage) victoryStage.hidden = stageName !== 'victory';
  }

  function updateSessionOverallProgress() {
    if (!activeWorkout) return;
    const fill = byId('player-session-progress');
    if (!fill) return;
    const totalEx = Math.max(1, activeWorkout.queue.length);
    const stepFrac =
      activeWorkout.currentSteps.length > 0
        ? activeWorkout.currentStepIdx / activeWorkout.currentSteps.length
        : 0;
    const pct = Math.min(
      100,
      Math.round(((activeWorkout.currentExerciseIdx + stepFrac) / totalEx) * 100)
    );
    fill.style.width = pct + '%';
  }

  function loadPlayerExercise(queueIndex, fromTimerEnd) {
    if (!activeWorkout) return;
    stopTransitionInterval();
    activeWorkout.inTransitionStage = false;
    activeWorkout.isTransitionPaused = false;
    const item = activeWorkout.queue[queueIndex];
    if (!item) {
      completeWorkoutToVictory();
      return;
    }

    revokeBucketUrls('player');
    const ex = resolveExercise(item.exerciseId);
    if (!ex) {
      completeWorkoutToVictory();
      return;
    }

    const nextItemInQueue = activeWorkout.queue[queueIndex + 1] || null;
    const nextExObj = nextItemInQueue ? resolveExercise(nextItemInQueue.exerciseId) : null;

    const built = buildExerciseTimelineSteps(
      ex,
      activeWorkout.mode,
      progressState ? progressState.activeWildcard : null,
      nextExObj ? nextExObj.name : ''
    );

    activeWorkout.currentExerciseIdx = queueIndex;
    activeWorkout.currentExercise = ex;
    activeWorkout.currentSteps = built.steps;
    activeWorkout.currentStepIdx = 0;
    activeWorkout.isPaused = false;
    activeWorkout.selectedFeedback = 'bien';

    const blockLabelEl = byId('player-block-label');
    if (blockLabelEl) {
      blockLabelEl.textContent = item.blockLabel;
    }

    const nameEl = byId('player-exercise-name');
    if (nameEl) {
      nameEl.textContent = ex.name;
    }

    const mediaBox = byId('player-media-box');
    if (mediaBox) {
      mediaBox.setAttribute('data-media-type', ex.mediaType || 'image');
    }
    const media = resolveMediaUrlForBucket(ex, 'player');
    applyMediaToElements(byId('player-image'), byId('player-video'), media, ex.name);

    showPlayerStage('active');
    syncPauseButtonUI();
    startPlayerStep(0, Boolean(fromTimerEnd));
  }

  function startPlayerStep(stepIdx, fromTimerEnd) {
    if (!activeWorkout) return;
    const step = activeWorkout.currentSteps[stepIdx];
    if (!step) {
      onCurrentExerciseFinished(fromTimerEnd);
      return;
    }

    activeWorkout.currentStepIdx = stepIdx;
    activeWorkout.stepTotalSec = Math.max(1, step.durationSec);
    activeWorkout.stepRemainingSec = activeWorkout.stepTotalSec;
    activeWorkout.stepStartedAtMs = Date.now();
    activeWorkout.stepPausedAccumMs = 0;
    activeWorkout.pauseStartedAtMs = 0;
    activeWorkout.announcedSegmentAlertKey = '';
    activeWorkout.announcedPreAlert = {};
    activeWorkout.announcedChange = { 0: true };
    activeWorkout.lastAnnouncedSegmentIdx = 0;

    const pillEl = byId('player-phase-pill');
    if (pillEl) {
      pillEl.textContent = step.pill;
      pillEl.classList.toggle('work', step.kind === 'work');
      pillEl.classList.toggle('rest', step.kind !== 'work');
    }

    const cueEl = byId('player-subtitle-cue');
    if (cueEl) {
      cueEl.textContent = step.cue;
    }

    const treadmillBadge = byId('player-treadmill-badge');
    if (treadmillBadge) {
      treadmillBadge.classList.remove('level-flash');
      if (step.isTreadmill && Array.isArray(step.treadmillSegments) && step.treadmillSegments.length) {
        treadmillBadge.hidden = false;
        treadmillBadge.textContent = 'Nivel ' + step.treadmillSegments[0].level;
      } else {
        treadmillBadge.hidden = true;
      }
    }

    if (global.TitanVoice) {
      if (!fromTimerEnd) {
        if (step.kind === 'work') {
          global.TitanVoice.playPhaseChime('start');
        } else if (step.kind === 'side_switch') {
          global.TitanVoice.playPhaseChime('side_switch');
        } else {
          global.TitanVoice.playPhaseChime('rest');
        }
      }
      if (step.voiceIntro) {
        global.TitanVoice.speak(step.voiceIntro, {
          interrupt: true,
          delayMs: fromTimerEnd ? 380 : 0
        });
      }
    }

    updateStepTimerUI();
    updateSessionOverallProgress();
    ensurePlayerIntervalRunning();
  }

  function triggerTreadmillBadgeFlash(badgeEl) {
    if (!badgeEl) return;
    if (treadmillFlashTimeout) {
      clearTimeout(treadmillFlashTimeout);
      treadmillFlashTimeout = null;
    }
    badgeEl.classList.remove('level-flash');
    void badgeEl.offsetWidth;
    badgeEl.classList.add('level-flash');
    treadmillFlashTimeout = setTimeout(function () {
      badgeEl.classList.remove('level-flash');
      treadmillFlashTimeout = null;
    }, 2200);
  }

  function updateTreadmillSegmentState(step, overrideElapsedSec) {
    if (!activeWorkout || !step || !step.isTreadmill || !Array.isArray(step.treadmillSegments)) {
      return;
    }

    const wallElapsed = activeWorkout.stepStartedAtMs
      ? Math.max(
          0,
          Math.floor(
            (Date.now() -
              activeWorkout.stepStartedAtMs -
              (activeWorkout.stepPausedAccumMs || 0)) /
              1000
          )
        )
      : 0;
    const remElapsed = Math.max(0, activeWorkout.stepTotalSec - activeWorkout.stepRemainingSec);
    const elapsed =
      typeof overrideElapsedSec === 'number'
        ? Math.max(0, overrideElapsedSec)
        : Math.max(wallElapsed, remElapsed);

    activeWorkout.stepRemainingSec = Math.max(0, activeWorkout.stepTotalSec - elapsed);

    let cursor = 0;
    let activeSegIndex = step.treadmillSegments.length - 1;
    let secLeftInSeg = 0;

    for (let i = 0; i < step.treadmillSegments.length; i += 1) {
      const segDur = step.treadmillSegments[i].seconds;
      if (elapsed < cursor + segDur) {
        activeSegIndex = i;
        secLeftInSeg = cursor + segDur - elapsed;
        break;
      }
      cursor += segDur;
    }

    const curSeg = step.treadmillSegments[activeSegIndex];
    const nextSeg = step.treadmillSegments[activeSegIndex + 1] || null;
    const badge = byId('player-treadmill-badge');
    const cueEl = byId('player-subtitle-cue');

    if (badge && curSeg) {
      badge.hidden = false;
      badge.textContent = 'Nivel ' + curSeg.level;
    }

    if (!activeWorkout.announcedPreAlert) {
      activeWorkout.announcedPreAlert = {};
    }
    if (!activeWorkout.announcedChange) {
      activeWorkout.announcedChange = { 0: true };
    }
    if (typeof activeWorkout.lastAnnouncedSegmentIdx !== 'number') {
      activeWorkout.lastAnnouncedSegmentIdx = 0;
    }

    if (
      activeSegIndex > activeWorkout.lastAnnouncedSegmentIdx &&
      !activeWorkout.announcedChange[activeSegIndex]
    ) {
      const prevSeg = step.treadmillSegments[activeWorkout.lastAnnouncedSegmentIdx] || curSeg;
      activeWorkout.announcedChange[activeSegIndex] = true;
      activeWorkout.lastAnnouncedSegmentIdx = activeSegIndex;

      const actionPhrase =
        curSeg.level > prevSeg.level
          ? 'Sube ahora al Nivel ' + curSeg.level
          : curSeg.level < prevSeg.level
          ? 'Baja ahora al Nivel ' + curSeg.level
          : 'Mantén el Nivel ' + curSeg.level;

      const fullMsg = actionPhrase + '. ' + (curSeg.cue || '');
      if (cueEl) cueEl.textContent = fullMsg;
      triggerTreadmillBadgeFlash(badge);

      if (global.TitanVoice) {
        global.TitanVoice.playPhaseChime('level_alert');
        global.TitanVoice.speak(fullMsg, { interrupt: true });
      }
      return;
    }

    if (
      nextSeg &&
      secLeftInSeg <= 5 &&
      secLeftInSeg > 0 &&
      !activeWorkout.announcedPreAlert[activeSegIndex]
    ) {
      activeWorkout.announcedPreAlert[activeSegIndex] = true;
      const nextDirection =
        nextSeg.level > curSeg.level
          ? 'subir al Nivel ' + nextSeg.level
          : nextSeg.level < curSeg.level
          ? 'bajar al Nivel ' + nextSeg.level
          : 'seguir en Nivel ' + nextSeg.level;
      const preMsg =
        'En ' + secLeftInSeg + ' segundos prepárate para ' + nextDirection + ' en tu caminadora.';
      if (cueEl) cueEl.textContent = preMsg;
      if (global.TitanVoice) {
        global.TitanVoice.playPhaseChime('level_alert');
        global.TitanVoice.speak(preMsg, { interrupt: true });
      }
    }
  }

  function updateStepTimerUI() {
    if (!activeWorkout) return;
    const digitsEl = byId('player-timer-digits');
    const progEl = byId('player-timer-progress');

    if (digitsEl) {
      digitsEl.textContent = formatTimerClock(activeWorkout.stepRemainingSec);
    }
    if (progEl) {
      const ratio =
        1 - activeWorkout.stepRemainingSec / Math.max(1, activeWorkout.stepTotalSec);
      const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
      progEl.style.width = pct + '%';
    }
  }

  function ensurePlayerIntervalRunning() {
    if (playerTickInterval) {
      clearInterval(playerTickInterval);
    }
    playerTickInterval = setInterval(function () {
      if (!activeWorkout || activeWorkout.isPaused) return;

      const wallElapsedSec = activeWorkout.stepStartedAtMs
        ? Math.max(
            0,
            Math.floor(
              (Date.now() -
                activeWorkout.stepStartedAtMs -
                (activeWorkout.stepPausedAccumMs || 0)) /
                1000
            )
          )
        : 0;
      const decRem = Math.max(0, activeWorkout.stepRemainingSec - 1);
      const wallRem = Math.max(0, activeWorkout.stepTotalSec - wallElapsedSec);
      activeWorkout.stepRemainingSec = Math.min(decRem, wallRem);

      const currentStep = activeWorkout.currentSteps[activeWorkout.currentStepIdx];

      if (currentStep && currentStep.isTreadmill) {
        updateTreadmillSegmentState(currentStep);
      }

      updateStepTimerUI();

      if (activeWorkout.stepRemainingSec <= 3 && activeWorkout.stepRemainingSec >= 0) {
        if (global.TitanVoice) {
          global.TitanVoice.playCountdownBeep(activeWorkout.stepRemainingSec);
        }
      }

      if (activeWorkout.stepRemainingSec <= 0) {
        const nextIdx = activeWorkout.currentStepIdx + 1;
        if (nextIdx < activeWorkout.currentSteps.length) {
          startPlayerStep(nextIdx, true);
        } else {
          onCurrentExerciseFinished(true);
        }
      }
    }, 1000);
  }

  function stopTransitionInterval() {
    if (transitionTimerInterval) {
      clearInterval(transitionTimerInterval);
      transitionTimerInterval = null;
    }
  }

  function stopPlayerInterval() {
    if (playerTickInterval) {
      clearInterval(playerTickInterval);
      playerTickInterval = null;
    }
    stopTransitionInterval();
  }

  function syncPauseButtonUI() {
    const pauseBtn = byId('btn-player-pause');
    if (!pauseBtn || !activeWorkout) return;
    pauseBtn.textContent = activeWorkout.isPaused ? '▶ Seguir' : '⏸ Pausar';
  }

  function togglePlayerPause() {
    if (!activeWorkout) return;
    if (activeWorkout.inTransitionStage) {
      toggleTransitionPause();
      return;
    }
    activeWorkout.isPaused = !activeWorkout.isPaused;
    if (activeWorkout.isPaused) {
      activeWorkout.pauseStartedAtMs = Date.now();
    } else if (activeWorkout.pauseStartedAtMs > 0) {
      activeWorkout.stepPausedAccumMs =
        (activeWorkout.stepPausedAccumMs || 0) + (Date.now() - activeWorkout.pauseStartedAtMs);
      activeWorkout.pauseStartedAtMs = 0;
    }
    syncPauseButtonUI();

    const vid = byId('player-video');
    if (activeWorkout.isPaused) {
      if (global.TitanVoice) global.TitanVoice.pauseAll();
      if (vid && !vid.hidden) {
        try {
          vid.pause();
        } catch (_) {}
      }
    } else {
      if (global.TitanVoice) global.TitanVoice.resumeAll();
      if (vid && !vid.hidden) {
        const p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    }
  }

  function skipCurrentPlayerStep() {
    if (!activeWorkout) return;
    activeWorkout.isPaused = false;
    syncPauseButtonUI();

    const nextIdx = activeWorkout.currentStepIdx + 1;
    if (nextIdx < activeWorkout.currentSteps.length) {
      startPlayerStep(nextIdx);
    } else {
      onCurrentExerciseFinished();
    }
  }

  function formatNextExercisePrescriptionText(ex) {
    if (!ex) return '';
    const presc = getEffectivePrescription(
      ex,
      activeWorkout ? activeWorkout.mode : 'completa',
      progressState ? progressState.activeWildcard : null
    );
    if (ex.isTreadmill) {
      return 'Caminadora P0-MANUAL · Niveles enteros guiados por voz';
    }
    if (ex.isTimed) {
      return presc.sets + (presc.sets === 1 ? ' bloque de ' : ' series de ') + presc.seconds + ' segundos';
    }
    return (
      presc.sets +
      (presc.sets === 1 ? ' serie de ' : ' series de ') +
      presc.reps +
      ' repeticiones' +
      (ex.unilateral ? ' por cada lado' : '')
    );
  }

  function onCurrentExerciseFinished(fromTimerEnd) {
    if (!activeWorkout) return;
    stopPlayerInterval();
    activeWorkout.completedExercisesCount += 1;

    const nextQueueIdx = activeWorkout.currentExerciseIdx + 1;
    if (nextQueueIdx >= activeWorkout.queue.length) {
      if (activeWorkout.mode === 'pieza') {
        completeWorkoutToVictory();
      } else {
        applyExerciseFeedbackAndAdvance(true);
      }
      return;
    }

    if (activeWorkout.mode === 'pieza') {
      loadPlayerExercise(nextQueueIdx, Boolean(fromTimerEnd));
      return;
    }

    revokeBucketUrls('transition');
    activeWorkout.selectedFeedback = 'bien';

    let restBetweenSec =
      activeWorkout.mode === 'corta' ? 45 : activeWorkout.mode === 'micro5m' ? 30 : 60;
    if (progressState && progressState.activeWildcard === 'wc_aire_extra') {
      restBetweenSec += 15;
    }

    activeWorkout.inTransitionStage = true;
    activeWorkout.isTransitionPaused = false;
    activeWorkout.transitionTotalSec = restBetweenSec;
    activeWorkout.transitionRemainingSec = restBetweenSec;
    activeWorkout.transitionStartedAtMs = Date.now();
    activeWorkout.transitionPausedAccumMs = 0;
    activeWorkout.transitionPauseStartedAtMs = 0;

    const doneTitleEl = byId('transition-completed-title');
    if (doneTitleEl && activeWorkout.currentExercise) {
      doneTitleEl.textContent = '¡Terminaste: ' + activeWorkout.currentExercise.name + '!';
    }

    const fbGroup = byId('feedback-group');
    if (fbGroup) {
      fbGroup.querySelectorAll('.feedback-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-feedback') === 'bien');
      });
    }

    renderTransitionNextPreview();
    syncTransitionPauseUI();
    updateTransitionTimerUI();
    showPlayerStage('transition');
    updateSessionOverallProgress();
    ensureTransitionIntervalRunning();

    const nextEx = resolveExercise(activeWorkout.queue[nextQueueIdx].exerciseId);
    if (global.TitanVoice) {
      if (!fromTimerEnd) {
        global.TitanVoice.playPhaseChime('exercise_done');
      }
      global.TitanVoice.speak(
        '¡Muy bien hecho! Descansa ' +
          restBetweenSec +
          ' segundos. Sigue ' +
          (nextEx ? nextEx.name : 'el próximo movimiento') +
          ', empieza solo al terminar la cuenta.',
        { interrupt: true, delayMs: fromTimerEnd ? 380 : 0 }
      );
    }
  }

  function updateTransitionTimerUI() {
    if (!activeWorkout) return;
    const digitsEl = byId('transition-timer-digits');
    const progEl = byId('transition-timer-progress');
    if (digitsEl) {
      digitsEl.textContent = formatTimerClock(activeWorkout.transitionRemainingSec || 0);
    }
    if (progEl) {
      const total = Math.max(1, activeWorkout.transitionTotalSec || 60);
      const ratio = 1 - (activeWorkout.transitionRemainingSec || 0) / total;
      const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
      progEl.style.width = pct + '%';
    }
  }

  function syncTransitionPauseUI() {
    const btn = byId('btn-transition-pause');
    const lbl = byId('transition-rest-label');
    if (!activeWorkout) return;
    const paused = Boolean(activeWorkout.isTransitionPaused);
    if (btn) {
      btn.textContent = paused ? '▶ Reanudar descanso' : '⏸ Pausar descanso';
    }
    if (lbl) {
      lbl.textContent = paused
        ? 'Descanso en pausa · Toca reanudar cuando quieras'
        : 'Descanso automático · El siguiente empieza solo';
    }
  }

  function toggleTransitionPause() {
    if (!activeWorkout || !activeWorkout.inTransitionStage) return;
    activeWorkout.isTransitionPaused = !activeWorkout.isTransitionPaused;
    if (activeWorkout.isTransitionPaused) {
      activeWorkout.transitionPauseStartedAtMs = Date.now();
      if (global.TitanVoice) global.TitanVoice.pauseAll();
    } else {
      if (activeWorkout.transitionPauseStartedAtMs > 0) {
        activeWorkout.transitionPausedAccumMs =
          (activeWorkout.transitionPausedAccumMs || 0) +
          (Date.now() - activeWorkout.transitionPauseStartedAtMs);
        activeWorkout.transitionPauseStartedAtMs = 0;
      }
      if (global.TitanVoice) global.TitanVoice.resumeAll();
    }
    syncTransitionPauseUI();
  }

  function ensureTransitionIntervalRunning() {
    stopTransitionInterval();
    transitionTimerInterval = setInterval(function () {
      if (!activeWorkout || !activeWorkout.inTransitionStage || activeWorkout.isTransitionPaused) {
        return;
      }
      const wallElapsedSec = activeWorkout.transitionStartedAtMs
        ? Math.max(
            0,
            Math.floor(
              (Date.now() -
                activeWorkout.transitionStartedAtMs -
                (activeWorkout.transitionPausedAccumMs || 0)) /
                1000
            )
          )
        : 0;
      const decRem = Math.max(0, (activeWorkout.transitionRemainingSec || 0) - 1);
      const wallRem = Math.max(0, (activeWorkout.transitionTotalSec || 60) - wallElapsedSec);
      activeWorkout.transitionRemainingSec = Math.min(decRem, wallRem);

      updateTransitionTimerUI();

      if (
        activeWorkout.transitionRemainingSec <= 3 &&
        activeWorkout.transitionRemainingSec >= 0 &&
        global.TitanVoice
      ) {
        global.TitanVoice.playCountdownBeep(activeWorkout.transitionRemainingSec);
      }

      if (activeWorkout.transitionRemainingSec <= 0) {
        stopTransitionInterval();
        activeWorkout.inTransitionStage = false;
        applyExerciseFeedbackAndAdvance(false, true);
      }
    }, 1000);
  }

  function renderTransitionNextPreview() {
    if (!activeWorkout) return;
    const nextItem = activeWorkout.queue[activeWorkout.currentExerciseIdx + 1];
    if (!nextItem) return;

    revokeBucketUrls('transition');
    const nextEx = resolveExercise(nextItem.exerciseId);
    if (!nextEx) return;

    const nextNameEl = byId('transition-next-name');
    const nextPrescEl = byId('transition-next-prescription');
    const swapBtn = byId('btn-swap-softer');

    if (nextNameEl) nextNameEl.textContent = nextEx.name;
    if (nextPrescEl) nextPrescEl.textContent = formatNextExercisePrescriptionText(nextEx);

    const media = resolveMediaUrlForBucket(nextEx, 'transition');
    applyMediaToElements(
      byId('transition-next-img'),
      byId('transition-next-video'),
      media,
      nextEx.name
    );

    if (swapBtn) {
      const hasDistinctSofter =
        nextEx.softAlternativeId && nextEx.softAlternativeId !== nextEx.id;
      swapBtn.disabled = !hasDistinctSofter;
      swapBtn.textContent = hasDistinctSofter
        ? '🌿 Cambiar por uno más suave'
        : '🌿 Ya estás en la opción más suave';
    }
  }

  function swapNextExerciseToSofter() {
    if (!activeWorkout) return;
    const nextQueueIdx = activeWorkout.currentExerciseIdx + 1;
    const nextItem = activeWorkout.queue[nextQueueIdx];
    if (!nextItem) return;

    const currentNext = resolveExercise(nextItem.exerciseId);
    if (!currentNext || !currentNext.softAlternativeId) return;

    const softerEx = resolveExercise(currentNext.softAlternativeId);
    if (!softerEx) return;

    nextItem.exerciseId = softerEx.id;
    renderTransitionNextPreview();

    if (global.TitanVoice) {
      global.TitanVoice.playPhaseChime('start');
      global.TitanVoice.speak('Listo, cambiamos a ' + softerEx.name + ', más suave y cómodo.', {
        interrupt: true
      });
    }
  }

  async function applyExerciseFeedbackAndAdvance(finishAfter, fromTimerEnd) {
    if (!activeWorkout || !global.TitanStore || !progressState) return;
    stopTransitionInterval();
    activeWorkout.inTransitionStage = false;
    activeWorkout.isTransitionPaused = false;

    const doneEx = activeWorkout.currentExercise;
    if (doneEx && !doneEx.isTreadmill) {
      const map = Object.assign({}, progressState.exerciseProgress || {});
      const prev = map[doneEx.id] || {
        reps: doneEx.defaultReps || 10,
        sets: doneEx.defaultSets || 3,
        seconds: doneEx.defaultSeconds || 35,
        phaseSecondsDelta: 0,
        streakSoft: 0
      };

      const fb = activeWorkout.selectedFeedback || 'bien';
      if (doneEx.phase1Prescription && doneEx.phase2Prescription) {
        const curDelta = typeof prev.phaseSecondsDelta === 'number' ? prev.phaseSecondsDelta : 0;
        if (fb === 'suave') {
          const nextStreak = (prev.streakSoft || 0) + 1;
          if (nextStreak >= 2) {
            prev.phaseSecondsDelta = Math.min(2, curDelta + 1);
            prev.streakSoft = 0;
          } else {
            prev.streakSoft = nextStreak;
          }
        } else if (fb === 'duro') {
          prev.streakSoft = 0;
          prev.phaseSecondsDelta = Math.max(-2, curDelta - 1);
        } else {
          prev.streakSoft = 0;
        }
      } else {
        if (fb === 'suave') {
          const nextStreak = (prev.streakSoft || 0) + 1;
          if (nextStreak >= 2) {
            if (doneEx.isTimed) {
              prev.seconds = Math.min(75, (prev.seconds || 35) + 5);
            } else {
              prev.reps = Math.min(18, (prev.reps || 10) + 1);
            }
            prev.streakSoft = 0;
          } else {
            prev.streakSoft = nextStreak;
          }
        } else if (fb === 'duro') {
          prev.streakSoft = 0;
          if (doneEx.isTimed) {
            prev.seconds = Math.max(20, (prev.seconds || 35) - 5);
          } else {
            prev.reps = Math.max(6, (prev.reps || 10) - 1);
          }
        } else {
          prev.streakSoft = 0;
        }
      }

      map[doneEx.id] = prev;
      progressState = await global.TitanStore.saveProgressState({
        exerciseProgress: map
      });
    }

    if (finishAfter) {
      await completeWorkoutToVictory();
    } else {
      loadPlayerExercise(activeWorkout.currentExerciseIdx + 1, Boolean(fromTimerEnd));
    }
  }

  async function completeWorkoutToVictory() {
    if (!activeWorkout || !global.TitanStore) return;
    stopPlayerInterval();
    revokeBucketUrls('player');
    revokeBucketUrls('transition');

    const elapsedMinutes = Math.max(
      1,
      Math.round((Date.now() - activeWorkout.startedAtMs) / 60000)
    );
    const todayIso = toLocalDateIso(new Date());
    const isRoomBreak = activeWorkout.mode === 'pieza';
    const breaksBeforeToday = isRoomBreak ? countRoomBreaksOnDate(todayIso) : 0;

    const pointsEarned = isRoomBreak
      ? breaksBeforeToday < 3
        ? 15
        : 0
      : activeWorkout.mode === 'micro5m'
      ? 15
      : activeWorkout.mode === 'corta'
      ? 25
      : 35;

    const savedHistory = await global.TitanStore.addHistoryEntry({
      date: todayIso,
      sessionIndex: activeWorkout.sessionIndex,
      title: activeWorkout.title,
      mode: activeWorkout.mode,
      durationMinutes: elapsedMinutes,
      pointsEarned: pointsEarned,
      muscles: activeWorkout.muscles.slice(),
      exercisesDone: activeWorkout.completedExercisesCount
    });
    historyList.unshift(savedHistory);

    let roomLeveledUpTo = 0;
    let unlockedPhaseTwo = false;
    if (isRoomBreak) {
      const prevBreaksTotal = progressState ? progressState.roomBreaksTotal || 0 : 0;
      const nextBreaksTotal = prevBreaksTotal + 1;
      if (
        (!settings || settings.roomBreakLevel === 'auto' || !settings.roomBreakLevel) &&
        global.TitanData &&
        global.TitanData.resolveRoomBreakLevel
      ) {
        const prevLvl = global.TitanData.resolveRoomBreakLevel(prevBreaksTotal, 'auto');
        const nextLvl = global.TitanData.resolveRoomBreakLevel(nextBreaksTotal, 'auto');
        if (nextLvl > prevLvl) {
          roomLeveledUpTo = nextLvl;
        }
      }
      progressState = await global.TitanStore.saveProgressState({
        lastRoomBreakIndex:
          typeof activeWorkout.circuitIndex === 'number'
            ? activeWorkout.circuitIndex
            : progressState.lastRoomBreakIndex,
        roomBreaksTotal: nextBreaksTotal,
        roomBreaksTodayDate: todayIso,
        roomBreaksTodayCount: breaksBeforeToday + 1
      });
      selectedRoomCircuitOverride = null;
    } else {
      const prevMainTotal = progressState ? progressState.completedTotal || 0 : 0;
      const newTotal = prevMainTotal + 1;
      if (prevMainTotal < 8 && newTotal >= 8) {
        unlockedPhaseTwo = true;
      }
      progressState = await global.TitanStore.saveProgressState({
        lastSessionIndex: activeWorkout.sessionIndex,
        completedTotal: newTotal,
        lastWorkoutDate: todayIso,
        activeWildcard: null
      });
    }

    if (pointsEarned > 0) {
      wallet = await global.TitanStore.saveWallet({
        points: (wallet ? wallet.points : 0) + pointsEarned
      });
    }

    const fill = byId('player-session-progress');
    if (fill) fill.style.width = '100%';

    const vicTitle = byId('victory-title');
    const vicSub = byId('victory-subtitle');
    const vicDur = byId('victory-duration');
    const vicPts = byId('victory-points-earned');
    const vicTags = byId('victory-muscles-tags');

    if (vicTitle) {
      vicTitle.textContent = isRoomBreak
        ? '¡Pausa en la pieza lista!'
        : unlockedPhaseTwo
        ? '¡Desbloqueaste la Fase 2!'
        : '¡Lo lograste hoy!';
    }
    if (vicSub) {
      if (isRoomBreak) {
        vicSub.textContent = roomLeveledUpTo
          ? '¡Subiste al Nivel ' +
            roomLeveledUpTo +
            ' de calistenia en la pieza! Activaste el cuerpo sin desgastarte.'
          : pointsEarned > 0
          ? 'Rompiste el rato sentado, activaste tus músculos y ya puedes seguir con toda la energía.'
          : '¡Gran constancia hoy! Ya habías sumado el tope diario de 45 pts en pausas, y esta suma para tu nivel.';
      } else if (unlockedPhaseTwo) {
        vicSub.textContent =
          '¡Completaste tus primeras 8 sesiones! Tu cuerpo ya se adaptó y desde la próxima rutina subimos un escalón con total comodidad.';
        showUndoToast('🌟 ¡Nuevo nivel! Pasaste a la Fase 2 de tu rutina', null);
      } else {
        vicSub.textContent =
          'Tu cuerpo te lo agradece. Sumaste salud, fuerza y bienestar a tu propio ritmo.';
      }
    }
    if (vicDur) vicDur.textContent = elapsedMinutes + ' min';
    if (vicPts) vicPts.textContent = '+' + pointsEarned;

    if (vicTags) {
      vicTags.innerHTML = '';
      activeWorkout.muscles.forEach(function (m) {
        const span = document.createElement('span');
        span.className = 'tag badge-green';
        span.textContent = m;
        vicTags.appendChild(span);
      });
    }

    showPlayerStage('victory');

    if (global.TitanVoice) {
      global.TitanVoice.playPhaseChime('victory');
      const voiceVictoryMsg = isRoomBreak
        ? pointsEarned > 0
          ? '¡Excelente pausa activa! Activaste todo el cuerpo y sumaste ' +
            pointsEarned +
            ' puntos.'
          : '¡Excelente pausa activa! Tu cuerpo te agradece haberte movido.'
        : '¡Felicitaciones! Terminaste tu entrenamiento de hoy y ganaste ' +
          pointsEarned +
          ' puntos. Disfruta esta sensación de calma y energía.';
      global.TitanVoice.speak(voiceVictoryMsg, { interrupt: true });
    }
  }

  function closeWorkoutPlayer() {
    stopPlayerInterval();
    revokeBucketUrls('player');
    revokeBucketUrls('transition');

    const pVid = byId('player-video');
    if (pVid) {
      try {
        pVid.pause();
      } catch (_) {}
      pVid.removeAttribute('src');
    }
    const tVid = byId('transition-next-video');
    if (tVid) {
      try {
        tVid.pause();
      } catch (_) {}
      tVid.removeAttribute('src');
    }

    if (global.TitanVoice) {
      global.TitanVoice.cancelSpeech();
      global.TitanVoice.releaseWakeLock();
    }

    activeWorkout = null;
    document.body.setAttribute('data-session-active', 'false');
    const playerEl = byId('workout-player');
    if (playerEl) {
      playerEl.hidden = true;
    }

    renderRutinaView();
    if (currentTab === 'calendario') renderCalendarView();
    if (currentTab === 'cupones') renderCuponesView();
  }

  // ==========================================================
  // RESPALDO EXPORTAR / IMPORTAR JSON
  // ==========================================================
  async function handleExportBackup() {
    if (!global.TitanStore) return;
    try {
      const data = await global.TitanStore.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'titan-forge-copia-' + toLocalDateIso(new Date()) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
      showUndoToast('✓ Copia de seguridad descargada', null);
    } catch (_) {}
  }

  async function handleImportBackupFile(file) {
    if (!file || !global.TitanStore) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await global.TitanStore.importBackup(parsed);
      await hydrateAllFromStore();
      applyGlobalSettingsToDOM();
      switchTab(currentTab);
      showUndoToast('✓ Tus datos fueron recuperados con éxito', null);
    } catch (_) {
      showUndoToast('No se pudo leer ese archivo de copia', null);
    }
  }

  // ==========================================================
  // EVENT LISTENERS (100% DEL CONTRATO DOM V2)
  // ==========================================================
  function bindEvents() {
    // Wake lock badge listener
    if (global.TitanVoice) {
      global.TitanVoice.onWakeLockChange(function (isActive) {
        const wlBadge = byId('wake-lock-badge');
        if (wlBadge) {
          wlBadge.classList.toggle('active', Boolean(isActive));
        }
      });
    }

    // Onboarding
    const onbOverlay = byId('onboarding-overlay');
    if (onbOverlay) {
      onbOverlay.addEventListener('click', async function (evt) {
        const fontBtn = evt.target.closest('.font-choice-btn');
        if (fontBtn) {
          const font = fontBtn.getAttribute('data-font') || 'normal';
          settings = await global.TitanStore.saveSettings({ fontSize: font });
          syncOnboardingSelections();
          applyGlobalSettingsToDOM();
          return;
        }

        const focusBtn = evt.target.closest('.profile-choice-btn');
        if (focusBtn) {
          const focus = focusBtn.getAttribute('data-focus') || 'activo';
          settings = await global.TitanStore.saveSettings({ focus: focus });
          syncOnboardingSelections();
          renderRutinaView();
          return;
        }

        const paceBtn = evt.target.closest('.pace-choice-btn');
        if (paceBtn) {
          const pace = paceBtn.getAttribute('data-pace') || 'medio';
          settings = await global.TitanStore.saveSettings({ pace: pace });
          syncOnboardingSelections();
          applyGlobalSettingsToDOM();
        }
      });
    }

    const onbNext1 = byId('btn-onb-next-1');
    if (onbNext1) {
      onbNext1.addEventListener('click', function () {
        showOnboardingStep(2);
      });
    }

    const onbBack2 = byId('btn-onb-back-2');
    if (onbBack2) {
      onbBack2.addEventListener('click', function () {
        showOnboardingStep(1);
      });
    }

    const onbNext2 = byId('btn-onb-next-2');
    if (onbNext2) {
      onbNext2.addEventListener('click', function () {
        showOnboardingStep(3);
      });
    }

    const onbBack3 = byId('btn-onb-back-3');
    if (onbBack3) {
      onbBack3.addEventListener('click', function () {
        showOnboardingStep(2);
      });
    }

    const onbFinish = byId('btn-onb-finish');
    if (onbFinish) {
      onbFinish.addEventListener('click', async function () {
        if (global.TitanVoice) {
          global.TitanVoice.unlockAll();
          global.TitanVoice.playPhaseChime('start');
          global.TitanVoice.speak('Sonido listo. Empecemos cuando quieras, a tu propio ritmo.');
        }
        settings = await global.TitanStore.saveSettings({ onboardingCompleted: true });
        if (onbOverlay) {
          onbOverlay.hidden = true;
        }
        renderRutinaView();
      });
    }

    // Bottom Navigation
    const bottomNav = byId('bottom-nav');
    if (bottomNav) {
      bottomNav.addEventListener('click', function (evt) {
        const tabBtn = evt.target.closest('.nav-tab');
        if (!tabBtn) return;
        const tab = tabBtn.getAttribute('data-tab');
        if (tab) {
          switchTab(tab);
        }
      });
    }

    // Calendario
    const prevMonthBtn = byId('cal-prev-month');
    if (prevMonthBtn) {
      prevMonthBtn.addEventListener('click', function () {
        calendarCursor.month -= 1;
        if (calendarCursor.month < 0) {
          calendarCursor.month = 11;
          calendarCursor.year -= 1;
        }
        renderCalendarView();
      });
    }

    const nextMonthBtn = byId('cal-next-month');
    if (nextMonthBtn) {
      nextMonthBtn.addEventListener('click', function () {
        calendarCursor.month += 1;
        if (calendarCursor.month > 11) {
          calendarCursor.month = 0;
          calendarCursor.year += 1;
        }
        renderCalendarView();
      });
    }

    const calGrid = byId('cal-grid');
    if (calGrid) {
      calGrid.addEventListener('click', function (evt) {
        const dayBtn = evt.target.closest('.cal-day');
        if (!dayBtn) return;
        const dateIso = dayBtn.getAttribute('data-date');
        if (dateIso) {
          selectedCalendarDate = dateIso;
          renderCalendarView();
        }
      });
    }

    // Alimentación y Hábitos
    const habitsList = byId('daily-habits-list');
    if (habitsList) {
      habitsList.addEventListener('click', function (evt) {
        const card = evt.target.closest('.habit-card');
        if (!card) return;
        const key = card.getAttribute('data-habit');
        if (key) {
          toggleHabit(key);
        }
      });
    }

    const toggleEquivBtn = byId('btn-toggle-equivalencias');
    if (toggleEquivBtn) {
      toggleEquivBtn.addEventListener('click', function () {
        const panel = byId('alaya-equivalencias-panel');
        if (!panel) return;
        const willShow = panel.hidden;
        panel.hidden = !willShow;
        toggleEquivBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
        toggleEquivBtn.textContent = willShow
          ? 'Ocultar lista de alimentos y medidas de casa'
          : 'Ver lista de alimentos y medidas de casa';
      });
    }

    const alayaFilters = byId('alaya-group-filters');
    if (alayaFilters) {
      alayaFilters.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-alaya-group]');
        if (!btn) return;
        selectedAlayaGroup = btn.getAttribute('data-alaya-group') || 'todos';
        renderAlayaEquivalencias();
      });
    }

    // Rutina
    const startTodayBtn = byId('btn-start-today');
    if (startTodayBtn) {
      startTodayBtn.addEventListener('click', function () {
        startWorkoutSession('completa');
      });
    }

    const startShortBtn = byId('btn-start-short-20m');
    if (startShortBtn) {
      startShortBtn.addEventListener('click', function () {
        startWorkoutSession('corta');
      });
    }

    const startMicroBtn = byId('btn-start-micro-5m');
    if (startMicroBtn) {
      startMicroBtn.addEventListener('click', function () {
        startWorkoutSession('micro5m');
      });
    }

    const startRoomBreakBtn = byId('btn-start-room-break');
    if (startRoomBreakBtn) {
      startRoomBreakBtn.addEventListener('click', function () {
        startRoomBreakSession();
      });
    }

    const roomCircuitsEl = byId('room-break-circuits');
    if (roomCircuitsEl) {
      roomCircuitsEl.addEventListener('click', function (evt) {
        const btn = evt.target.closest('.room-circuit-btn');
        if (!btn) return;
        const idx = Number(btn.getAttribute('data-circuit-index'));
        if (!isNaN(idx)) {
          selectedRoomCircuitOverride = idx;
          renderRoomBreakCard();
        }
      });
    }

    const roomDurGroup = byId('room-break-duration-group');
    if (roomDurGroup) {
      roomDurGroup.addEventListener('click', async function (evt) {
        const btn = evt.target.closest('.room-dur-btn');
        if (!btn) return;
        const dur = btn.getAttribute('data-room-dur') === 'larga' ? 'larga' : 'corta';
        settings = await global.TitanStore.saveSettings({ roomBreakDuration: dur });
        renderRoomBreakCard();
      });
    }

    // Cupones
    const wildcardsGrid = byId('wildcards-grid');
    if (wildcardsGrid) {
      wildcardsGrid.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-redeem-wildcard]');
        if (!btn) return;
        redeemWildcard(btn.getAttribute('data-redeem-wildcard'));
      });
    }

    const rewardsGrid = byId('rewards-grid');
    if (rewardsGrid) {
      rewardsGrid.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-redeem-reward]');
        if (!btn) return;
        redeemReward(btn.getAttribute('data-redeem-reward'));
      });
    }

    // Ajustes
    const settingsPaceGroup = byId('settings-pace-group');
    if (settingsPaceGroup) {
      settingsPaceGroup.addEventListener('click', async function (evt) {
        const btn = evt.target.closest('.settings-pace-btn');
        if (!btn) return;
        const pace = btn.getAttribute('data-pace') || 'medio';
        settings = await global.TitanStore.saveSettings({ pace: pace });
        applyGlobalSettingsToDOM();
      });
    }

    const settingsFontGroup = byId('settings-font-group');
    if (settingsFontGroup) {
      settingsFontGroup.addEventListener('click', async function (evt) {
        const btn = evt.target.closest('.settings-font-btn');
        if (!btn) return;
        const font = btn.getAttribute('data-font') || 'normal';
        settings = await global.TitanStore.saveSettings({ fontSize: font });
        applyGlobalSettingsToDOM();
      });
    }

    const settingsRoomLvlGroup = byId('settings-room-level-group');
    if (settingsRoomLvlGroup) {
      settingsRoomLvlGroup.addEventListener('click', async function (evt) {
        const btn = evt.target.closest('.settings-room-level-btn');
        if (!btn) return;
        const raw = btn.getAttribute('data-room-level') || 'auto';
        const val = raw === '1' || raw === '2' || raw === '3' ? Number(raw) : 'auto';
        settings = await global.TitanStore.saveSettings({ roomBreakLevel: val });
        applyGlobalSettingsToDOM();
        renderRoomBreakCard();
      });
    }

    const voiceChk = byId('toggle-voice-guide');
    if (voiceChk) {
      voiceChk.addEventListener('change', async function () {
        settings = await global.TitanStore.saveSettings({
          voiceGuide: Boolean(voiceChk.checked)
        });
        applyGlobalSettingsToDOM();
      });
    }

    const sfxChk = byId('toggle-sound-fx');
    if (sfxChk) {
      sfxChk.addEventListener('change', async function () {
        settings = await global.TitanStore.saveSettings({
          soundFx: Boolean(sfxChk.checked)
        });
        applyGlobalSettingsToDOM();
      });
    }

    const openBankBtn = byId('btn-open-bank');
    if (openBankBtn) {
      openBankBtn.addEventListener('click', function () {
        renderBankDialog();
        openSheet('dialog-bank');
      });
    }

    const openAlayaEditorBtn = byId('btn-open-alaya-editor');
    if (openAlayaEditorBtn) {
      openAlayaEditorBtn.addEventListener('click', function () {
        const desInput = byId('alaya-edit-desayuno');
        const almInput = byId('alaya-edit-almuerzo');
        const cenInput = byId('alaya-edit-cena');
        if (desInput) desInput.value = (alayaPlan && alayaPlan.desayuno) || '';
        if (almInput) almInput.value = (alayaPlan && alayaPlan.almuerzo) || '';
        if (cenInput) cenInput.value = (alayaPlan && alayaPlan.cena) || '';
        openSheet('dialog-alaya-editor');
      });
    }

    const openInstallBtn = byId('btn-open-install-guide');
    if (openInstallBtn) {
      openInstallBtn.addEventListener('click', function () {
        openSheet('dialog-install-guide');
      });
    }

    const exportBtn = byId('btn-export-backup');
    if (exportBtn) {
      exportBtn.addEventListener('click', handleExportBackup);
    }

    const importBtn = byId('btn-import-backup');
    const importInput = byId('input-import-backup');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', function () {
        importInput.value = '';
        importInput.click();
      });
      importInput.addEventListener('change', function (evt) {
        const file = evt.target.files && evt.target.files[0];
        if (file) {
          handleImportBackupFile(file);
        }
      });
    }

    // Reproductor Manos Libres
    const exitWorkoutBtn = byId('btn-exit-workout');
    if (exitWorkoutBtn) {
      exitWorkoutBtn.addEventListener('click', function () {
        if (activeWorkout) {
          if (activeWorkout.inTransitionStage && !activeWorkout.isTransitionPaused) {
            toggleTransitionPause();
          } else if (!activeWorkout.inTransitionStage && !activeWorkout.isPaused) {
            togglePlayerPause();
          }
        }
        openSheet('dialog-exit-confirm');
      });
    }

    const cancelExitBtn = byId('btn-cancel-exit');
    if (cancelExitBtn) {
      cancelExitBtn.addEventListener('click', function () {
        closeSheet('dialog-exit-confirm');
        if (activeWorkout) {
          if (activeWorkout.inTransitionStage && activeWorkout.isTransitionPaused) {
            toggleTransitionPause();
          } else if (!activeWorkout.inTransitionStage && activeWorkout.isPaused) {
            togglePlayerPause();
          }
        }
      });
    }

    const confirmExitBtn = byId('btn-confirm-exit');
    if (confirmExitBtn) {
      confirmExitBtn.addEventListener('click', async function () {
        closeSheet('dialog-exit-confirm');
        if (activeWorkout && activeWorkout.completedExercisesCount > 0 && global.TitanStore) {
          const mins = Math.max(1, Math.round((Date.now() - activeWorkout.startedAtMs) / 60000));
          const partialPts = 10;
          const rec = await global.TitanStore.addHistoryEntry({
            date: toLocalDateIso(new Date()),
            sessionIndex: activeWorkout.sessionIndex,
            title: activeWorkout.title + ' (avance parcial)',
            mode: 'micro5m',
            durationMinutes: mins,
            pointsEarned: partialPts,
            muscles: activeWorkout.muscles.slice(0, 2),
            exercisesDone: activeWorkout.completedExercisesCount
          });
          historyList.unshift(rec);
          wallet = await global.TitanStore.saveWallet({
            points: (wallet ? wallet.points : 0) + partialPts
          });
          showUndoToast('✓ Guardamos lo que avanzaste hoy (+10 pts)', null);
        }
        closeWorkoutPlayer();
      });
    }

    const muteBtn = byId('btn-player-mute');
    if (muteBtn) {
      muteBtn.addEventListener('click', async function () {
        const currentlyMuted = !settings.voiceGuide && !settings.soundFx;
        const nextActive = currentlyMuted;
        settings = await global.TitanStore.saveSettings({
          voiceGuide: nextActive,
          soundFx: nextActive
        });
        applyGlobalSettingsToDOM();
      });
    }

    const pauseBtn = byId('btn-player-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', togglePlayerPause);
    }

    const skipStepBtn = byId('btn-player-skip-step');
    if (skipStepBtn) {
      skipStepBtn.addEventListener('click', skipCurrentPlayerStep);
    }

    const feedbackGroup = byId('feedback-group');
    if (feedbackGroup) {
      feedbackGroup.addEventListener('click', function (evt) {
        const btn = evt.target.closest('.feedback-btn');
        if (!btn || !activeWorkout) return;
        const val = btn.getAttribute('data-feedback') || 'bien';
        activeWorkout.selectedFeedback = val;
        feedbackGroup.querySelectorAll('.feedback-btn').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-feedback') === val);
        });
      });
    }

    const swapSofterBtn = byId('btn-swap-softer');
    if (swapSofterBtn) {
      swapSofterBtn.addEventListener('click', swapNextExerciseToSofter);
    }

    const nextReadyBtn = byId('btn-next-exercise-ready');
    if (nextReadyBtn) {
      nextReadyBtn.addEventListener('click', function () {
        stopTransitionInterval();
        applyExerciseFeedbackAndAdvance(false);
      });
    }

    const transitionPauseBtn = byId('btn-transition-pause');
    if (transitionPauseBtn) {
      transitionPauseBtn.addEventListener('click', function () {
        toggleTransitionPause();
      });
    }

    const victoryFinishBtn = byId('btn-victory-finish');
    if (victoryFinishBtn) {
      victoryFinishBtn.addEventListener('click', function () {
        closeWorkoutPlayer();
      });
    }

    // Toast Deshacer
    const undoBtn = byId('btn-undo-action');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        const fn = undoActionFn;
        hideUndoToast();
        if (typeof fn === 'function') {
          fn();
        }
      });
    }

    // Dialog Banco de Ejercicios
    const closeBankBtn = byId('btn-close-bank');
    if (closeBankBtn) {
      closeBankBtn.addEventListener('click', function () {
        closeSheet('dialog-bank');
      });
    }

    const bankSearchInput = byId('bank-search-input');
    if (bankSearchInput) {
      bankSearchInput.addEventListener('input', function () {
        bankSearchQuery = bankSearchInput.value || '';
        renderBankDialog();
      });
    }

    const bankCatFilters = byId('bank-category-filters');
    if (bankCatFilters) {
      bankCatFilters.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-bank-cat]');
        if (!btn) return;
        selectedBankCategory = btn.getAttribute('data-bank-cat') || 'todos';
        renderBankDialog();
      });
    }

    const bankNewBtn = byId('btn-bank-new');
    if (bankNewBtn) {
      bankNewBtn.addEventListener('click', function () {
        openBankFormForExercise('');
      });
    }

    const bankListEl = byId('bank-exercises-list');
    if (bankListEl) {
      bankListEl.addEventListener('click', function (evt) {
        const editBtn = evt.target.closest('[data-edit-bank-id]');
        if (!editBtn) return;
        openBankFormForExercise(editBtn.getAttribute('data-edit-bank-id'));
      });
    }

    // Dialog Formulario Banco
    const bankMediaInput = byId('bank-input-media');
    if (bankMediaInput) {
      bankMediaInput.addEventListener('change', function (evt) {
        const file = evt.target.files && evt.target.files[0];
        if (!file) return;
        pendingBankMediaFile = file;
        revokeBucketUrls('bankForm');
        const previewUrl = URL.createObjectURL(file);
        objectUrlBuckets.bankForm.push(previewUrl);
        const previewBox = byId('bank-media-preview');
        if (previewBox) {
          const isVideo = String(file.type || '').indexOf('video') === 0;
          previewBox.innerHTML = isVideo
            ? '<video src="' + previewUrl + '" autoplay loop muted playsinline></video>'
            : '<img src="' + previewUrl + '" alt="Vista previa">';
        }
      });
    }

    const bankForm = byId('bank-form');
    const saveBankBtn = byId('btn-save-bank-item');
    if (saveBankBtn) {
      saveBankBtn.addEventListener('click', function (evt) {
        evt.preventDefault();
        saveBankFormItem();
      });
    }
    if (bankForm) {
      bankForm.addEventListener('submit', function (evt) {
        evt.preventDefault();
      });
    }

    const cancelBankFormBtn = byId('btn-cancel-bank-form');
    if (cancelBankFormBtn) {
      cancelBankFormBtn.addEventListener('click', function () {
        closeSheet('dialog-bank-form');
      });
    }

    // Dialog Editor Alaya
    const saveAlayaBtn = byId('btn-save-alaya');
    if (saveAlayaBtn) {
      saveAlayaBtn.addEventListener('click', async function () {
        const desInput = byId('alaya-edit-desayuno');
        const almInput = byId('alaya-edit-almuerzo');
        const cenInput = byId('alaya-edit-cena');

        alayaPlan = await global.TitanStore.saveAlayaPlan(
          {
            desayuno: desInput ? desInput.value.trim() : '',
            almuerzo: almInput ? almInput.value.trim() : '',
            cena: cenInput ? cenInput.value.trim() : ''
          },
          global.TitanData.ALAYA_DEFAULT_PLAN
        );
        closeSheet('dialog-alaya-editor');
        renderAlimentacionView();
        showUndoToast('✓ Tu plan de comidas fue actualizado', null);
      });
    }

    const closeAlayaBtn = byId('btn-close-alaya-editor');
    if (closeAlayaBtn) {
      closeAlayaBtn.addEventListener('click', function () {
        closeSheet('dialog-alaya-editor');
      });
    }

    // Dialog Guía de Instalación
    const closeInstallBtn = byId('btn-close-install-guide');
    if (closeInstallBtn) {
      closeInstallBtn.addEventListener('click', function () {
        closeSheet('dialog-install-guide');
      });
    }

    // Cierre al tocar backdrop en cualquier <dialog>
    ['dialog-bank', 'dialog-bank-form', 'dialog-alaya-editor', 'dialog-install-guide', 'dialog-exit-confirm'].forEach(
      function (dlgId) {
        const dlg = byId(dlgId);
        if (!dlg) return;
        dlg.addEventListener('click', function (evt) {
          if (evt.target === dlg) {
            closeSheet(dlgId);
          }
        });
      }
    );
  }

  async function hydrateAllFromStore() {
    await global.TitanStore.init();
    const [loadedSettings, loadedProgress, loadedWallet, loadedHistory, loadedHabits, loadedAlaya, loadedCustomEx] =
      await Promise.all([
        global.TitanStore.getSettings(),
        global.TitanStore.getProgressState(),
        global.TitanStore.getWallet(),
        global.TitanStore.getAllHistory(),
        global.TitanStore.getAllHabits(),
        global.TitanStore.getAlayaPlan(
          global.TitanData ? global.TitanData.ALAYA_DEFAULT_PLAN : {}
        ),
        global.TitanStore.getCustomExercises()
      ]);

    settings = loadedSettings;
    progressState = loadedProgress;
    wallet = loadedWallet;
    historyList = loadedHistory || [];
    alayaPlan = loadedAlaya;

    allHabitsMap = {};
    (loadedHabits || []).forEach(function (h) {
      if (h && h.date) {
        allHabitsMap[h.date] = h;
      }
    });

    customExercisesMap = {};
    (loadedCustomEx || []).forEach(function (ex) {
      if (ex && ex.id) {
        customExercisesMap[ex.id] = ex;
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

  async function bootstrap() {
    const mainEl = byId('app-main');
    if (mainEl) {
      mainEl.setAttribute('data-ready', 'booting');
    }

    await hydrateAllFromStore();
    bindEvents();
    applyGlobalSettingsToDOM();

    const onbOverlay = byId('onboarding-overlay');
    if (onbOverlay) {
      if (!settings.onboardingCompleted) {
        syncOnboardingSelections();
        showOnboardingStep(1);
        onbOverlay.hidden = false;
      } else {
        onbOverlay.hidden = true;
      }
    }

    renderRutinaView();
    renderAlimentacionView();
    renderCalendarView();
    await renderCuponesView();

    if (mainEl) {
      mainEl.setAttribute('data-ready', 'true');
    }

    registerServiceWorker();
  }

  if (global.document) {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
      bootstrap();
    }
  }

  global.TitanApp = {
    bootstrap: bootstrap,
    switchTab: switchTab,
    startWorkoutSession: startWorkoutSession,
    startRoomBreakSession: startRoomBreakSession,
    getEffectivePrescription: getEffectivePrescription,
    calculateSetWorkSeconds: calculateSetWorkSeconds,
    updateTreadmillSegmentState: updateTreadmillSegmentState,
    getActiveWorkout: function () {
      return activeWorkout;
    },
    setCompletedTotalForTest: async function (totalNum) {
      if (!global.TitanStore) return null;
      progressState = await global.TitanStore.saveProgressState({
        completedTotal: Number(totalNum) || 0
      });
      renderRutinaView();
      return progressState;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
