export const STORAGE_KEY = 'ritm-habits-v1';

export function decodeSnapshot(value) {
  try {
    const snapshot = JSON.parse(value);
    return Array.isArray(snapshot?.habits) && typeof snapshot.reminder?.time === 'string' ? snapshot : null;
  } catch {
    return null;
  }
}

export function readLocalSnapshot() {
  try {
    return decodeSnapshot(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function openDatabase() {
  return new Promise(resolve => {
    try {
      const request = indexedDB.open('ritm-data', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
      request.onerror = request.onblocked = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    } catch {
      resolve(null);
    }
  });
}

const database = openDatabase();
const revision = snapshot => Number.isSafeInteger(snapshot?.savedAt) ? snapshot.savedAt : 0;

async function readDatabaseSnapshot() {
  const db = await database;
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const request = db.transaction('snapshots').objectStore('snapshots').get('current');
      request.onsuccess = () => resolve(decodeSnapshot(request.result));
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSnapshot() {
  const stored = await readDatabaseSnapshot();
  const local = readLocalSnapshot();
  if (!local || revision(stored) > revision(local)) return stored;
  return local;
}

async function mirror(version, serialized) {
  const db = await database;
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const transaction = db.transaction('snapshots', 'readwrite');
      const store = transaction.objectStore('snapshots');
      const previous = store.get('current');
      previous.onsuccess = () => {
        if (revision(decodeSnapshot(previous.result)) <= version) {
          store.put(serialized, 'current');
        }
      };
      transaction.oncomplete = () => resolve(true);
      transaction.onabort = transaction.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function persistSnapshot(snapshot, { restore = false } = {}) {
  const local = readLocalSnapshot();
  if (!restore) snapshot.savedAt = Math.max(Date.now(), revision(snapshot) + 1, revision(local) + 1);
  const serialized = JSON.stringify(snapshot);
  const mirrored = mirror(revision(snapshot), serialized);
  try {
    if (!restore || !local || revision(local) <= revision(snapshot)) {
      localStorage.setItem(STORAGE_KEY, serialized);
    }
    return Promise.resolve(true);
  } catch {
    return mirrored;
  }
}
