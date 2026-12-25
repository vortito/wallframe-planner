// WallFrame Planner — punto de entrada
import { listarColecciones, listarMarcos } from './core/db.js';
import { nuevaColeccion } from './core/modelo.js';
import { setIdioma, t, idioma } from './i18n/i18n.js';
import { aplicarIdiomaUI } from './ui/i18n-ui.js';

const estado = {
  colecciones: [],
  marcos: [],
  coleccionActiva: null,
  cuadroActivo: null,
  cotasVisibles: true,
};

async function iniciar() {
  estado.colecciones = await listarColecciones();
  estado.marcos = await listarMarcos();
  aplicarIdiomaUI();
  pintarPantalla1();
  conectarEventos();
  // registro del service worker (PWA offline)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function mostrarPantalla(id) {
  document.querySelectorAll('.pantalla').forEach(p => p.classList.add('oculta'));
  document.getElementById(id).classList.remove('oculta');
}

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

function conectarEventos() {
  document.getElementById('btnNueva').addEventListener('click', async () => {
    const c = nuevaColeccion({ nombre: 'Nueva colección' });
    estado.colecciones.push(c);
    const { guardarColeccion } = await import('./core/db.js');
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
}

function abrirColeccion(id) {
  estado.coleccionActiva = estado.colecciones.find(c => c.id === id) || null;
  if (!estado.coleccionActiva) return;
  document.getElementById('tituloColeccion').textContent = estado.coleccionActiva.nombre;
  mostrarPantalla('pantalla2');
  // el render de la pared se implementa en ui/pared.js (siguiente paso)
}

function duplicarColeccion(id) {
  const c = estado.colecciones.find(x => x.id === id);
  if (!c) return;
  const copia = nuevaColeccion({
    nombre: c.nombre + ' (copia)',
    marcosIguales: c.marcosIguales,
    cuadros: JSON.parse(JSON.stringify(c.cuadros)),
  });
  estado.colecciones.push(copia);
  import('./core/db.js').then(m => m.guardarColeccion(copia));
  pintarPantalla1();
}

async function borrarColeccion(id) {
  if (!confirm('¿Eliminar esta colección?')) return;
  estado.colecciones = estado.colecciones.filter(c => c.id !== id);
  const { borrarColeccion: bc } = await import('./core/db.js');
  await bc(id);
  pintarPantalla1();
}

iniciar();