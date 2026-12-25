// WallFrame Planner — modelo de datos (v1)
// Estructura: Colección -> Cuadro[] -> { Foto (transformaciones+edición), Marco, Passepartout }
// Todas las medidas en cm. Edición no destructiva: los parámetros nunca se hornean.

export const MODELOS_FOTO = {
  // id: [ancho, alto] en cm
  '13x18':  [13, 18],
  '20x30':  [20, 30],
  '30x40':  [30, 40],
  '40x50':  [40, 50],
  '50x70':  [50, 70],
  '70x50':  [70, 50],
  '70x100': [70, 100],
  'custom': null, // el usuario define w/h
};

// Passepartout: 1 valor = todos los bordes iguales; 2 = [sup/inf, izq/der]; 4 = [t, r, b, l]
export function normalizarPassepartout(p) {
  if (!Array.isArray(p)) return [0, 0, 0, 0];
  if (p.length === 1) return [p[0], p[0], p[0], p[0]];
  if (p.length === 2) return [p[0], p[1], p[0], p[1]];
  if (p.length === 4) return p;
  return [0, 0, 0, 0];
}

// hueco visible de la foto dentro del marco (cm)
export function huecoFoto(marco, passe) {
  const [t, r, b, l] = normalizarPassepartout(passe);
  return {
    w: marco.w - l - r,
    h: marco.h - t - b,
  };
}

export function nuevoCuadro(datos = {}) {
  return {
    id: crypto.randomUUID(),
    foto: {
      fotoId: null,         // referencia al blob en IndexedDB (store 'fotos')
      // transformaciones (no destructivas)
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotacion: 0,          // grados
      flipH: false,
      flipV: false,
      // edición fotográfica (se aplica al renderizar/exportar)
      brillo: 1,
      contraste: 1,
      saturacion: 1,
    },
    marco: {
      id: null,             // referencia a un modelo de marco reutilizable
      w: 40, h: 50,         // dimensiones exteriores del marco en cm
      grosor: 3,            // cm de ancho del listón
      profundidad: 2.5,     // cm de fondo
      color: '#c79b66',     // color/textura del listón
    },
    passepartout: {
      activado: false,
      valores: [5, 5, 5, 5], // normalizarPassepartout() al usar
      color: '#f6f3ea',
    },
    ...datos,
  };
}

export function nuevaColeccion(datos = {}) {
  return {
    id: crypto.randomUUID(),
    nombre: 'Nueva colección',
    marcosIguales: true,   // aplica por defecto (decisión 11.7.2)
    cuadros: [],
    creado: Date.now(),
    actualizado: Date.now(),
    ...datos,
  };
}

// Export/import JSON (portabilidad)
export function exportarJSON(colecciones, marcos) {
  return JSON.stringify({
    version: 1,
    app: 'wallframe-planner',
    exportado: new Date().toISOString(),
    colecciones,
    marcos,
  }, null, 2);
}

export function importarJSON(texto) {
  const datos = JSON.parse(texto);
  if (datos.app !== 'wallframe-planner' || datos.version !== 1) {
    throw new Error('Formato no reconocido');
  }
  return { colecciones: datos.colecciones || [], marcos: datos.marcos || [] };
}