// Idioma de la interfaz: español (por defecto) o inglés. Se elige en Ajustes, en el menú o en la pantalla de entrada.
// El español está en el propio código; el inglés, en en.js (interfaz) y en-server.js (mensajes del servidor).
// Las llamadas a t() y tf() las añade i18n-plugin.mjs al compilar: no hace falta escribirlas a mano.
import { EN } from './en.js';
import { makeServerTranslator } from './server.js';

const KEY = 'wp_lang';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export const lang = read() === 'en' ? 'en' : 'es';
export const LOCALE = lang === 'en' ? 'en-GB' : 'es-ES';
if (typeof document !== 'undefined') document.documentElement.lang = lang;

/** Cambia el idioma y recarga: muchos textos se calculan una sola vez al abrir. */
export function setLang(next) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* sin almacenamiento no se recuerda */ }
  window.location.reload();
}

// En inglés, un trozo que empieza por puntuación va pegado al anterior ("…Confirmation" + ".").
const join = (lead, s, trail) => (!s || /^[.,;:)”]/.test(s) ? '' : lead) + s + trail;

export function t(es, lead = '', trail = '') {
  if (lang !== 'en') return lead + es + trail;
  const en = EN[es];
  return en === undefined ? lead + es + trail : join(lead, en, trail);
}

/** Textos con valores: los ${} se rellenan en orden, o por número si la traducción usa ${1}, ${2}… */
export function fill(text, args) {
  let i = 0;
  return text.replace(/\$\{(\d*)\}/g, (_, n) => { const v = args[n ? Number(n) - 1 : i++]; return String(v); });
}
export function tf(raw, args) {
  const en = lang === 'en' ? EN[raw.replace(/\s+/g, ' ').trim()] : undefined;
  if (en === undefined) return fill(raw, args);
  return raw.match(/^\s*/)[0] + fill(en, args) + (/\n$/.test(en) ? '' : raw.match(/\s*$/)[0]);
}

const toEnglish = makeServerTranslator();
/** Traduce los mensajes fijos que llegan del servidor. Si no se conoce alguno, se deja en español. */
export const ts = (msg) => (lang === 'en' ? toEnglish(msg) : msg);

/** Recorre una respuesta de la API y traduce solo los campos con mensajes del programa (nunca lo que escribe la persona). */
export function translateResponse(url, data) {
  if (lang !== 'en' || !data) return data;
  const fields = new Set(['error', 'warning', 'reason', 'message']);
  if (url.startsWith('/api/networks')) { fields.add('notes'); fields.add('needsApproval'); }
  if (url.startsWith('/api/notifications')) { fields.add('title'); fields.add('body'); }
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      for (const k of Object.keys(v)) {
        if (typeof v[k] === 'string') { if (fields.has(k)) v[k] = ts(v[k]); }
        else if ((k === 'warnings' || k === 'details') && Array.isArray(v[k])) v[k] = v[k].map((x) => { if (typeof x === 'string') return ts(x); walk(x); return x; });
        else walk(v[k]);
      }
    }
  };
  walk(data);
  return data;
}
