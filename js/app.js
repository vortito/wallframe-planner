// WallFrame Planner — punto de entrada
import { listarColecciones, listarMarcos, guardarColeccion, guardarFoto, guardarMarco } from './core/db.js';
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

let snapshotEdicion = null; // copia al abrir, para Cancelar
let portapapelesMarco = null; // config de marco copiada (copiar/pegar)

function pintarMarcosRecientes() {
  const cont = document.getElementById('listaMarcosRecientes');
  if (!cont) return;
  cont.innerHTML = '';
  const recientes = [...estado.marcos].sort((a, b) => (b.usado || 0) - (a.usado || 0)).slice(0, 8);
  for (const m of recientes) {
    const chip = document.createElement('div');
    chip.className = 'chipmarco' + (estado.cuadroActivo?.marco.id === m.id ? ' on' : '');
    chip.innerHTML = `<span class="swatch" style="background:${m.color}"></span>${m.w}×${m.h}`;
    chip.title = `${m.w}×${m.h} cm · grosor ${m.grosor}`;
    chip.addEventListener('click', async () => {
      if (!estado.cuadroActivo) return;
      estado.cuadroActivo.marco = {
        id: m.id, w: m.w, h: m.h, grosor: m.grosor,
        profundidad: m.profundidad, color: m.color,
      };
      m.usado = Date.now();
      await guardarMarco(m);
      sincronizarInputsEditor(estado.cuadroActivo);
      pintarMarcosRecientes();
      await aplicarEdicion();
    });
    cont.appendChild(chip);
  }
  if (!recientes.length) {
    cont.innerHTML = '<span style="font-size:11px;color:#999">Sin marcos guardados aún</span>';
  }
}

function abrirEditor(cuadroId) {
  const c = estado.coleccionActiva;
  const cuadro = c?.cuadros.find(x => x.id === cuadroId);
  if (!cuadro) return;
  estado.cuadroActivo = cuadro;
  snapshotEdicion = JSON.parse(JSON.stringify(cuadro));
  sincronizarInputsEditor(cuadro);
  pintarMarcosRecientes();
  mostrarPantalla('pantalla3');
  renderPreviaEditor();
}

function sincronizarInputsEditor(cuadro) {
  const f = cuadro.foto, m = cuadro.marco, p = cuadro.passepartout;
  document.getElementById('sBrillo').value = Math.round(f.brillo * 100);
  document.getElementById('sContraste').value = Math.round(f.contraste * 100);
  document.getElementById('sSaturacion').value = Math.round(f.saturacion * 100);
  document.getElementById('sRotacion').value = Math.round(f.rotacion * 100);
  document.getElementById('nMarcoW').value = m.w;
  document.getElementById('nMarcoH').value = m.h;
  document.getElementById('nGrosor').value = m.grosor;
  document.getElementById('nProfundidad').value = m.profundidad;
  document.getElementById('cMarco').value = m.color;
  document.getElementById('chkPase').checked = p.activado;
  const [t, r, b, l] = p.valores;
  document.getElementById('nPaseT').value = t;
  document.getElementById('nPaseR').value = r;
  document.getElementById('nPaseB').value = b;
  document.getElementById('nPaseL').value = l;
  document.getElementById('cPase').value = p.color;
}

async function guardarEdicion() {
  await guardarColeccion(estado.coleccionActiva);
}

async function aplicarEdicion() {
  // autoguardado: cualquier cambio se persiste ya (decisión 11.7.3)
  await guardarEdicion();
  renderPreviaEditor();
}

