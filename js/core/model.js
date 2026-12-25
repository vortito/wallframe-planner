

export const PHOTO_MODELS = {
  
  '13x18':  [13, 18],
  '20x30':  [20, 30],
  '30x40':  [30, 40],
  '40x50':  [40, 50],
  '50x70':  [50, 70],
  '70x50':  [70, 50],
  '70x100': [70, 100],
  'custom': null, 
};

export function normalizeMat(mat) {
  if (!Array.isArray(mat)) return [0, 0, 0, 0];
  if (mat.length === 1) return [mat[0], mat[0], mat[0], mat[0]];
  if (mat.length === 2) return [mat[0], mat[1], mat[0], mat[1]];
  if (mat.length === 4) return mat;
  return [0, 0, 0, 0];
}

export function photoOpening(frame, mat) {
  const [t, r, b, l] = normalizeMat(mat);
  return {
    w: frame.w - l - r,
    h: frame.h - t - b,
  };
}

export function newArtwork(data = {}) {
  return {
    id: crypto.randomUUID(),
    photo: {
      photoId: null,        
      
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,       
      flipH: false,
      flipV: false,
      
      brightness: 1,
      contrast: 1,
      saturation: 1,
    },
    frame: {
      id: null,             
      w: 40, h: 50,         
      thickness: 3,         
      depth: 2.5,           
      color: '#c79b66',     
    },
    mat: {
      enabled: false,
      values: [5, 5, 5, 5], 
      color: '#f6f3ea',
    },
    ...data,
  };
}

export function newCollection(data = {}) {
  return {
    id: crypto.randomUUID(),
    name: data.name || 'New collection',
    sameFrames: true,       
    artworks: [],
    created: Date.now(),
    updated: Date.now(),
    ...data,
  };
}

export function exportJSON(collections, frames) {
  return JSON.stringify({
    version: 2,
    app: 'wallframe-planner',
    exported: new Date().toISOString(),
    collections,
    frames,
  }, null, 2);
}

export function importJSON(text) {
  const data = JSON.parse(text);
  if (data.app !== 'wallframe-planner' || data.version !== 2) {
    throw new Error('Unrecognized format');
  }
  return { collections: data.collections || [], frames: data.frames || [] };
}