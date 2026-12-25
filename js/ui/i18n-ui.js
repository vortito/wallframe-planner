
import { t, getLocale } from '../i18n/i18n.js';

export function applyLocale() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.documentElement.lang = getLocale();
}