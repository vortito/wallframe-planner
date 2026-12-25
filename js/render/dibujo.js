// WallFrame Planner — motor de dibujo (canvas 2D, vanilla)
// Renderiza marcos con bisel, passepartout y foto (con transformaciones y edición).
// Reutilizable: preview en pantalla y exportación a imagen/PDF.

// Dibuja un cuadro completo (marco + passepartout + foto) en un canvas.
// ctx debe estar preparado; (x, y) es la esquina superior izquierda del marco.
// escala: px por cm.
export function dibujarCuadro(ctx, cuadro, fotoImg, x, y, escala, opts = {}) {
  const {
    w, h, grosor, profundidad, color } = cuadro.marco;
  const passe = cuadro.passepartout;
  const foto = cuadro.foto;

  const W = w * escala, H = h * escala;
  const G = grosor * escala;
  const D = profundidad * escala;

  // --- sombra del marco (profundidad simulada) ---
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = D * 1.5;
  ctx.shadowOffsetX = D * 0.4;
  ctx.shadowOffsetY = D * 0.6;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, W, H);
  ctx.restore();

  // --- bisel del marco (4 caras con gradientes) ---
  dibujarBisel(ctx, x, y, W, H, G, color);

  // --- interior: passepartout o foto directa ---
  const ix = x + G, iy = y + G;
  const iw = W - 2 * G, ih = H - 2 * G;

  if (passe.activado && passe.valores.some(v => v > 0)) {
    const [t, r, b, l] = passe.valores.map(v => v * escala);
    ctx.fillStyle = passe.color || '#f6f3ea';
    ctx.fillRect(ix, iy, iw, ih);
    // hueco de la foto (sombra interior sutil del hueco)
    const fx = ix + l, fy = iy + t;
    const fw = iw - l - r, fh = ih - t - b;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#000';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.restore();
    dibujarFoto(ctx, fotoImg, foto, fx, fy, fw, fh, opts);
  } else {
    dibujarFoto(ctx, fotoImg, foto, ix, iy, iw, ih, opts);
  }
}

function dibujarBisel(ctx, x, y, W, H, G, color) {
  // cara superior (luz) e inferior (sombra), izq/der intermedios
  const claro = aclarar(color, 40), oscuro = oscurecer(color, 40);
  // superior
  let g = ctx.createLinearGradient(x, y, x, y + G);
  g.addColorStop(0, claro); g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, W, G);
  // inferior
  g = ctx.createLinearGradient(x, y + H - G, x, y + H);
  g.addColorStop(0, color); g.addColorStop(1, oscuro);
  ctx.fillStyle = g;
  ctx.fillRect(x, y + H - G, W, G);
  // izquierda
  g = ctx.createLinearGradient(x, y, x + G, y);
  g.addColorStop(0, aclarar(color, 20)); g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, G, H);
  // derecha
  g = ctx.createLinearGradient(x + W - G, y, x + W, y);
  g.addColorStop(0, color); g.addColorStop(1, oscurecer(color, 20));
  ctx.fillStyle = g;
  ctx.fillRect(x + W - G, y, G, H);
}

function dibujarFoto(ctx, img, foto, x, y, w, h, opts) {
  if (!img) {
    // placeholder sin foto
    ctx.fillStyle = opts.placeholderColor || '#ddd8ce';
    ctx.fillRect(x, y, w, h);
    return;
  }
  ctx.save();
  // clip al hueco (el marco acts como máscara)
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // edición fotográfica vía filtros nativos
  const filtros = [];
  if (foto.brillo !== 1) filtros.push(`brightness(${foto.brillo})`);
  if (foto.contraste !== 1) filtros.push(`contrast(${foto.contraste})`);
  if (foto.saturacion !== 1) filtros.push(`saturate(${foto.saturacion})`);
  if (filtros.length) ctx.filter = filtros.join(' ');

  // transformaciones geométricas
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(foto.rotacion * Math.PI / 180);
  ctx.scale(foto.flipH ? -1 : 1, foto.flipV ? -1 : 1);
  ctx.scale(foto.zoom, foto.zoom);

  // encaje de la imagen en el hueco (cover) + desplazamiento
  const ir = img.width / img.height, hr = w / h;
  let dw, dh;
  if (ir > hr) { dh = h; dw = h * ir; } else { dw = w; dh = w / ir; }
  ctx.drawImage(img,
    -dw / 2 + foto.offsetX * w, -dh / 2 + foto.offsetY * h,
    dw, dh);
  ctx.restore();
}

// helpers de color
function aclarar(hex, amt) { return ajustar(hex, amt); }
function oscurecer(hex, amt) { return ajustar(hex, -amt); }
function ajustar(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// Cotas: línea partida por el número (estilo plano técnico), como en el mockup.
export function dibujarCota(ctx, x1, y1, x2, y2, texto, escala) {
  ctx.save();
  ctx.strokeStyle = '#9a9284';
  ctx.fillStyle = '#6b675e';
  ctx.lineWidth = 1;
  ctx.font = `${Math.round(10 * escala)}px -apple-system, 'Segoe UI', sans-serif`;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const tw = ctx.measureText(texto).width;
  const hueco = tw / 2 + 4 * escala;
  // segmentos a ambos lados del número
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const dx = Math.cos(ang) * hueco, dy = Math.sin(ang) * hueco;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(mx - dx, my - dy);
  ctx.moveTo(mx + dx, my + dy); ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, mx, my);
  ctx.restore();
}