import crypto from 'node:crypto';
import { get, run, now, parseJson } from './db.js';
import { HttpError } from './auth.js';
import { getProvider } from './providers/index.js';
import { getCreds, resolveCreds, saveCandidate, accountAuthMode } from './accounts.js';
import { redirectUriFor } from './config.js';
import { centralCredsFor, loadCentralConfig } from './central.js';

// Una conexión a medio hacer (o una elección de Páginas sin terminar) caduca a los 30 min: así no
// quedan tokens guardados en la base de datos y un enlace de retorno antiguo no vale.
export const PENDING_TTL_MS = 30 * 60 * 1000;
const isStale = (p) => !p.created_at || Date.parse(p.created_at) < Date.now() - PENDING_TTL_MS;

// Con qué se empezó cada conexión ('central' u 'own'), por "state". Así la vuelta usa la misma app y la
// misma dirección de retorno aunque entre medias se guarde o se borre un carné. En modo central se guarda
// además una copia de los datos PÚBLICOS de la app central con los que se abrió la ventana (client_id, relé,
// variante de Instagram): si /config cambia a mitad (p. ej. Instagram pasa de "a través de Facebook" a directo,
// o la red desaparece), la vuelta canjea el código con la misma app que lo emitió. Si WillyPost se reinicia
// a mitad, se vuelve a decidir con la misma regla (carné propio > central).
const pendingMode = new Map();

async function credsForPending(pending, family) {
  const started = pendingMode.get(pending.state);
  if (started?.mode === 'central') {
    if (started.creds) return started.creds;
    await loadCentralConfig();
    return centralCredsFor(family);
  }
  if (started?.mode === 'own') return getCreds(pending.user_id, family);
  return resolveCreds(pending.user_id, family);
}

/**
 * Con qué app se conecta. Al reconectar se usa, si sigue disponible, la MISMA app con la que se conectó la
 * cuenta: TikTok (open_id) y LinkedIn (sub) dan un id distinto por app, así que reconectar con otra app parecería
 * "otra cuenta". Si esa app ya no está (carné borrado o red retirada del modo central), la regla normal.
 */
async function credsForStart(userId, family, reconnectAccountId) {
  const acc = reconnectAccountId ? get('SELECT * FROM accounts WHERE id = ? AND user_id = ?', reconnectAccountId, userId) : null;
  if (acc && acc.mode !== 'manual') {
    if (accountAuthMode(acc) === 'central') {
      await loadCentralConfig();
      const c = centralCredsFor(family);
      if (c?.client_id) return c;
    } else {
      const own = getCreds(userId, family);
      if (own?.client_id) return own;
    }
  }
  return resolveCreds(userId, family);
}

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function pkce(provider) {
  const verifier = b64url(crypto.randomBytes(48));
  const digest = crypto.createHash('sha256').update(verifier).digest();
  // TikTok (Login Kit Desktop) pide el reto en hexadecimal.
  const challenge = provider.pkceMethod === 'tiktok-hex' ? digest.toString('hex') : b64url(digest);
  return { verifier, challenge };
}

/**
 * Empieza un flujo OAuth y devuelve la URL a la que mandar al alumno.
 * Usa el carné propio si está guardado; si no, la app central de WillyPost (modo sin carné).
 */
