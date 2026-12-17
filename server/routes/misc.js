import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { all, get, run, now } from '../db.js';
import { HttpError, requireAuth, requireSession, sha256 } from '../auth.js';
import { ROOT, APP_URL, VERSION } from '../config.js';
import { publishingNow } from '../scheduler.js';

export const miscRouter = express.Router();

// "publishing": envíos que se están subiendo ahora mismo. El instalador espera a que lleguen a 0 antes de
// parar WillyPost para actualizarlo (si no, esa publicación quedaría "interrumpida" y habría que revisarla a mano).
miscRouter.get('/api/health', (_req, res) => res.json({ ok: true, app: 'willypost', version: VERSION, publishing: publishingNow() }));

// ---------- Campañas ----------
const PALETTE = ['#5881B9', '#E1306C', '#F5A623', '#16A34A', '#8B5CF6', '#0EA5E9', '#EF4444', '#203046'];

miscRouter.get('/api/campaigns', requireAuth, (req, res) => {
  res.json(all(
    `SELECT c.*, (SELECT COUNT(*) FROM posts p WHERE p.campaign_id = c.id) AS posts_count
     FROM campaigns c WHERE c.user_id = ? ORDER BY c.id DESC`, req.user.id,
  ));
});

const COLOR_RE = /^#[0-9a-f]{3,8}$/i;
const cleanColor = (c, fallback) => (typeof c === 'string' && COLOR_RE.test(c.trim()) ? c.trim() : fallback);

miscRouter.post('/api/campaigns', requireAuth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) throw new HttpError(400, 'Ponle un nombre a la campaña.');
  if (name.length > 120) throw new HttpError(400, 'El nombre de la campaña es demasiado largo.');
  const count = get('SELECT COUNT(*) AS n FROM campaigns WHERE user_id = ?', req.user.id).n;
  const r = run(
    'INSERT INTO campaigns (user_id, name, description, color, created_at) VALUES (?, ?, ?, ?, ?)',
    req.user.id, name, req.body?.description || null, cleanColor(req.body?.color, PALETTE[count % PALETTE.length]), now(),
  );
  res.status(201).json(get('SELECT * FROM campaigns WHERE id = ?', Number(r.lastInsertRowid)));
});

