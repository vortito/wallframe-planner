// WallFrame Planner — render de la pared (pantalla 2)
// Dibuja los cuadros de una colección en canvas con el motor de dibujo,
// gestiona cotas y clic para abrir el editor.

import { dibujarCuadro } from '../render/dibujo.js';
import { getCFoto } from '../core/db.js';

const cacheImg = new Map(); // fotoId -> Promise<HTMLImageElement|null>

export function cargarImagen(fotoId) {
  if (!fotoId) return Promise.resolve(null);
  if (cacheImg.has(fotoId)) return cacheImg.get(fotoId);
  const p = getCFoto(fotoId).then(blob => {
    if (!blob) return null;
    return new Promise(res => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = URL.createObjectURL(blob);
    });
  });
  cacheImg.set(fotoId, p);
  return p;
}

export function invalidarCache(fotoId) {
  cacheImg.delete(fotoId);
}

// escala inicial: px por cm; se ajusta para que la fila quepa en el contenedor
const ESC_BASE = 5;

export async function pintarPared(coleccion, cont, opts = {}) {
  const { cotas = true, onClicCuadro = null } = opts;
  cont.innerHTML = '';
  if (!coleccion || !coleccion.cuadros.length) {
    cont.innerHTML = '<div style="color:#8a8578;font-size:13px;padding:20px">Colección vacía — añade un cuadro.</div>';
    return;
  }

  // cargar imágenes en paralelo
  const imgs = await Promise.all(
    coleccion.cuadros.map(c => cargarImagen(c.foto.fotoId))
  );

  // calcular escala para que quepan al menos 2 cuadros a lo ancho (o todos si caben)
  const totalCm = coleccion.cuadros.reduce((a, c) => a + c.marco.w, 0) +
                  (coleccion.cuadros.length - 1) * 5; // separación 5 cm por defecto
  const altoMaxCm = Math.max(...coleccion.cuadros.map(c => c.marco.h));
  const availW = cont.clientWidth - 100;
  const availH = cont.clientHeight - 60;
  let escala = ESC_BASE;
  if (totalCm * ESC_BASE > availW) escala = Math.max(1.5, availW / totalCm);
  if (altoMaxCm * escala > availH) escala = Math.max(1.5, availH / altoMaxCm);

  const fila = document.createElement('div');
  fila.className = 'fila';
  fila.style.gap = `${Math.round(5 * escala)}px`;

  coleccion.cuadros.forEach((cuadro, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'cuadro';
    wrap.dataset.id = cuadro.id;

    const margen = Math.round(cuadro.marco.profundidad * escala * 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cuadro.marco.w * escala) + margen * 2;
    canvas.height = Math.round(cuadro.marco.h * escala) + margen * 2;
    const ctx = canvas.getContext('2d');
    dibujarCuadro(ctx, cuadro, imgs[i], margen, margen, escala);
    wrap.appendChild(canvas);

    if (cotas) {
      const cota = document.createElement('div');
      cota.className = 'cota';
      cota.textContent = `${cuadro.marco.w}×${cuadro.marco.h} cm`;
      wrap.appendChild(cota);
    }

    if (onClicCuadro) {
      wrap.style.cursor = 'pointer';
      wrap.addEventListener('click', () => onClicCuadro(cuadro.id));
    }
    fila.appendChild(wrap);
  });

  cont.appendChild(fila);
}