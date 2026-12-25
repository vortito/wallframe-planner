

import { drawArtwork } from '../render/draw.js';
import { getPhotoBlob } from '../core/db.js';
import { t } from '../i18n/i18n.js';

const imageCache = new Map(); 

export function loadImage(photoId) {
  if (!photoId) return Promise.resolve(null);
  if (imageCache.has(photoId)) return imageCache.get(photoId);
  const p = getPhotoBlob(photoId).then(blob => {
    if (!blob) return null;
    return new Promise(res => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = URL.createObjectURL(blob);
    });
  });
  imageCache.set(photoId, p);
  return p;
}

export function invalidateCache(photoId) {
  imageCache.delete(photoId);
}

const BASE_SCALE = 5;

export async function renderWall(collection, container, opts = {}) {
  const { dimensions = true, onArtworkClick = null } = opts;
  container.innerHTML = '';
  if (!collection || !collection.artworks.length) {
    container.innerHTML = `<div style="color:#8a8578;font-size:13px;padding:20px">${t('wall.empty')}</div>`;
    return;
  }

  const imgs = await Promise.all(
    collection.artworks.map(a => loadImage(a.photo.photoId))
  );

  const totalCm = collection.artworks.reduce((a, c) => a + c.frame.w, 0) +
                  (collection.artworks.length - 1) * 5; 
  const maxHcm = Math.max(...collection.artworks.map(a => a.frame.h));
  const availW = container.clientWidth - 100;
  const availH = container.clientHeight - 60;
  let scale = BASE_SCALE;
  if (totalCm * BASE_SCALE > availW) scale = Math.max(1.5, availW / totalCm);
  if (maxHcm * scale > availH) scale = Math.max(1.5, availH / maxHcm);

  const row = document.createElement('div');
  row.className = 'wall-row';
  row.style.gap = `${Math.round(5 * scale)}px`;

  collection.artworks.forEach((artwork, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'artwork';
    wrap.dataset.id = artwork.id;

    const margin = Math.round(artwork.frame.depth * scale * 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(artwork.frame.w * scale) + margin * 2;
    canvas.height = Math.round(artwork.frame.h * scale) + margin * 2;
    const ctx = canvas.getContext('2d');
    drawArtwork(ctx, artwork, imgs[i], margin, margin, scale);
    wrap.appendChild(canvas);

    if (dimensions) {
      const dim = document.createElement('div');
      dim.className = 'dim-label';
      dim.textContent = `${artwork.frame.w}×${artwork.frame.h} cm`;
      wrap.appendChild(dim);
    }

    if (onArtworkClick) {
      wrap.style.cursor = 'pointer';
      wrap.addEventListener('click', () => onArtworkClick(artwork.id));
    }
    row.appendChild(wrap);
  });

  container.appendChild(row);
}