export async function startOAuth(user, network, reconnectAccountId = null) {
  const provider = getProvider(network);
  if (!provider) throw new HttpError(400, 'Esta red no está disponible por API en esta versión. Añádela en modo manual.');
  if (provider.authType !== 'oauth') throw new HttpError(400, 'Esta red no usa este tipo de conexión.');
  run('DELETE FROM oauth_pending WHERE created_at < ?', new Date(Date.now() - PENDING_TTL_MS).toISOString());
  const creds = await credsForStart(user.id, provider.family, reconnectAccountId);
  if (!creds?.client_id) {
    throw new HttpError(400, `Primero configura tu "carné" de ${provider.label}: pulsa "Configurar carné" y sigue los pasos.`);
  }
  const state = b64url(crypto.randomBytes(24));
  const { verifier, challenge } = pkce(provider);
  run(
    'INSERT INTO oauth_pending (user_id, network, state, code_verifier, account_id_reconnect, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    user.id, network, state, verifier, reconnectAccountId, now(),
  );
  for (const [k, v] of pendingMode) if (v.at < Date.now() - PENDING_TTL_MS) pendingMode.delete(k);
  pendingMode.set(state, { mode: creds.central ? 'central' : 'own', creds: creds.central ? creds : undefined, at: Date.now() });
  const authUrl = provider.getAuthUrl({
    creds, redirectUri: redirectUriFor(provider, creds), state, codeChallenge: challenge, codeVerifier: verifier,
  });
  return { authUrl, central: !!creds.central };
}

const CANCEL_CODES = new Set(['access_denied', 'user_cancelled_login', 'user_cancelled_authorize', 'user_denied', 'consent_required']);

/** Mensaje en español para un error devuelto por la red en la URL de retorno. */
export function friendlyOAuthError(label, error, description, { central = false } = {}) {
  const e = String(error || '');
  const d = String(description || '');
  if (!e && !d) return `${label}: has cancelado la conexión. Pulsa Conectar para intentarlo de nuevo.`;
  if (CANCEL_CODES.has(e.toLowerCase()) || /denied|cancel/i.test(d)) {
    return `${label}: has cancelado la conexión o no has aceptado los permisos. Pulsa Conectar y acepta todos los permisos.`;
  }
  if (central) {
    // Sin carné: no hay app propia que revisar.
    return `${label} ha devuelto un error al conectar (${(d || e).slice(0, 160)}). Vuelve a pulsar Conectar y acepta todos los permisos; si se repite, espera unos minutos y prueba otra vez.`;
  }
  if (/redirect_uri|redirect uri/i.test(d + e)) {
    return `${label}: la dirección de redirección no coincide con la de tu app. Cópiala otra vez desde el asistente de Redes y pégala exactamente igual en la web de ${label}.`;
  }
  if (/scope|permission/i.test(d + e)) {
    return `${label}: tu app no tiene activado alguno de los permisos que pide WillyPost. Revisa la sección de permisos de la guía de ${label}.`;
  }
  if (/invalid_client|client_id|client_key|app id|application/i.test(d + e)) {
    return `${label}: el ID de tu app no es correcto o la app no está activa. Revisa el ID y el secreto de tu carné.`;
  }
  if (/developer|tester|role/i.test(d + e)) {
    return `${label}: tu usuario no tiene permiso para usar esta app (falta aceptar la invitación de probador o tener un rol en la app).`;
  }
  return `${label} ha devuelto un error al conectar (${(d || e).slice(0, 160)}). Revisa la guía de ${label} y vuelve a pulsar Conectar.`;
}

/** Mensaje cuando al reconectar la red devuelve una cuenta distinta de la que se quería reconectar. */
export function reconnectMismatchMessage(label, acc, candidates = []) {
  const want = acc.username ? `${acc.name || acc.username} (${acc.username})` : (acc.name || 'la cuenta que querías reconectar');
  const got = candidates.length === 1 ? (candidates[0].username || candidates[0].name) : null;
  return `Has entrado en ${label} con otra cuenta${got ? ` (${got})` : ''}, no con ${want}. Cierra sesión en ${label} (o abre una ventana de incógnito) y vuelve a pulsar Reconectar entrando con ${want}. No hemos cambiado nada.`;
}

const stripTokens = (c) => ({ external_id: String(c.external_id), name: c.name, username: c.username, avatar_url: c.avatar_url });

// Algunas redes (o el navegador, al recargar) mandan la vuelta dos veces seguidas con el mismo "state".
// La segunda recibe el mismo resultado que la primera, en vez de «La conexión ha caducado o ya se usó».
const callbackResults = new Map();
const CALLBACK_REUSE_MS = 2 * 60 * 1000;

