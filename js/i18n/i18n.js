// WallFrame Planner — i18n (es/en)
// Diccionarios planos con claves punto-notación: 'pantalla1.nueva'

export const i18n = {
  es: {
    'app.nombre': 'WallFrame Planner',
    'pantalla1.nueva': '+ Nueva colección',
    'pantalla1.importar': 'Importar',
    'pantalla1.exportar': 'Exportar',
    'pantalla1.idioma': 'Idioma',
    'pantalla1.cuadros': 'cuadros',
    'pantalla1.cuadro': 'cuadro',
    'pantalla1.duplicar': 'Duplicar',
    'pantalla1.eliminar': 'Eliminar',
    'pantalla2.cotas': 'Cotas',
    'pantalla2.anadir': '+ Añadir cuadro',
    'pantalla2.separacion': 'Separación',
    'pantalla2.presentacion': 'Presentación',
    'pantalla2.ajustes': 'Ajustes',
    'pantalla2.marcosIguales': 'Marcos iguales',
    'pantalla3.foto': 'Foto',
    'pantalla3.marco': 'Marco',
    'pantalla3.pase': 'Passepartout',
    'pantalla3.brillo': 'Brillo',
    'pantalla3.contraste': 'Contraste',
    'pantalla3.saturacion': 'Saturación',
    'pantalla3.rotacion': 'Rotación',
    'pantalla3.flip': 'Voltear',
    'pantalla3.zoom': 'Zoom',
    'pantalla3.cambiarFoto': 'Cambiar foto de base',
    'pantalla3.copiarConfig': 'Copiar config. de marco',
    'pantalla3.pegar': 'Pegar',
    'pantalla3.marcosRecientes': 'Marcos recientes',
    'pantalla3.guardarMarco': 'Guardar marco',
    'pantalla3.eliminar': 'Eliminar cuadro',
    'pantalla3.guardar': 'Guardar',
    'pantalla3.cancelar': 'Cancelar',
    'exportar.jpeg': 'JPEG por cuadro (300 ppm)',
    'exportar.pdf': 'PDF de la colección',
    'error.formato': 'Formato no reconocido',
  },
  en: {
    'app.nombre': 'WallFrame Planner',
    'pantalla1.nueva': '+ New collection',
    'pantalla1.importar': 'Import',
    'pantalla1.exportar': 'Export',
    'pantalla1.idioma': 'Language',
    'pantalla1.cuadros': 'frames',
    'pantalla1.cuadro': 'frame',
    'pantalla1.duplicar': 'Duplicate',
    'pantalla1.eliminar': 'Delete',
    'pantalla2.cotas': 'Dimensions',
    'pantalla2.anadir': '+ Add frame',
    'pantalla2.separacion': 'Spacing',
    'pantalla2.presentacion': 'Presentation',
    'pantalla2.ajustes': 'Settings',
    'pantalla2.marcosIguales': 'Same frames',
    'pantalla3.foto': 'Photo',
    'pantalla3.marco': 'Frame',
    'pantalla3.pase': 'Mat',
    'pantalla3.brillo': 'Brightness',
    'pantalla3.contraste': 'Contrast',
    'pantalla3.saturacion': 'Saturation',
    'pantalla3.rotacion': 'Rotation',
    'pantalla3.flip': 'Flip',
    'pantalla3.zoom': 'Zoom',
    'pantalla3.cambiarFoto': 'Change base photo',
    'pantalla3.copiarConfig': 'Copy frame config',
    'pantalla3.pegar': 'Paste',
    'pantalla3.marcosRecientes': 'Recent frames',
    'pantalla3.guardarMarco': 'Save frame',
    'pantalla3.eliminar': 'Delete frame',
    'pantalla3.guardar': 'Save',
    'pantalla3.cancelar': 'Cancel',
    'exportar.jpeg': 'JPEG per frame (300 ppm)',
    'exportar.pdf': 'Collection PDF',
    'error.formato': 'Unrecognized format',
  },
};

let idiomaActual = 'es';

export function setIdioma(id) {
  if (i18n[id]) idiomaActual = id;
}

export function t(clave) {
  return (i18n[idiomaActual] && i18n[idiomaActual][clave]) ||
         (i18n.es[clave]) || clave;
}

export function idioma() { return idiomaActual; }