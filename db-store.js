(function (global) {
  'use strict';

  const DB_NAME = 'TitanForgeV2';
  const DB_VERSION = 1;

  const STORES = {
    exercises: { keyPath: 'id' },
    history: { keyPath: 'id' },
    state: { keyPath: 'key' },
    habits: { keyPath: 'date' },
    coupons: { keyPath: 'id' },
    alaya: { keyPath: 'id' },
    settings: { keyPath: 'id' }
  };

  let dbInstance = null;
  const memoryFallback = {
    exercises: new Map(),
    history: new Map(),
    state: new Map(),
    habits: new Map(),
    coupons: new Map(),
    alaya: new Map(),
    settings: new Map()
  };

  function requestPersistentStorage() {
    try {
      if (
        global.navigator &&
        global.navigator.storage &&
        typeof global.navigator.storage.persist === 'function'
      ) {
        global.navigator.storage.persist().catch(function () {});
      }
    } catch (_) {}
  }

  function openDatabase() {
    if (dbInstance) {
      return Promise.resolve(dbInstance);
    }
    if (!global.indexedDB) {
      return Promise.resolve(null);
    }

    return new Promise(function (resolve) {
      try {
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = function (event) {
          const db = event.target.result;
          Object.keys(STORES).forEach(function (storeName) {
            if (!db.objectStoreNames.contains(storeName)) {
              const store = db.createObjectStore(storeName, STORES[storeName]);
              if (storeName === 'history') {
                store.createIndex('by_date', 'date', { unique: false });
              }
            }
          });
        };

        req.onsuccess = function (event) {
          dbInstance = event.target.result;
          dbInstance.onversionchange = function () {
            dbInstance.close();
            dbInstance = null;
          };
          resolve(dbInstance);
        };

        req.onerror = function () {
          resolve(null);
        };

        req.onblocked = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function init() {
    requestPersistentStorage();
    await openDatabase();
    return true;
  }

  async function get(storeName, key) {
    const db = await openDatabase();
    if (!db) {
      const map = memoryFallback[storeName];
      return map ? map.get(key) || null : null;
    }

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = function () {
          resolve(req.result !== undefined ? req.result : null);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function getAll(storeName) {
    const db = await openDatabase();
    if (!db) {
      const map = memoryFallback[storeName];
      return map ? Array.from(map.values()) : [];
    }

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = function () {
          resolve(Array.isArray(req.result) ? req.result : []);
        };
        req.onerror = function () {
          resolve([]);
        };
      } catch (_) {
        resolve([]);
      }
    });
  }

  async function put(storeName, value) {
    const db = await openDatabase();
    const keyPath = STORES[storeName] ? STORES[storeName].keyPath : 'id';
    if (!db) {
      const map = memoryFallback[storeName];
      if (map && value && value[keyPath] !== undefined) {
        map.set(value[keyPath], value);
      }
      return value;
    }

    return new Promise(function (resolve, reject) {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.put(value);
        tx.oncomplete = function () {
          resolve(value);
        };
        tx.onerror = function () {
          reject(tx.error || new Error('Error guardando en ' + storeName));
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  async function remove(storeName, key) {
    const db = await openDatabase();
    if (!db) {
      const map = memoryFallback[storeName];
      if (map) {
        map.delete(key);
      }
      return true;
    }

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.delete(key);
        tx.oncomplete = function () {
          resolve(true);
        };
        tx.onerror = function () {
          resolve(false);
        };
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function clearStore(storeName) {
    const db = await openDatabase();
    if (!db) {
      const map = memoryFallback[storeName];
      if (map) {
        map.clear();
      }
      return true;
    }

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        tx.oncomplete = function () {
          resolve(true);
        };
        tx.onerror = function () {
          resolve(false);
        };
      } catch (_) {
        resolve(false);
      }
    });
  }

  function defaultSettings() {
    return {
      id: 'user_settings',
      fontSize: 'normal',
      focus: 'activo',
      pace: 'medio',
      voiceGuide: true,
      soundFx: true,
      roomBreakLevel: 'auto',
      roomBreakDuration: 'corta',
      onboardingCompleted: false
    };
  }

  async function getSettings() {
    const stored = await get('settings', 'user_settings');
    return Object.assign(defaultSettings(), stored || {});
  }

  async function saveSettings(partial) {
    const current = await getSettings();
    const updated = Object.assign({}, current, partial || {}, { id: 'user_settings' });
    await put('settings', updated);
    return updated;
  }

  function defaultProgressState() {
    return {
      key: 'app_progress',
      lastSessionIndex: -1,
      completedTotal: 0,
      lastWorkoutDate: null,
      activeWildcard: null,
      lastRoomBreakIndex: -1,
      roomBreaksTotal: 0,
      roomBreaksTodayDate: null,
      roomBreaksTodayCount: 0,
      exerciseProgress: {}
    };
  }

  async function getProgressState() {
    const stored = await get('state', 'app_progress');
    return Object.assign(defaultProgressState(), stored || {});
  }

  async function saveProgressState(partial) {
    const current = await getProgressState();
    const updated = Object.assign({}, current, partial || {}, { key: 'app_progress' });
    await put('state', updated);
    return updated;
  }

  function defaultHabitsRecord(dateStr) {
    return {
      date: dateStr,
      agua: false,
      fibra: false,
      cara_lavar: false,
      cara_productos: false,
      rewardedHabits: {}
    };
  }

  async function getHabitsForDate(dateStr) {
    const stored = await get('habits', dateStr);
    return Object.assign(defaultHabitsRecord(dateStr), stored || { date: dateStr });
  }

  async function saveHabitsForDate(dateStr, partial) {
    const current = await getHabitsForDate(dateStr);
    const updated = Object.assign({}, current, partial || {}, { date: dateStr });
    await put('habits', updated);
    return updated;
  }

  async function getAllHabits() {
    return getAll('habits');
  }

  async function addHistoryEntry(entry) {
    const record = Object.assign(
      {
        id: 'ses_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        timestamp: Date.now()
      },
      entry || {}
    );
    await put('history', record);
    return record;
  }

  async function deleteHistoryEntry(id) {
    return remove('history', id);
  }

  async function getAllHistory() {
    const items = await getAll('history');
    return items.sort(function (a, b) {
      return (b.timestamp || 0) - (a.timestamp || 0);
    });
  }

  async function getWallet() {
    const stored = await get('coupons', 'wallet');
    return Object.assign(
      {
        id: 'wallet',
        points: 40
      },
      stored || {}
    );
  }

  async function saveWallet(partial) {
    const current = await getWallet();
    const updated = Object.assign({}, current, partial || {}, { id: 'wallet' });
    updated.points = Math.max(0, Math.round(Number(updated.points) || 0));
    await put('coupons', updated);
    return updated;
  }

  async function addRedeemedCoupon(record) {
    const item = Object.assign(
      {
        id: 'red_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        timestamp: Date.now()
      },
      record || {}
    );
    await put('coupons', item);
    return item;
  }

  async function removeRedeemedCoupon(id) {
    if (id === 'wallet') return false;
    return remove('coupons', id);
  }

  async function getRedeemedHistory() {
    const all = await getAll('coupons');
    return all
      .filter(function (item) {
        return item && item.id !== 'wallet';
      })
      .sort(function (a, b) {
        return (b.timestamp || 0) - (a.timestamp || 0);
      });
  }

  async function getAlayaPlan(fallbackPlan) {
    const stored = await get('alaya', 'plan_actual');
    if (!stored || (stored.desayuno && stored.desayuno.indexOf('2 huevos preparados al gusto') === 0)) {
      return Object.assign({ id: 'plan_actual' }, fallbackPlan || {});
    }
    return Object.assign({}, fallbackPlan || {}, stored, { id: 'plan_actual' });
  }

  async function saveAlayaPlan(partial, fallbackPlan) {
    const current = await getAlayaPlan(fallbackPlan);
    const updated = Object.assign({}, current, partial || {}, {
      id: 'plan_actual',
      updatedAt: Date.now()
    });
    await put('alaya', updated);
    return updated;
  }

  async function getCustomExercises() {
    return getAll('exercises');
  }

  async function getCustomExercise(id) {
    return get('exercises', id);
  }

  async function saveCustomExercise(exObj) {
    const item = Object.assign(
      {
        id: exObj && exObj.id ? exObj.id : 'custom_' + Date.now(),
        updatedAt: Date.now()
      },
      exObj || {}
    );
    await put('exercises', item);
    return item;
  }

  async function deleteCustomExercise(id) {
    return remove('exercises', id);
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve) {
      if (!blob || !(blob instanceof Blob)) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = function () {
        resolve(null);
      };
      reader.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl) {
    try {
      if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.indexOf('data:') !== 0) {
        return null;
      }
      const parts = dataUrl.split(',');
      if (parts.length < 2) return null;
      const mimeMatch = parts[0].match(/data:([^;]+);base64/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
      const binary = atob(parts[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch (_) {
      return null;
    }
  }

  async function exportBackup() {
    const [settings, state, history, habits, coupons, alaya, customExercises] = await Promise.all([
      getAll('settings'),
      getAll('state'),
      getAll('history'),
      getAll('habits'),
      getAll('coupons'),
      getAll('alaya'),
      getAll('exercises')
    ]);

    const serializedExercises = [];
    for (let i = 0; i < customExercises.length; i += 1) {
      const ex = Object.assign({}, customExercises[i]);
      if (ex.mediaBlob instanceof Blob) {
        ex.mediaBlobDataUrl = await blobToDataUrl(ex.mediaBlob);
        delete ex.mediaBlob;
      }
      serializedExercises.push(ex);
    }

    return {
      app: 'TitanForgeV2',
      exportedAt: new Date().toISOString(),
      stores: {
        settings: settings,
        state: state,
        history: history,
        habits: habits,
        coupons: coupons,
        alaya: alaya,
        exercises: serializedExercises
      }
    };
  }

  async function importBackup(payload) {
    if (!payload || typeof payload !== 'object' || !payload.stores) {
      throw new Error('Archivo de respaldo inválido');
    }
    const storesData = payload.stores;
    const storeNames = Object.keys(STORES);

    for (let s = 0; s < storeNames.length; s += 1) {
      const name = storeNames[s];
      if (Array.isArray(storesData[name])) {
        await clearStore(name);
        for (let i = 0; i < storesData[name].length; i += 1) {
          const record = Object.assign({}, storesData[name][i]);
          if (name === 'exercises' && record.mediaBlobDataUrl) {
            const restoredBlob = dataUrlToBlob(record.mediaBlobDataUrl);
            if (restoredBlob) {
              record.mediaBlob = restoredBlob;
            }
            delete record.mediaBlobDataUrl;
          }
          await put(name, record);
        }
      }
    }
    return true;
  }

  global.TitanStore = {
    init: init,
    get: get,
    getAll: getAll,
    put: put,
    remove: remove,
    clearStore: clearStore,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getProgressState: getProgressState,
    saveProgressState: saveProgressState,
    getHabitsForDate: getHabitsForDate,
    saveHabitsForDate: saveHabitsForDate,
    getAllHabits: getAllHabits,
    addHistoryEntry: addHistoryEntry,
    deleteHistoryEntry: deleteHistoryEntry,
    getAllHistory: getAllHistory,
    getWallet: getWallet,
    saveWallet: saveWallet,
    addRedeemedCoupon: addRedeemedCoupon,
    removeRedeemedCoupon: removeRedeemedCoupon,
    getRedeemedHistory: getRedeemedHistory,
    getAlayaPlan: getAlayaPlan,
    saveAlayaPlan: saveAlayaPlan,
    getCustomExercises: getCustomExercises,
    getCustomExercise: getCustomExercise,
    saveCustomExercise: saveCustomExercise,
    deleteCustomExercise: deleteCustomExercise,
    exportBackup: exportBackup,
    importBackup: importBackup
  };
})(typeof window !== 'undefined' ? window : globalThis);
