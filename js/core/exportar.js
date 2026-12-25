// WallFrame Planner — exportación (JPEG por cuadro + PDF de colección)
// Vanilla: JPEG desde canvas; PDF 1.4 mínimo generado a mano (imagen DCTDecode embebida).

import { dibujarCuadro } from '../render/dibujo.js';

// 1 pt = 1/72 in; 1 cm = 72/2.54 pt
const CM_A_PT = 72 / 2.54;

export async function exportarCuadroJPEG(cuadro, fotoImg, { ppm = 300, calidad = 0.92 } = {}) {
  const escala = ppm / 2.54;
  const W = Math.round(cuadro.marco.w * escala);
  const H = Math.round(cuadro.marco.h * escala);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  dibujarCuadro(ctx, cuadro, fotoImg, 0, 0, escala);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', calidad));
  return blob;
}

// PDF de colección: una página por cuadro, tamaño = marco en cm, JPEG embebido.
export async function exportarColeccionPDF(coleccion, cuadrosConImg, { ppm = 300 } = {}) {
  const paginas = [];
  for (const c of cuadrosConImg) {
    const blob = await exportarCuadroJPEG(c, c.img, { ppm });
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    paginas.push({
      wPt: c.marco.w * CM_A_PT,
      hPt: c.marco.h * CM_A_PT,
      pxW: Math.round(c.marco.w * ppm / 2.54),
      pxH: Math.round(c.marco.h * ppm / 2.54),
      jpeg,
    });
  }
  return construirPDF(paginas);
}

function construirPDF(paginas) {
  const enc = new TextEncoder();
  const partes = [];
  let tam = 0;
  const offsets = []; // offset de inicio de cada objeto (para la tabla xref)

  const push = (datos) => {
    const u8 = typeof datos === 'string' ? enc.encode(datos) : datos;
    partes.push(u8);
    tam += u8.length;
  };
  const obj = (n) => { offsets[n] = tam; };

  push('%PDF-1.4\n');

  // 1: catálogo
  obj(1);
  push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: páginas — kids se escribe tras calcular los números
  obj(2);
  const numPag = paginas.length;
  // cada cuadro usa 2 objetos: página y XObject imagen
  // páginas: 3, 5, 7, ... ; imágenes: 4, 6, 8, ...
  const kids = paginas.map((_, i) => `${3 + i * 2} 0 R`).join(' ');
  push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${numPag} >>\nendobj\n`);

  paginas.forEach((p, i) => {
    const pageN = 3 + i * 2;
    const imgN = pageN + 1;

    // página
    obj(pageN);
    push(
      `${pageN} 0 obj\n<< /Type /Page /Parent 2 0 R ` +
      `/MediaBox [0 0 ${p.wPt.toFixed(2)} ${p.hPt.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 ${imgN} 0 R >> >> ` +
      `/Contents ${imgN + 100000} 0 R >>\nendobj\n`
    );

    // XObject imagen (JPEG DCTDecode)
    obj(imgN);
    push(`${imgN} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.pxW} /Height ${p.pxH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
    push(p.jpeg);
    push('\nendstream\nendobj\n');

    // contenido: dibujar la imagen a lienzo completo
    const contN = imgN + 100000;
    const contenido = `q ${p.wPt.toFixed(2)} 0 0 ${p.hPt.toFixed(2)} 0 0 cm /Im0 Do Q`;
    obj(contN);
    push(`${contN} 0 obj\n<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream\nendobj\n`);
  });

  // tabla xref
  const xrefOffset = tam;
  const totalObjs = 2 + numPag * 3; // catálogo + páginas + (página+img+contenido) por cuadro
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let n = 1; n < totalObjs; n++) {
    // mapear número de objeto real -> offset
    xref += `${String(offsets[n] ?? 0).padStart(10, '0')} 00000 n \n`;
  }
  push(xref);
  push(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  // concatenar
  const total = partes.reduce((a, p) => a + p.length, 0);
  const buf = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) { buf.set(p, pos); pos += p.length; }
  return new Blob([buf], { type: 'application/pdf' });
}