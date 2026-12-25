

const DB_NAME = 'wfplanner';
const DB_VER = 2;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('collections')) {
        db.createObjectStore('collections', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('frames')) {
        db.createObjectStore('frames', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('photos')) {
        
        db.createObjectStore('photos', { keyPath: 'id' });
      }
      
      for (const old of ['colecciones', 'marcos', 'fotos']) {
        if (db.objectStoreNames.contains(old)) db.deleteObjectStore(old);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode = 'readonly') {
  return openDB().then(db => db.transaction(store, mode).objectStore(store));
}

export async function saveCollection(collection) {
  const store = await tx('collections', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put(collection);
    req.onsuccess = () => resolve(collection);
    req.onerror = () => reject(req.error);
  });
}

export async function getCollection(id) {
  const store = await tx('collections');
  return new Promise((resolve, reject) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function listCollections() {
  const store = await tx('collections');
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteCollection(id) {
  const store = await tx('collections', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFrame(frame) {
  const store = await tx('frames', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put(frame);
    req.onsuccess = () => resolve(frame);
    req.onerror = () => reject(req.error);
  });
}

export async function listFrames() {
  const store = await tx('frames');
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteFrame(id) {
  const store = await tx('frames', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function savePhoto(id, blob) {
  const store = await tx('photos', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put({ id, blob });
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function getPhotoBlob(id) {
  const store = await tx('photos');
  return new Promise((resolve, reject) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result ? req.result.blob : null);
    req.onerror = () => reject(req.error);
  });
}