/** Procesa el callback. Devuelve la ruta (hash) a la que redirigir. */
export function handleCallback(query) {
  const key = query?.state ? String(query.state) : '';
  if (key && callbackResults.has(key)) return callbackResults.get(key);
  const result = handleCallbackOnce(query);
  if (key) {
    callbackResults.set(key, result);
    const forget = () => setTimeout(() => callbackResults.delete(key), CALLBACK_REUSE_MS).unref?.();
    result.then(forget, forget);
  }
  return result;
}

async function handleCallbackOnce(query) {
  const { code, state } = query;
  // Meta a veces devuelve error_code/error_message (y error_reason) en vez de error/error_description.
  const error = query.error || query.error_code || query.error_reason;
  const errorDescription = query.error_description || query.error_message || query.error_reason;
  const pending = state ? get('SELECT * FROM oauth_pending WHERE state = ?', String(state)) : null;
  if (!pending) {
    if (error) {
      return `/#/redes?error=${encodeURIComponent(friendlyOAuthError('La red', error, errorDescription, { central: true }))}`;
    }
    return `/#/redes?error=${encodeURIComponent('La conexión ha caducado o ya se usó. Vuelve a pulsar Conectar.')}`;
  }
  const provider = getProvider(pending.network);
  if (isStale(pending)) {
    run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
    return `/#/redes?error=${encodeURIComponent('La conexión ha caducado (pasaron más de 30 minutos). Vuelve a pulsar Conectar.')}`;
  }
  if (pending.candidates) {
    // La elección de Páginas ya está hecha y esperando: un segundo retorno con el mismo "state" no hace nada.
    return `/#/redes?pick=${pending.id}`;
  }
  const startedMode = pendingMode.get(pending.state)?.mode; // undefined si WillyPost se reinició a mitad
  const startedCentral = startedMode === 'central';
  if (error || !code) {
    run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
    pendingMode.delete(pending.state);
    return `/#/redes?error=${encodeURIComponent(friendlyOAuthError(provider?.label || pending.network, error, errorDescription, { central: startedCentral }))}`;
  }
  let creds = null;
  try {
    creds = await credsForPending(pending, provider.family);
    pendingMode.delete(pending.state);
    if (!creds?.client_id) {
      // La app con la que se empezó ya no está (carné borrado a mitad, o WillyPost se reinició y la red ya no
      // está en modo central): sin esto, el proveedor fallaría con un error interno sin explicación.
      run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
      const label = provider?.label || pending.network;
      return `/#/redes?error=${encodeURIComponent(startedCentral
        ? `La conexión sin carné con ${label} no está disponible ahora mismo. Espera unos minutos y vuelve a pulsar Conectar, o usa tu propia app de desarrollador (opción avanzada en Redes).`
        : startedMode === 'own'
          ? `No encontramos el carné de ${label} con el que empezaste la conexión. Configúralo en Redes y vuelve a pulsar Conectar.`
          : `La conexión con ${label} ya no está disponible. Vuelve a pulsar Conectar.`)}`;
    }
    const candidates = await provider.exchangeCode({
      creds, redirectUri: redirectUriFor(provider, creds), code: String(code), codeVerifier: pending.code_verifier,
    });
    // Se apunta en la cuenta con qué app se conectó: el token solo lo puede renovar esa misma app.
    for (const c of candidates || []) c.meta = { ...(c.meta || {}), auth_mode: creds?.central ? 'central' : 'own' };
    if (!candidates?.length) {
      run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
      const what = pending.network === 'facebook' ? 'ninguna Página de Facebook que administres'
        : pending.network === 'gbp' ? 'ninguna ficha de Google Business' : 'ninguna cuenta';
      return `/#/redes?error=${encodeURIComponent(`${provider.label}: no hemos encontrado ${what}.`)}`;
    }
    // Reconexión: actualizamos la cuenta concreta si aparece entre las candidatas.
    if (pending.account_id_reconnect) {
      const acc = get('SELECT * FROM accounts WHERE id = ?', pending.account_id_reconnect);
      const match = acc && candidates.find((c) => String(c.external_id) === acc.external_id);
      if (match) {
        saveCandidate(pending.user_id, pending.network, match);
        run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
        return `/#/redes?ok=${pending.network}`;
      }
      if (acc) {
        // Estaba iniciada otra cuenta de la red: NO se añade en silencio como cuenta nueva.
        run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
        if (accountAuthMode(acc) !== (creds.central ? 'central' : 'own')) {
          // La cuenta se conectó con otra app (carné propio ↔ app de WillyPost). En algunas redes (TikTok, LinkedIn)
          // el id de la cuenta cambia de una app a otra, así que no podemos saber si es la misma persona.
          return `/#/redes?error=${encodeURIComponent(`Esta cuenta de ${provider.label} se conectó con ${accountAuthMode(acc) === 'central' ? 'la app de WillyPost (sin carné)' : 'tu propio carné'} y ahora se ha usado ${creds.central ? 'la app de WillyPost' : 'tu carné'}, así que no podemos reconectarla. Quita la cuenta en Redes y vuelve a conectarla con Conectar. No hemos cambiado nada.`)}`;
        }
        return `/#/redes?error=${encodeURIComponent(reconnectMismatchMessage(provider.label, acc, candidates))}`;
      }
    }
    if (candidates.length === 1) {
      saveCandidate(pending.user_id, pending.network, candidates[0]);
      run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
      return `/#/redes?ok=${pending.network}`;
    }
    run('UPDATE oauth_pending SET candidates = ? WHERE id = ?', JSON.stringify(candidates), pending.id);
    return `/#/redes?pick=${pending.id}`;
  } catch (e) {
    run('DELETE FROM oauth_pending WHERE id = ?', pending.id);
    console.error('[oauth]', pending.network, e);
    // Los ProviderError ya traen un mensaje en español; cualquier otro fallo interno se explica en genérico.
    const msg = e?.name === 'ProviderError' ? e.message
      : `No hemos podido completar la conexión con ${provider?.label || pending.network}. Vuelve a pulsar Conectar; si se repite, ${
        creds?.central ? 'espera unos minutos y prueba otra vez.' : 'revisa el ID y el secreto de tu carné.'}`;
    return `/#/redes?error=${encodeURIComponent(msg)}`;
  }
}