async function renderPreviaEditor() {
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

function conectarEditor() {
  const cuadro = () => estado.cuadroActivo;
  // sliders de foto
  const sliders = [
    ['sBrillo', v => v / 100, (f, val) => { f.brillo = val; }],
    ['sContraste', v => v / 100, (f, val) => { f.contraste = val; }],
    ['sSaturacion', v => v / 100, (f, val) => { f.saturacion = val; }],
    ['sRotacion', v => v / 100, (f, val) => { f.rotacion = val; }],
  ];
  for (const [id, parse, set] of sliders) {
    document.getElementById(id).addEventListener('input', (e) => {
      if (!cuadro()) return;
      set(cuadro().foto, parse(Number(e.target.value)));
      aplicarEdicion();
    });
  }
  // flip y zoom
  document.getElementById('btnFlipH').addEventListener('click', () => {
    if (!cuadro()) return;
    cuadro().foto.flipH = !cuadro().foto.flipH;
    aplicarEdicion();
  });
  document.getElementById('btnZoom').addEventListener('click', () => {
    if (!cuadro()) return;
    const z = cuadro().foto.zoom;
    cuadro().foto.zoom = z >= 3 ? 1 : Math.round((z + 0.5) * 100) / 100;
    aplicarEdicion();
  });
  // pestaña marco
  const num = (id, set) => document.getElementById(id).addEventListener('change', (e) => {
    if (!cuadro()) return;
    set(Number(e.target.value));
    aplicarEdicion();
  });
  num('nMarcoW', v => cuadro().marco.w = Math.max(5, v));
  num('nMarcoH', v => cuadro().marco.h = Math.max(5, v));
  num('nGrosor', v => cuadro().marco.grosor = Math.max(0.5, v));
  num('nProfundidad', v => cuadro().marco.profundidad = Math.max(0.5, v));
  document.getElementById('cMarco').addEventListener('input', (e) => {
    if (!cuadro()) return;
    cuadro().marco.color = e.target.value;
    aplicarEdicion();
  });
  // marcos recientes + copiar/pegar config
  document.getElementById('btnGuardarMarco').addEventListener('click', async () => {
    if (!cuadro()) return;
    const m = cuadro().marco;
    const preset = {
      id: crypto.randomUUID(),
      w: m.w, h: m.h, grosor: m.grosor, profundidad: m.profundidad, color: m.color,
      usado: Date.now(),
    };
    await guardarMarco(preset);
    estado.marcos.push(preset);
    cuadro().marco.id = preset.id;
    pintarMarcosRecientes();
    await aplicarEdicion();
  });
  document.getElementById('btnCopiarConfig').addEventListener('click', () => {
    if (!cuadro()) return;
    portapapelesMarco = JSON.parse(JSON.stringify({
      marco: cuadro().marco,
      passepartout: cuadro().passepartout,
    }));
  });
  document.getElementById('btnPegar').addEventListener('click', async () => {
    if (!cuadro() || !portapapelesMarco) return;
    cuadro().marco = JSON.parse(JSON.stringify(portapapelesMarco.marco));
    cuadro().passepartout = JSON.parse(JSON.stringify(portapapelesMarco.passepartout));
    sincronizarInputsEditor(cuadro());
    pintarMarcosRecientes();
    await aplicarEdicion();
  });
  // pestaña passepartout
  document.getElementById('chkPase').addEventListener('change', (e) => {
    if (!cuadro()) return;
    cuadro().passepartout.activado = e.target.checked;
    aplicarEdicion();
  });
  num('nPaseT', v => cuadro().passepartout.valores[0] = Math.max(0, v));
  num('nPaseR', v => cuadro().passepartout.valores[1] = Math.max(0, v));
  num('nPaseB', v => cuadro().passepartout.valores[2] = Math.max(0, v));
  num('nPaseL', v => cuadro().passepartout.valores[3] = Math.max(0, v));
  document.getElementById('cPase').addEventListener('input', (e) => {
    if (!cuadro()) return;
    cuadro().passepartout.color = e.target.value;
    aplicarEdicion();
  });
  // guardar / cancelar
  document.getElementById('btnGuardar3').addEventListener('click', async () => {
    await guardarEdicion();
    snapshotEdicion = null;
    estado.cuadroActivo = null;
    mostrarPantalla('pantalla2');
    renderPared();
  });
  document.getElementById('btnCancelar3').addEventListener('click', () => {
    if (snapshotEdicion && estado.coleccionActiva) {
      // restaurar el estado al abrir y persistir el revertido
      const i = estado.coleccionActiva.cuadros.findIndex(x => x.id === snapshotEdicion.id);
      if (i >= 0) estado.coleccionActiva.cuadros[i] = snapshotEdicion;
      guardarEdicion();
    }
    snapshotEdicion = null;
    estado.cuadroActivo = null;
    mostrarPantalla('pantalla2');
    renderPared();
  });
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
  await renderPreviaEditor();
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
  conectarEditor();
}

iniciar();