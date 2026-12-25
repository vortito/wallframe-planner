

import { drawArtwork } from '../render/draw.js';

const CM_TO_PT = 72 / 2.54;

export async function exportArtworkJPEG(artwork, photoImg, { ppm = 300, quality = 0.92 } = {}) {
  const scale = ppm / 2.54;
  const W = Math.round(artwork.frame.w * scale);
  const H = Math.round(artwork.frame.h * scale);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  drawArtwork(ctx, artwork, photoImg, 0, 0, scale);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', quality));
  return blob;
}

export async function exportCollectionPDF(collection, artworksWithImg, { ppm = 300 } = {}) {
  const pages = [];
  for (const a of artworksWithImg) {
    const blob = await exportArtworkJPEG(a, a.img, { ppm });
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    pages.push({
      wPt: a.frame.w * CM_TO_PT,
      hPt: a.frame.h * CM_TO_PT,
      pxW: Math.round(a.frame.w * ppm / 2.54),
      pxH: Math.round(a.frame.h * ppm / 2.54),
      jpeg,
    });
  }
  return buildPDF(pages);
}

function buildPDF(pages) {
  const enc = new TextEncoder();
  const parts = [];
  let size = 0;
  const offsets = []; 

  const push = (data) => {
    const u8 = typeof data === 'string' ? enc.encode(data) : data;
    parts.push(u8);
    size += u8.length;
  };
  const obj = (n) => { offsets[n] = size; };

  push('%PDF-1.4\n');

  const numPages = pages.length;

  const pageN = (i) => 3 + i * 3;

  obj(1);
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  obj(2);
  const kids = pages.map((_, i) => `${pageN(i)} 0 R`).join(' ');
  push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${numPages} >>\nendobj\n`);

  pages.forEach((p, i) => {
    const pN = pageN(i), iN = pN + 1, cN = pN + 2;

    obj(pN);
    push(
      `${pN} 0 obj\n<< /Type /Page /Parent 2 0 R ` +
      `/MediaBox [0 0 ${p.wPt.toFixed(2)} ${p.hPt.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 ${iN} 0 R >> >> ` +
      `/Contents ${cN} 0 R >>\nendobj\n`
    );

    obj(iN);
    push(`${iN} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.pxW} /Height ${p.pxH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
    push(p.jpeg);
    push('\nendstream\nendobj\n');

    const content = `q ${p.wPt.toFixed(2)} 0 0 ${p.hPt.toFixed(2)} 0 0 cm /Im0 Do Q`;
    obj(cN);
    push(`${cN} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  });

  const xrefOffset = size;
  const totalObjs = 2 + numPages * 3;
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let n = 1; n < totalObjs; n++) {
    xref += `${String(offsets[n] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  push(xref);
  push(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const total = parts.reduce((a, p) => a + p.length, 0);
  const buf = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { buf.set(p, pos); pos += p.length; }
  return new Blob([buf], { type: 'application/pdf' });
}