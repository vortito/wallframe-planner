// WallFrame Planner — aplicación i18n en la UI
import { t, idioma } from '../i18n/i18n.js';

export function aplicarIdiomaUI() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.documentElement.lang = idioma();
}