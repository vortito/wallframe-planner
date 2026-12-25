// WallFrame Planner — punto de entrada
import { listarColecciones, listarMarcos, guardarColeccion, guardarFoto } from './core/db.js';
import { nuevaColeccion, nuevoCuadro } from './core/modelo.js';
import { setIdioma, t, idioma } from './i18n/i18n.js';
import { aplicarIdiomaUI } from './ui/i18n-ui.js';
import { pintarPared, invalidarCache } from './ui/pared.js';

const estado = {
  colecciones: [],
  marcos: [],
  coleccionActiva: null,
  cuadroActivo: null,
  cotasVisibles: true,
  idxColeccion: 0,
};

async function iniciar() {
  estado.colecciones = await listarColecciones();
  estado.marcos = await listarMarcos();
  aplicarIdiomaUI();
  pintarPantalla1();
  conectarEventos();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function mostrarPantalla(id) {
  document.querySelectorAll('.pantalla').forEach(p => p.classList.add('oculta'));
  document.getElementById(id).classList.remove('oculta');
}

// ---------- pantalla 1 ----------

function pintarPantalla1() {
  const lista = document.getElementById('listaColecciones');
  lista.innerHTML = '';
  for (const c of estado.colecciones) {
    const fila = document.createElement('div');
    fila.className = 'colecc';
    fila.innerHTML = `
      <div class="miniwall">${miniatura(c)}</div>
      <div class="meta">
        <b>${escapar(c.nombre)}</b>
        <span>${c.cuadros.length} ${c.cuadros.length === 1 ? t('pantalla1.cuadro') : t('pantalla1.cuadros')}</span>
      </div>
      <div class="acts">
        <button data-act="dup" title="${t('pantalla1.duplicar')}">⧉</button>
        <button data-act="del" title="${t('pantalla1.eliminar')}">🗑</button>
      </div>`;
    // fila completa clicable (decisión 11.8)
    fila.addEventListener('click', (e) => {
      const act = e.target.dataset.act;
      if (act === 'dup') { duplicarColeccion(c.id); return; }
      if (act === 'del') { borrarColeccion(c.id); return; }
      abrirColeccion(c.id);
    });
    lista.appendChild(fila);
  }
}

function miniatura(c) {
  return c.cuadros.slice(0, 4).map(q => {
    const w = Math.max(16, Math.round(q.marco.w * 0.6));
    const h = Math.max(12, Math.round(q.marco.h * 0.6));
    return `<div class="mframe" style="width:${w}px;height:${h}px"><div class="pass"><div class="photo"></div></div></div>`;
  }).join('');
}

function escapar(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

// ---------- pantalla 2 (pared) ----------

function abrirColeccion(id) {
  estado.coleccionActiva = estado.colecciones.find(c => c.id === id) || null;
  if (!estado.coleccionActiva) return;
  estado.idxColeccion = estado.colecciones.indexOf(estado.coleccionActiva);
  document.getElementById('tituloColeccion').textContent = estado.coleccionActiva.nombre;
  mostrarPantalla('pantalla2');
  renderPared();
}

async function renderPared() {
  const cont = document.getElementById('pared');
  await pintarPared(estado.coleccionActiva, cont, {
    cotas: estado.cotasVisibles,
    onClicCuadro: (cuadroId) => abrirEditor(cuadroId),
  });
}

function cambiarColeccion(delta) {
  const n = estado.colecciones.length;
  if (!n) return;
  estado.idxColeccion = (estado.idxColeccion + delta + n) % n;
  abrirColeccion(estado.colecciones[estado.idxColeccion].id);
}

async function anadirCuadro() {
  const c = estado.coleccionActiva;
  if (!c) return;
  const cuadro = nuevoCuadro();
  // marcos iguales por defecto (11.7.2): hereda el marco del primero
  if (c.marcosIguales && c.cuadros.length) {
    cuadro.marco = JSON.parse(JSON.stringify(c.cuadros[0].marco));
  }
  c.cuadros.push(cuadro);
  c.actualizado = Date.now();
  await guardarColeccion(c);
  await renderPared();
}

// ---------- pantalla 3 (editor) ----------

function abrirEditor(cuadroId) {
  const c = estado.coleccionActiva;
  const cuadro = c?.cuadros.find(x => x.id === cuadroId);
  if (!cuadro) return;
  estado.cuadroActivo = cuadro;
  mostrarPantalla('pantalla3');
  // editor completo: t_ed637fcf; por ahora previa básica + cambiar foto
  pintarPreviaEditor();
}

async function pintarPreviaEditor() {
  const { dibujarCuadro } = await import('./render/dibujo.js');
  const { cargarImagen } = await import('./ui/pared.js');
  const cont = document.getElementById('previaEditor');
  cont.innerHTML = '';
  const cuadro = estado.cuadroActivo;
  if (!cuadro) return;
  const escala = Math.min(
    (cont.clientWidth - 40) / cuadro.marco.w,
    (cont.clientHeight - 40) / cuadro.marco.h,
    12
  );
  const img = await cargarImagen(cuadro.foto.fotoId);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cuadro.marco.w * escala) + 40;
  canvas.height = Math.round(cuadro.marco.h * escala) + 40;
  const ctx = canvas.getContext('2d');
  dibujarCuadro(ctx, cuadro, img, 20, 20, escala);
  cont.appendChild(canvas);
}

// ---------- acciones ----------

function duplicarColeccion(id) {
  const c = estado.colecciones.find(x => x.id === id);
  if (!c) return;
  const copia = nuevaColeccion({
    nombre: c.nombre + ' (copia)',
    marcosIguales: c.marcosIguales,
    cuadros: JSON.parse(JSON.stringify(c.cuadros)),
  });
  estado.colecciones.push(copia);
  guardarColeccion(copia);
  pintarPantalla1();
}

async function borrarColeccion(id) {
  if (!confirm('¿Eliminar esta colección?')) return;
  estado.colecciones = estado.colecciones.filter(c => c.id !== id);
  const { borrarColeccion: bc } = await import('./core/db.js');
  await bc(id);
  pintarPantalla1();
}

// ---------- subida de fotos ----------

async function subirFoto(file) {
  const cuadro = estado.cuadroActivo;
  if (!cuadro || !file) return;
  // el blob original se persiste; la edición es no destructiva (parámetros aparte)
  const fotoId = cuadro.foto.fotoId || crypto.randomUUID();
  await guardarFoto(fotoId, file);
  cuadro.foto.fotoId = fotoId;
  invalidarCache(fotoId);
  await guardarColeccion(estado.coleccionActiva);
  await pintarPreviaEditor();
}

// ---------- eventos ----------

function conectarEventos() {
  document.getElementById('btnNueva').addEventListener('click', async () => {
    const c = nuevaColeccion({ nombre: 'Nueva colección' });
    estado.colecciones.push(c);
    await guardarColeccion(c);
    pintarPantalla1();
  });
  document.getElementById('btnIdioma').addEventListener('click', () => {
    setIdioma(idioma() === 'es' ? 'en' : 'es');
    aplicarIdiomaUI();
    pintarPantalla1();
  });
  document.getElementById('btnVolver1').addEventListener('click', () => {
    mostrarPantalla('pantalla1');
    pintarPantalla1();
  });
  document.getElementById('btnVolver2').addEventListener('click', () => {
    mostrarPantalla('pantalla2');
    renderPared();
  });
  document.getElementById('btnColeccionAnt').addEventListener('click', () => cambiarColeccion(-1));
  document.getElementById('btnColeccionSig').addEventListener('click', () => cambiarColeccion(1));
  document.getElementById('btnCotas').addEventListener('click', (e) => {
    estado.cotasVisibles = !estado.cotasVisibles;
    e.currentTarget.classList.toggle('on', estado.cotasVisibles);
    renderPared();
  });
  document.getElementById('btnAnadir').addEventListener('click', anadirCuadro);
  document.getElementById('btnCambiarFoto').addEventListener('click', () => {
    document.getElementById('fileFoto').click();
  });
  document.getElementById('fileFoto').addEventListener('change', (e) => {
    subirFoto(e.target.files[0]);
    e.target.value = '';
  });
  // pestañas del editor
  document.querySelectorAll('.tabs .tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tabs .tab').forEach(x => x.classList.remove('on'));
      tab.classList.add('on');
      document.querySelectorAll('.tab-cuerpo').forEach(x => x.classList.add('oculta'));
      const destino = { foto: 'tabFoto', marco: 'tabMarco', pase: 'tabPase' }[tab.dataset.tab];
      document.getElementById(destino)?.classList.remove('oculta');
    });
  });
  window.addEventListener('resize', () => {
    if (!document.getElementById('pantalla2').classList.contains('oculta')) renderPared();
  });
}

iniciar();