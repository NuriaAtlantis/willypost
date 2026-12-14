// La versión en inglés de la interfaz: que no falte ninguna traducción y que las frases obligatorias de TikTok sean literales.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { EN } from '../web/src/i18n/en.js';
import { EN_SERVER } from '../web/src/i18n/en-server.js';
import { makeServerTranslator } from '../web/src/i18n/server.js';
import { cleanJsxText, isLogic, norm, templateKey } from '../web/i18n-plugin.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const slots = (s) => (s.match(/\$\{\d*\}/g) || []).length;
const files = (dir, re) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), re) : re.test(e.name) ? [path.join(dir, e.name)] : []));

test('cada traducción tiene los mismos huecos que el texto en español', () => {
  for (const [name, dict] of [['en.js', EN], ['en-server.js', EN_SERVER]]) {
    for (const [es, en] of Object.entries(dict)) assert.equal(slots(en), slots(es), `${name}: "${es}"`);
  }
});

test('las frases obligatorias de TikTok son literales', () => {
  const consent = (...parts) => parts.map((p) => EN[p]).join(' ').replace(' .', '.');
  assert.equal(consent('Al publicar, aceptas la', 'Declaración de confirmación de uso de música', 'de TikTok.'),
    "By posting, you agree to TikTok's Music Usage Confirmation.");
  assert.equal(consent('Al publicar, aceptas la', 'Política de contenido de marca', 'y la', 'Declaración de confirmación de uso de música', 'de TikTok.'),
    "By posting, you agree to TikTok's Branded Content Policy and Music Usage Confirmation.");
  assert.equal(consent('Tu vídeo', 'se etiquetará como «Contenido promocional».'), "Your video will be labeled as 'Promotional content'");
  assert.equal(consent('Tu vídeo', 'se etiquetará como «Colaboración pagada».'), "Your video will be labeled as 'Paid partnership'");
  assert.equal(EN['Tienes que indicar si tu contenido te promociona a ti, a un tercero o a ambos.'],
    'You need to indicate if your content promotes yourself, a third party, or both.');
  assert.equal(EN['La visibilidad del contenido de marca no puede ser privada.'], 'Branded content visibility cannot be set to private.');
});

test('los mensajes del servidor se traducen también con valores dentro', () => {
  const ts = makeServerTranslator();
  assert.equal(ts('Publicado en TikTok'), 'Posted to TikTok');
  assert.equal(ts('Tu cuenta de TikTok ya no permite «Solo yo». Elige otra opción de la lista.'), 'Your TikTok account no longer allows “Only me”. Choose another option from the list.');
  assert.equal(ts('TikTok: El contenido de marca no puede ser privado («Solo yo»). Elige otra visibilidad.'), 'TikTok: Branded content visibility cannot be set to private.');
  assert.equal(ts('Un mensaje que nadie ha traducido'), 'Un mensaje que nadie ha traducido');
});

test('los mensajes traducidos del servidor siguen existiendo en el código', () => {
  const src = norm(files(path.join(root, 'server'), /\.js$/).map((f) => fs.readFileSync(f, 'utf8')).join('\n')
    .replace(/\\'/g, "'").replace(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '${}'));
  for (const es of ['Al programar eliges quién puede verlo', 'Sin auditoría de TikTok', 'Hora de publicar en ${}']) assert.ok(src.includes(es), es);
});

// Necesita las dependencias de web/ (solo las tiene quien compila la interfaz).
let babel = null;
try {
  const req = createRequire(path.join(root, 'web', 'package.json'));
  babel = { parse: req('@babel/parser').parse, traverse: req('@babel/traverse').default };
} catch { /* sin dependencias de web/ */ }

test('no falta ningún texto de la interfaz en inglés', { skip: !babel && 'faltan las dependencias de web/' }, () => {
  const missing = [];
  const same = /^(WillyPost|Willy|Post|by Willy SEO Academy|TikTok|YouTube|Claude( Desktop| Code)?|Color|Manual|Email|12k|Facebook|Instagram|Threads|Bluesky|Story|Reel|Agenda|·S|Client key|Client secret|English|Español|en|no|Files|Images?|Clapperboard)$/;
  const spanish = (s) => /[áéíóúñ¿¡«»]/i.test(s) || /(^| )(de|la|el|los|las|no|en|un|una|que|tu|tus|se|con|por|para|al|ya|sin|este|esta)( |$)/i.test(s);
  for (const f of files(path.join(root, 'web', 'src'), /\.jsx?$/)) {
    if (f.includes(`${path.sep}i18n${path.sep}`)) continue;
    const add = (k) => { if (k && !(k in EN)) missing.push(`${path.basename(f)}: ${k}`); };
    const ast = babel.parse(fs.readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });
    babel.traverse(ast, {
      JSXText(p) { const k = norm(cleanJsxText(p.node.value)); if (/[a-záéíóúñ]/i.test(k) && !same.test(k)) add(k); },
      StringLiteral(p) { const k = norm(p.node.value); if (!isLogic(p) && (spanish(k) || /^[A-Z][a-z]+( [a-z]+)*$/.test(k)) && !same.test(k)) add(k); },
      TemplateLiteral(p) { const k = templateKey(p.node); if (spanish(k.replace(/\$\{\}/g, ' ')) && !/^\/|^[\w-]+\/|#t=/.test(k)) add(k); },
    });
  }
  assert.deepEqual(missing, []);
});
