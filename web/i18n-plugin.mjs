// Plugin de Babel: pone la interfaz en inglés sin tocar los textos en español del código.
//
// Al compilar, busca cada texto fijo (JSX, cadenas y plantillas) en src/i18n/en.js y, si tiene traducción,
// lo cambia por __t('texto') o __tf('texto con ${}', [valores]). Al abrir WillyPost se usa uno u otro idioma.
// Solo se tocan los textos escritos en el código: lo que escribe la persona (captions, nombres…) nunca se traduce.
import { EN } from './src/i18n/en.js';

export const norm = (s) => s.replace(/\s+/g, ' ').trim();

/** Igual que hace React con el texto de JSX: quita saltos de línea y sangrías, respeta los espacios interiores. */
export function cleanJsxText(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let last = 0;
  lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i; });
  let out = '';
  lines.forEach((line, i) => {
    let s = line.replace(/\t/g, ' ');
    if (i > 0) s = s.replace(/^ +/, '');
    if (i < lines.length - 1) s = s.replace(/ +$/, '');
    if (s) { out += s; if (i < last) out += ' '; }
  });
  return out;
}

export const templateKey = (node) => norm(node.quasis.map((q) => q.value.cooked).join('${}'));

/** Cadenas que son parte de la lógica (comparaciones, claves, imports), no textos para leer. */
export function isLogic(path) {
  const p = path.parent;
  return p.type.startsWith('Import') || p.type.startsWith('Export') || p.type === 'SwitchCase' || p.type === 'Directive'
    || (p.type === 'BinaryExpression' && /^[!=]==?$/.test(p.operator))
    || ((p.type === 'ObjectProperty' || p.type === 'ClassProperty') && p.key === path.node)
    || (p.type === 'MemberExpression' && p.property === path.node)
    || (p.type === 'JSXAttribute' && /^(className|id|type|href|src|name|role|autoComplete|variant|size|tone)$/.test(p.name.name));
}

export default function willypostI18n({ types: t }) {
  const has = (k) => Object.prototype.hasOwnProperty.call(EN, k);
  return {
    name: 'willypost-i18n',
    visitor: {
      Program(program, state) {
        const file = (state.filename || '').replace(/\\/g, '/');
        if (!/\/web\/src\//.test(file) || /\/src\/i18n\//.test(file)) return;
        let used = false;
        const call = (raw) => {
          used = true;
          const key = norm(raw);
          const lead = raw.match(/^\s*/)[0];
          const trail = raw.match(/\s*$/)[0];
          const args = [t.stringLiteral(key)];
          if (lead || trail) args.push(t.stringLiteral(lead), t.stringLiteral(trail));
          return t.callExpression(t.identifier('__t'), args);
        };
        program.traverse({
          JSXText(path) {
            const text = cleanJsxText(path.node.value);
            if (!has(norm(text))) return;
            path.replaceWith(t.jsxExpressionContainer(call(text)));
            path.skip();
          },
          StringLiteral(path) {
            if (!has(norm(path.node.value)) || isLogic(path)) return;
            const c = call(path.node.value);
            path.replaceWith(path.parent.type === 'JSXAttribute' ? t.jsxExpressionContainer(c) : c);
            path.skip();
          },
          TemplateLiteral(path) {
            if (path.parent.type === 'TaggedTemplateExpression') return;
            const key = templateKey(path.node);
            if (!has(key)) return;
            used = true;
            const raw = path.node.quasis.map((q) => q.value.cooked).join('${}');
            const { expressions } = path.node;
            path.replaceWith(t.callExpression(t.identifier('__tf'), [t.stringLiteral(raw), t.arrayExpression(expressions)]));
            // Los textos que hay dentro de los ${…} también se traducen: no se hace skip().
            path.get('arguments.0').skip();
          },
        });
        if (used) {
          program.unshiftContainer('body', t.importDeclaration(
            [t.importSpecifier(t.identifier('__t'), t.identifier('t')), t.importSpecifier(t.identifier('__tf'), t.identifier('tf'))],
            t.stringLiteral('@i18n'),
          ));
        }
      },
    },
  };
}
