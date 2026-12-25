

export function drawArtwork(ctx, artwork, photoImg, x, y, scale, opts = {}) {
  const {
    w, h, thickness, depth, color } = artwork.frame;
  const mat = artwork.mat;
  const photo = artwork.photo;

  const W = w * scale, H = h * scale;
  const G = thickness * scale;
  const D = depth * scale;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = D * 1.5;
  ctx.shadowOffsetX = D * 0.4;
  ctx.shadowOffsetY = D * 0.6;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, W, H);
  ctx.restore();

  drawBevel(ctx, x, y, W, H, G, color);

  const ix = x + G, iy = y + G;
  const iw = W - 2 * G, ih = H - 2 * G;

  if (mat.enabled && mat.values.some(v => v > 0)) {
    const [t, r, b, l] = mat.values.map(v => v * scale);
    ctx.fillStyle = mat.color || '#f6f3ea';
    ctx.fillRect(ix, iy, iw, ih);
    
    const fx = ix + l, fy = iy + t;
    const fw = iw - l - r, fh = ih - t - b;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.25)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#000';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.restore();
    drawPhoto(ctx, photoImg, photo, fx, fy, fw, fh, opts);
  } else {
    drawPhoto(ctx, photoImg, photo, ix, iy, iw, ih, opts);
  }
}

function drawBevel(ctx, x, y, W, H, G, color) {
  
  const light = lighten(color, 40), dark = darken(color, 40);
  
  let g = ctx.createLinearGradient(x, y, x, y + G);
  g.addColorStop(0, light); g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, W, G);
  
  g = ctx.createLinearGradient(x, y + H - G, x, y + H);
  g.addColorStop(0, color); g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fillRect(x, y + H - G, W, G);
  
  g = ctx.createLinearGradient(x, y, x + G, y);
  g.addColorStop(0, lighten(color, 20)); g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, G, H);
  
  g = ctx.createLinearGradient(x + W - G, y, x + W, y);
  g.addColorStop(0, color); g.addColorStop(1, darken(color, 20));
  ctx.fillStyle = g;
  ctx.fillRect(x + W - G, y, G, H);
}

function drawPhoto(ctx, img, photo, x, y, w, h, opts) {
  if (!img) {
    
    ctx.fillStyle = opts.placeholderColor || '#ddd8ce';
    ctx.fillRect(x, y, w, h);
    return;
  }
  ctx.save();
  
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const filters = [];
  if (photo.brightness !== 1) filters.push(`brightness(${photo.brightness})`);
  if (photo.contrast !== 1) filters.push(`contrast(${photo.contrast})`);
  if (photo.saturation !== 1) filters.push(`saturate(${photo.saturation})`);
  if (filters.length) ctx.filter = filters.join(' ');

  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(photo.rotationDeg * Math.PI / 180);
  ctx.scale(photo.flipH ? -1 : 1, photo.flipV ? -1 : 1);
  ctx.scale(photo.zoom, photo.zoom);

  const imgRatio = img.width / img.height, holeRatio = w / h;
  let dw, dh;
  if (imgRatio > holeRatio) { dh = h; dw = h * imgRatio; } else { dw = w; dh = w / imgRatio; }
  ctx.drawImage(img,
    -dw / 2 + photo.offsetX * w, -dh / 2 + photo.offsetY * h,
    dw, dh);
  ctx.restore();
}

function lighten(hex, amt) { return adjust(hex, amt); }
function darken(hex, amt) { return adjust(hex, -amt); }
function adjust(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export function drawDimension(ctx, x1, y1, x2, y2, text, scale) {
  ctx.save();
  ctx.strokeStyle = '#9a9284';
  ctx.fillStyle = '#6b675e';
  ctx.lineWidth = 1;
  ctx.font = `${Math.round(10 * scale)}px -apple-system, 'Segoe UI', sans-serif`;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const tw = ctx.measureText(text).width;
  const gap = tw / 2 + 4 * scale;
  
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const dx = Math.cos(ang) * gap, dy = Math.sin(ang) * gap;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(mx - dx, my - dy);
  ctx.moveTo(mx + dx, my + dy); ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, mx, my);
  ctx.restore();
}