// Traductor de los mensajes fijos del servidor (errores, avisos y notificaciones). Sin dependencias: se prueba con node.
import { EN_SERVER } from './en-server.js';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function makeServerTranslator(dict = EN_SERVER) {
  const patterns = Object.keys(dict).filter((k) => k.includes('${}'))
    .map((k) => ({ re: new RegExp('^' + k.split('${}').map(esc).join('([\\s\\S]*?)') + '$'), en: dict[k], weight: k.replace(/\$\{\}/g, '').length }))
    .sort((a, b) => b.weight - a.weight);
  const one = (msg, depth) => {
    if (typeof msg !== 'string' || !msg) return msg;
    const key = msg.trim();
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    if (depth > 4) return msg;
    for (const p of patterns) {
      const m = p.re.exec(key);
      if (!m) continue;
      let i = 0;
      return p.en.replace(/\$\{(\d*)\}/g, (_, n) => one(m[n ? Number(n) : ++i] || '', depth + 1));
    }
    // "TikTok: <mensaje conocido>" → se traduce lo que va detrás del nombre de la red.
    const pre = /^([A-Z][\w ]{2,30}): ([\s\S]+)$/.exec(key);
    if (pre) return `${pre[1]}: ${one(pre[2], depth + 1)}`;
    return msg;
  };
  return (msg) => one(msg, 0);
}