export function getPendingCandidates(user, id) {
  const p = get('SELECT * FROM oauth_pending WHERE id = ? AND user_id = ?', Number(id), user.id);
  if (p && isStale(p)) { run('DELETE FROM oauth_pending WHERE id = ?', p.id); throw new HttpError(404, 'Esta selección ha caducado. Vuelve a pulsar Conectar.'); }
  if (!p || !p.candidates) throw new HttpError(404, 'Esta selección ha caducado. Vuelve a pulsar Conectar.');
  return { network: p.network, candidates: parseJson(p.candidates, []).map(stripTokens) };
}

export function pickCandidates(user, id, externalIds) {
  const p = get('SELECT * FROM oauth_pending WHERE id = ? AND user_id = ?', Number(id), user.id);
  if (p && isStale(p)) { run('DELETE FROM oauth_pending WHERE id = ?', p.id); throw new HttpError(404, 'Esta selección ha caducado. Vuelve a pulsar Conectar.'); }
  if (!p || !p.candidates) throw new HttpError(404, 'Esta selección ha caducado. Vuelve a pulsar Conectar.');
  const wanted = new Set((externalIds || []).map(String));
  const chosen = parseJson(p.candidates, []).filter((c) => wanted.has(String(c.external_id)));
  if (!chosen.length) throw new HttpError(400, 'Elige al menos una.');
  const saved = chosen.map((c) => saveCandidate(user.id, p.network, c));
  run('DELETE FROM oauth_pending WHERE id = ?', p.id);
  return saved;
}