miscRouter.put('/api/campaigns/:id', requireAuth, (req, res) => {
  const c = get('SELECT * FROM campaigns WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  if (!c) throw new HttpError(404, 'Esa campaña no existe.');
  const name = req.body?.name != null ? String(req.body.name).trim() : c.name;
  if (!name) throw new HttpError(400, 'Ponle un nombre a la campaña.');
  run('UPDATE campaigns SET name = ?, description = ?, color = ? WHERE id = ?',
    name.slice(0, 120), req.body?.description ?? c.description, cleanColor(req.body?.color, c.color), c.id);
  res.json(get('SELECT * FROM campaigns WHERE id = ?', c.id));
});

miscRouter.delete('/api/campaigns/:id', requireAuth, (req, res) => {
  run('DELETE FROM campaigns WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

// ---------- Snippets (hashtags y textos guardados) ----------
miscRouter.get('/api/snippets', requireAuth, (req, res) => {
  res.json(all('SELECT * FROM snippets WHERE user_id = ? ORDER BY name', req.user.id));
});

miscRouter.post('/api/snippets', requireAuth, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const text = String(req.body?.text || '').trim();
  if (!name || !text) throw new HttpError(400, 'Pon un nombre y el texto.');
  const r = run('INSERT INTO snippets (user_id, name, text, created_at) VALUES (?, ?, ?, ?)', req.user.id, name, text, now());
  res.status(201).json(get('SELECT * FROM snippets WHERE id = ?', Number(r.lastInsertRowid)));
});

miscRouter.delete('/api/snippets/:id', requireAuth, (req, res) => {
  run('DELETE FROM snippets WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

// ---------- Notificaciones ----------
miscRouter.get('/api/notifications', requireAuth, (req, res) => {
  const items = all('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50', req.user.id)
    .map((n) => ({ ...n, read: !!n.read }));
  res.json({ items, unread: items.filter((n) => !n.read).length });
});

miscRouter.post('/api/notifications/read-all', requireAuth, (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.user.id);
  res.json({ ok: true });
});

// ---------- Claude (MCP) ----------
const MCP_SCRIPT = path.join(ROOT, 'mcp', 'server.js');
const MCP_ARGS = ['--disable-warning=ExperimentalWarning', MCP_SCRIPT];

const DESKTOP_CONFIG = 'claude_desktop_config.json';

const safeReaddir = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
// Cuando Claude se muda a su carpeta nueva deja en la vieja un archivo ".user-data-left.<perfil>": esa ya no la lee.
const abandoned = (dir) => safeReaddir(dir).some((f) => f.startsWith('.user-data-left.'));

/**
 * Dónde guarda Claude Desktop su configuración.
 * - Versión actual (Windows): %LOCALAPPDATA%\Claude-Data\<perfil>\claude_desktop_config.json (tanto la de la
 *   Microsoft Store como la normal). Es la que abre «Ajustes → Desarrollador → Editar configuración».
 * - Versiones antiguas: %APPDATA%\Claude\ o, la de la Microsoft Store, Packages\Claude_*\LocalCache\Roaming\Claude\.
 *   Si existe la carpeta nueva, la antigua ya no se lee aunque siga ahí.
 * Devuelve { active: archivos que lee Claude, old: archivos antiguos que ya no lee }.
 */
export function desktopConfigLocations() {
  const home = os.homedir();
  let dataRoot; let legacy;
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const roaming = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    dataRoot = path.join(local, 'Claude-Data');
    legacy = [path.join(roaming, 'Claude')];
    for (const d of safeReaddir(path.join(local, 'Packages'))) {
      if (/^Claude_/i.test(d)) legacy.push(path.join(local, 'Packages', d, 'LocalCache', 'Roaming', 'Claude'));
    }
  } else if (process.platform === 'darwin') {
    const sup = path.join(home, 'Library', 'Application Support');
    dataRoot = path.join(sup, 'Claude-Data');
    legacy = [path.join(sup, 'Claude')];
  } else {
    dataRoot = path.join(home, '.config', 'Claude-Data');
    legacy = [path.join(home, '.config', 'Claude')];
  }
  // Perfiles de la versión actual: subcarpetas de Claude-Data con datos de Claude dentro.
  const profiles = safeReaddir(dataRoot)
    .map((d) => path.join(dataRoot, d))
    .filter((d) => isDir(d) && !abandoned(d)
      && ['config.json', DESKTOP_CONFIG, 'Local State'].some((f) => fs.existsSync(path.join(d, f))));
  const legacyLive = legacy.filter((d) => isDir(d) && !abandoned(d));
  const activeDirs = profiles.length ? profiles : (legacyLive.length ? legacyLive : [legacy[0]]);
  const oldDirs = legacy.filter((d) => isDir(d) && !activeDirs.includes(d));
  return {
    active: activeDirs.map((d) => path.join(d, DESKTOP_CONFIG)),
    old: oldDirs.map((d) => path.join(d, DESKTOP_CONFIG)),
  };
}

// Comillas dobles: valen igual en PowerShell, en el Símbolo del sistema (cmd) y en el Terminal del Mac. Las rutas de
// Windows van siempre entre comillas: sin ellas, Git Bash se come las barras «\».
const q = (s) => (/[\s"'\\&()<>|;,^$`]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);

/**
 * Comando para Claude Code. Sin "--" ni argumentos que empiecen por guion: PowerShell (la ventana que abre
 * Windows por defecto) se come el "--" al llamar a claude.ps1 y el comando fallaba con «unknown option».
 * Los -e van antes de --scope para que --scope cierre la lista de variables.
 */
function claudeCodeCommand(token) {
  return `claude mcp add -e WILLYPOST_TOKEN=${token} -e WILLYPOST_URL=${APP_URL} --scope user willypost ${q(process.execPath)} ${q(MCP_SCRIPT)}`;
}

function newApiToken(userId, label) {
  const token = `wp_${crypto.randomBytes(24).toString('hex')}`;
  run('INSERT INTO api_tokens (user_id, token_hash, label, created_at) VALUES (?, ?, ?, ?)', userId, sha256(token), label, now());
  return token;
}

/** Lee un JSON tolerando el BOM que añade el Bloc de notas. null si no existe o está vacío; lanza si está roto. */
function readJsonStrict(p) {
  let text;
  try { text = fs.readFileSync(p, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  text = text.replace(/^\uFEFF/, '');
  if (!text.trim()) return null;
  return JSON.parse(text);
}

function readJson(p) {
  try { return readJsonStrict(p); } catch { return null; }
}

/** Escribe sin dejar nunca el archivo a medias (primero a un temporal y luego se renombra). */
function writeFileAtomic(p, text) {
  const tmp = `${p}.willypost-tmp`;
  fs.writeFileSync(tmp, text, 'utf8');
  try {
    fs.renameSync(tmp, p);
  } catch {
    // En Windows, si otro programa tiene el archivo abierto, el renombrado puede fallar: escritura directa.
    try { fs.writeFileSync(p, text, 'utf8'); } finally { fs.rmSync(tmp, { force: true }); }
  }
}

/** Añade WillyPost a un claude_desktop_config.json sin tocar nada más. */
export function installInDesktopConfig(p, entry) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  let cfg = null;
  let original = null;
  try {
    original = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    cfg = readJsonStrict(p);
  } catch (e) {
    if (e instanceof SyntaxError) {
      throw new HttpError(409, `La configuración de Claude Desktop (${p}) tiene un error y no la queremos estropear. Ábrela con el Bloc de notas, corrígela (o bórrala si no la usas) y vuelve a pulsar el botón.`);
    }
    throw e;
  }
  if (cfg !== null && (typeof cfg !== 'object' || Array.isArray(cfg))) {
    throw new HttpError(409, `La configuración de Claude Desktop (${p}) no tiene el formato esperado. Revísala con el Bloc de notas y vuelve a intentarlo.`);
  }
  cfg = cfg || {};
  if (original != null && original.trim()) fs.writeFileSync(`${p}.bak-willypost`, original, 'utf8');
  const servers = cfg.mcpServers && typeof cfg.mcpServers === 'object' && !Array.isArray(cfg.mcpServers) ? cfg.mcpServers : {};
  cfg.mcpServers = { ...servers, willypost: entry };
  writeFileAtomic(p, `${JSON.stringify(cfg, null, 2)}\n`);
}

const sameUrl = (a, b) => String(a || '').replace(/\/+$/, '').replace('//localhost:', '//127.0.0.1:')
  === String(b || '').replace(/\/+$/, '').replace('//localhost:', '//127.0.0.1:');

/**
 * Estado REAL de la conexión con Claude Desktop. Solo es "connected" cuando el conector de WillyPost, arrancado
 * por Claude con la llave que hay en su configuración, ha llegado a hablar con WillyPost.
 *   none        → no está en la configuración que lee Claude.
 *   moved       → solo está en una carpeta antigua que la versión actual de Claude ya no lee.
 *   bad_token   → la llave guardada en Claude ya no vale (Desconectar Claude, reinstalación u otra cuenta).
 *   bad_program → apunta a un programa o a una carpeta de WillyPost que ya no existe.
 *   bad_url     → apunta a otra dirección de WillyPost (por ejemplo, se cambió el puerto).
 *   pending     → todo bien guardado, pero Claude aún no lo ha abierto (falta cerrar y abrir Claude).
 *   connected   → comprobado: Claude ha abierto WillyPost con esa llave (lastUsed = última vez).
 */
export function desktopStatus(userId) {
  const { active, old } = desktopConfigLocations();
  const found = active.map((p) => ({ p, e: readJson(p)?.mcpServers?.willypost })).find((x) => x.e);
  if (!found) {
    const inOld = old.some((p) => readJson(p)?.mcpServers?.willypost);
    return { state: inOld ? 'moved' : 'none', path: active[0] };
  }
  const { p, e } = found;
  const t = e?.env?.WILLYPOST_TOKEN;
  const row = typeof t === 'string'
    ? get('SELECT created_at, last_used_at FROM api_tokens WHERE user_id = ? AND token_hash = ?', userId, sha256(t))
    : null;
  if (!row) return { state: 'bad_token', path: p };
  const script = (Array.isArray(e.args) ? e.args : []).find((a) => /server\.js$/i.test(String(a)));
  if (!e.command || !fs.existsSync(e.command) || !script || !fs.existsSync(script)) return { state: 'bad_program', path: p };
  if (!sameUrl(e.env?.WILLYPOST_URL, APP_URL)) return { state: 'bad_url', path: p };
  if (!row.last_used_at) return { state: 'pending', path: p, since: row.created_at };
  return { state: 'connected', path: p, lastUsed: row.last_used_at };
}

miscRouter.get('/api/claude', requireAuth, (req, res) => {
  const desktop = desktopStatus(req.user.id);
  res.json({
    hasToken: get('SELECT COUNT(*) AS n FROM api_tokens WHERE user_id = ?', req.user.id).n > 0,
    mcp: { command: process.execPath, args: MCP_ARGS, env: { WILLYPOST_URL: APP_URL, WILLYPOST_TOKEN: '<TU_TOKEN>' } },
    claudeCodeCommand: claudeCodeCommand('<TU_TOKEN>'),
    desktop,
    desktopConfigPath: desktop.path,
    desktopInstalled: desktop.state === 'connected',
    desktopStale: ['moved', 'bad_token', 'bad_program', 'bad_url'].includes(desktop.state),
  });
});

// El conector de Claude llama aquí nada más arrancar: así WillyPost sabe que Claude lo ha abierto de verdad.
miscRouter.get('/api/claude/hello', requireAuth, (req, res) => {
  res.json({ ok: true, name: req.user.name });
});

miscRouter.post('/api/claude/token', requireSession, (req, res) => {
  const token = newApiToken(req.user.id, String(req.body?.label || 'Claude').slice(0, 60));
  res.json({
    token,
    claudeCodeCommand: claudeCodeCommand(token),
    mcpJson: { mcpServers: { willypost: { command: process.execPath, args: MCP_ARGS, env: { WILLYPOST_URL: APP_URL, WILLYPOST_TOKEN: token } } } },
  });
});

miscRouter.post('/api/claude/install-desktop', requireSession, (req, res) => {
  // Solo los archivos que lee la versión instalada de Claude (las carpetas antiguas no se tocan).
  const targets = desktopConfigLocations().active;
  const token = newApiToken(req.user.id, 'Claude Desktop');
  const entry = { command: process.execPath, args: MCP_ARGS, env: { WILLYPOST_URL: APP_URL, WILLYPOST_TOKEN: token } };
  const written = [];
  try {
    for (const p of targets) {
      installInDesktopConfig(p, entry);
      written.push(p);
    }
  } catch (e) {
    if (!written.length) run('DELETE FROM api_tokens WHERE token_hash = ?', sha256(token));
    if (e instanceof HttpError) throw e;
    console.error('[claude] install-desktop', e);
    throw new HttpError(500, `No hemos podido guardar la configuración de Claude Desktop (${e.code || 'error'}). Cierra Claude Desktop del todo y vuelve a intentarlo.`);
  }
  // Los tokens de instalaciones anteriores ya no los usa nadie: los revocamos.
  run(`DELETE FROM api_tokens WHERE user_id = ? AND label = 'Claude Desktop' AND token_hash <> ?`, req.user.id, sha256(token));
  res.json({ ok: true, path: written[0], paths: written, desktop: desktopStatus(req.user.id), message: 'Guardado. Ahora cierra Claude del todo (también desde el icono junto al reloj) y vuelve a abrirlo.' });
});

// Revoca todos los tokens de Claude (por ejemplo, si has compartido uno sin querer).
miscRouter.delete('/api/claude/token', requireSession, (req, res) => {
  const r = run('DELETE FROM api_tokens WHERE user_id = ?', req.user.id);
  res.json({ ok: true, revoked: Number(r.changes) });
});
