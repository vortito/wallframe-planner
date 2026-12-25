// WallFrame Planner — IndexedDB (wrapper fino, sin dependencias)
// Almacén único 'wfplanner' con object stores: colecciones, marcos, fotos.

const DB_NOMBRE = 'wfplanner';
const DB_VER = 1;

let dbPromise = null;

function abrir() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NOMBRE, DB_VER);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('colecciones')) {
        db.createObjectStore('colecciones', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('marcos')) {
        db.createObjectStore('marcos', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('fotos')) {
        // blobs de fotos (no se hornean en el modelo)
        db.createObjectStore('fotos', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, modo = 'readonly') {
  return abrir().then(db => db.transaction(store, modo).objectStore(store));
}

export async function guardarColeccion(coleccion) {
  const store = await tx('colecciones', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put(coleccion);
    req.onsuccess = () => resolve(coleccion);
    req.onerror = () => reject(req.error);
  });
}

export async function getColeccion(id) {
  const store = await tx('colecciones');
  return new Promise((resolve, reject) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function listarColecciones() {
  const store = await tx('colecciones');
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function borrarColeccion(id) {
  const store = await tx('colecciones', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function guardarMarco(marco) {
  const store = await tx('marcos', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put(marco);
    req.onsuccess = () => resolve(marco);
    req.onerror = () => reject(req.error);
  });
}

export async function listarMarcos() {
  const store = await tx('marcos');
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function borrarMarco(id) {
  const store = await tx('marcos', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function guardarFoto(id, blob) {
  const store = await tx('fotos', 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put({ id, blob });
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function getCFoto(id) {
  const store = await tx('fotos');
  return new Promise((resolve, reject) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result ? req.result.blob : null);
    req.onerror = () => reject(req.error);
  });
}