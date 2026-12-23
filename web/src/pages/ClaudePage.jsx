import { useEffect, useState } from 'react';
import { Bot, Monitor, Terminal, MessageSquareText, KeyRound, Check, Copy, ShieldCheck, FileEdit, CalendarCheck, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { useToast } from '../lib/toast.jsx';
import { Button, PageHeader, IconBox, CopyButton, Switch, Badge, Spinner, useConfirm } from '../components/ui.jsx';

const EXAMPLES = [
  'Hazme una campaña de Black Friday de 2 semanas para Instagram y TikTok.',
  'Mira mi calendario y dime qué huecos libres tengo esta semana en Instagram.',
  'Escribe 5 posts para LinkedIn sobre errores típicos de SEO local y prográmalos a las 9:00 de lunes a viernes.',
  'Convierte este texto en versiones para Instagram, Facebook y Threads, con hashtags solo en Instagram.',
  'Sube la carpeta con mis 6 fotos (te paso la ruta) y prepárame un carrusel con consejos para mi negocio, como borrador.',
  'Reorganiza la próxima semana para que no haya más de 1 publicación al día en cada red.',
];

export default function ClaudePage() {
  const app = useApp();
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [token, setToken] = useState(null);
  const [busy, setBusy] = useState('');
  const [adv, setAdv] = useState(false);
  const [confirm, confirmEl] = useConfirm();
  const mode = app.claudeMode;

  const [manual, setManual] = useState(false);
  const load = () => api.get('/api/claude').then(setInfo).catch((e) => { toast.error(e.message); setInfo({}); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Mientras falte reiniciar Claude, miramos cada pocos segundos: en cuanto Claude abre WillyPost, pasa a «Conectado».
  const dState = info?.desktop?.state;
  useEffect(() => {
    if (dState !== 'pending') return undefined;
    const id = setInterval(() => { api.get('/api/claude').then(setInfo).catch(() => {}); }, 4000);
    return () => clearInterval(id);
  }, [dState]);

  const install = async () => {
    setBusy('install');
    try {
      const r = await api.post('/api/claude/install-desktop');
      toast.success('Guardado en Claude. Ahora ciérralo del todo y vuelve a abrirlo.', 9000);
      setInfo((i) => ({ ...i, desktop: r?.desktop || i?.desktop, desktopConfigPath: r?.path || i?.desktopConfigPath }));
    } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const genToken = async () => {
    setBusy('token');
    try { const r = await api.post('/api/claude/token'); setToken(r.token); load(); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const revoke = async () => {
    const ok = await confirm({ title: '¿Desconectar Claude?', text: 'Todos tus tokens dejarán de funcionar (también el de Claude Desktop) y Claude no podrá usar WillyPost hasta que lo vuelvas a conectar.', ok: 'Sí, desconectar', danger: true });
    if (!ok) return;
    setBusy('revoke');
    try { await api.del('/api/claude/token'); setToken(null); toast.success('Claude desconectado.'); load(); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const setMode = async (m) => {
    try { await app.saveSettings({ claude_mode: m }); toast.success(m === 'schedule' ? 'Claude programará directamente.' : 'Claude dejará borradores para que los apruebes.'); } catch (e) { toast.error(e.message); }
  };

  if (!info) return <Spinner />;
  // Si acabas de generar el token, lo ponemos ya dentro del comando para que solo tengas que copiarlo.
  const codeCmd = info.claudeCodeCommand ? (token ? info.claudeCodeCommand.replace('<TU_TOKEN>', token) : info.claudeCodeCommand) : '';
  const needsToken = !!info.claudeCodeCommand && !token && info.claudeCodeCommand.includes('<TU_TOKEN>');
  // Si ya has generado el token, el bloque para pegar a mano lo lleva dentro.
  const mcpBlock = info.mcp ? (token ? { ...info.mcp, env: { ...info.mcp.env, WILLYPOST_TOKEN: token } } : info.mcp) : null;
  const mcpJson = mcpBlock ? JSON.stringify({ mcpServers: { willypost: mcpBlock } }, null, 2) : '';
  const d = info.desktop || { state: info.desktopInstalled ? 'connected' : 'none' };
  const lastUsed = d.lastUsed ? new Date(d.lastUsed).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  const fixNeeded = ['moved', 'bad_token', 'bad_program', 'bad_url'].includes(d.state);

  return (
    <div>
      {confirmEl}
      <PageHeader eyebrow="Inteligencia artificial" title="Trabaja con" pill="Claude"
        sub="Conecta Claude a WillyPost y pídele campañas enteras con lenguaje normal. Él las prepara, tú las apruebas." />

      <div className="steps3">
        <div className="card step-card">
          <span className="step-num">1</span>
          <IconBox icon={Monitor} />
          <h3>Conéctalo</h3>
          <p>Un clic y Claude Desktop sabrá usar WillyPost. Si usas Claude Code, copia el comando de abajo.</p>
        </div>
        <div className="card step-card">
          <span className="step-num">2</span>
          <IconBox icon={MessageSquareText} />
          <h3>Pídele lo que quieras</h3>
          <p>“Hazme una campaña de Black Friday…”. Claude mira tu calendario, escribe los textos y los organiza.</p>
        </div>
        <div className="card step-card">
          <span className="step-num">3</span>
          <IconBox icon={ShieldCheck} />
          <h3>Revisa y aprueba</h3>
          <p>Verás sus propuestas con la etiqueta “Propuesto por Claude” y las apruebas con un clic.</p>
        </div>
      </div>

      <div className="two-col">
        <section className="card">
          <div className="set-head"><IconBox icon={Monitor} /><div><h3>Claude Desktop</h3><p>La forma más fácil para empezar.</p></div>
            {d.state === 'connected' ? <Badge tone="green" icon={Check}>Conectado</Badge>
              : d.state === 'pending' ? <Badge tone="amber">Falta un paso</Badge>
                : fixNeeded ? <Badge tone="amber">Hay que reconectar</Badge> : null}</div>
          {d.state === 'connected' ? (
            <p>Comprobado: Claude ha abierto WillyPost con tu token. Última vez: <b>{lastUsed}</b>. Ya puedes pedirle campañas.</p>
          ) : d.state === 'pending' ? (
            <div className="notice warn"><div>
              <b>Ya está guardado en Claude. Falta reiniciarlo:</b>
              <p>Cierra Claude del todo (también desde el icono que hay junto al reloj: clic derecho → Salir) y vuelve a abrirlo. Esta página pondrá «Conectado» sola en cuanto Claude abra WillyPost.</p>
              <p className="muted">¿Ya lo has hecho y sigue igual? WillyPost tiene que estar abierto cuando abres Claude. Si aun así no cambia, usa el plan B de abajo.</p>
            </div></div>
          ) : d.state === 'moved' ? (
            <p className="muted">La conexión que hiciste antes se guardó en un sitio que la versión actual de Claude ya no lee. Pulsa el botón y quedará en el sitio correcto.</p>
          ) : d.state === 'bad_token' ? (
            <p className="muted">Claude tiene guardado un token de WillyPost que ya no vale (por ejemplo, porque pulsaste «Desconectar Claude» o reinstalaste WillyPost). Pulsa el botón para darle uno nuevo.</p>
          ) : d.state === 'bad_program' ? (
            <p className="muted">La conexión guardada en Claude apunta a una carpeta de WillyPost que ya no existe (WillyPost se ha movido o actualizado). Pulsa el botón para arreglarla.</p>
          ) : d.state === 'bad_url' ? (
            <p className="muted">La conexión guardada en Claude apunta a otra dirección de WillyPost. Pulsa el botón para arreglarla.</p>
          ) : (
            <p>Pulsa el botón y WillyPost se añade solo a la configuración de Claude. Después, cierra Claude del todo y vuelve a abrirlo.</p>
          )}
          <Button icon={Bot} loading={busy === 'install'} onClick={install}>{d.state === 'none' ? 'Conectar con Claude Desktop' : 'Volver a conectar con Claude Desktop'}</Button>
          {info.desktopConfigPath ? <small className="muted block mt">Archivo de configuración: <code>{info.desktopConfigPath}</code></small> : null}
          <div className="mt">
            <Button variant="ghost" size="sm" onClick={() => setManual((v) => !v)}>{manual ? <ChevronUp size={16} /> : <ChevronDown size={16} />} Plan B: hacerlo a mano</Button>
            {manual && (
              <ol className="mt">
                <li>{token ? 'Copia este bloque (ya lleva tu token):' : <>Pulsa <b>Generar mi token</b> y copia el bloque que aparece.</>}
                  {!token ? <div className="mt"><Button variant="secondary" size="sm" icon={KeyRound} loading={busy === 'token'} onClick={genToken}>Generar mi token</Button></div>
                    : <div className="code-box block mt"><pre>{mcpJson}</pre><CopyButton text={mcpJson} /></div>}</li>
                <li>En Claude: <b>Ajustes → Desarrollador → Editar configuración</b>. Se abre el archivo de configuración correcto.</li>
                <li>Si el archivo está vacío, pega el bloque entero. Si ya tiene <code>mcpServers</code>, pega solo la parte de <code>willypost</code> dentro. Guarda, cierra Claude del todo y vuelve a abrirlo.</li>
              </ol>
            )}
          </div>
        </section>

        <section className="card">
          <div className="set-head"><IconBox icon={Terminal} /><div><h3>Claude Code</h3><p>Si trabajas desde la terminal.</p></div></div>
          <p>Pega este comando en tu terminal una sola vez:</p>
          {needsToken ? (
            <>
              <p className="muted">Este comando necesita tu token personal (como una contraseña para Claude). Pulsa el botón y lo pongo dentro del comando por ti.{info.hasToken ? ' Ya habías generado uno antes: si no lo guardaste, genera otro sin problema.' : ''}</p>
              <Button variant="secondary" icon={KeyRound} loading={busy === 'token'} onClick={genToken}>Generar mi token</Button>
            </>
          ) : codeCmd ? (
            <>
              <div className="code-box"><code>{codeCmd}</code><CopyButton text={codeCmd} /></div>
              {token ? <small className="muted">Este comando ya lleva tu token. Cópialo ahora: por seguridad no volveré a mostrarlo.</small> : null}
              <small className="muted block mt">Funciona igual en PowerShell (la ventana que abre Windows), en el Símbolo del sistema y en el Terminal del Mac. Para comprobarlo, escribe <code>claude mcp list</code>: junto a willypost debe poner «Connected».</small>
            </>
          ) : <p className="muted">Cargando…</p>}
        </section>
      </div>

      <section className="card mt-lg">
        <div className="set-head"><IconBox icon={FileEdit} /><div><h3>¿Qué hace Claude con lo que crea?</h3><p>Tú decides cuánta libertad le das.</p></div></div>
        <div className="mode-grid">
          <button className={`mode-card ${mode === 'draft' ? 'on' : ''}`} onClick={() => setMode('draft')}>
            <FileEdit size={22} />
            <b>Que me lo proponga como borrador <Badge tone="green">Recomendado</Badge></b>
            <span>Todo lo que cree Claude llegará como borrador “Propuesto por Claude”. No sale nada hasta que lo apruebes.</span>
          </button>
          <button className={`mode-card ${mode === 'schedule' ? 'on' : ''}`} onClick={() => setMode('schedule')}>
            <CalendarCheck size={22} />
            <b>Que programe directamente</b>
            <span>Claude deja las publicaciones programadas y saldrán a su hora. Revisa el calendario de vez en cuando.</span>
          </button>
        </div>
        <div className="mode-switch">
          <Switch checked={mode === 'schedule'} onChange={(v) => setMode(v ? 'schedule' : 'draft')} label="Claude programa directamente" />
          <span>{mode === 'schedule' ? 'Claude programa directamente' : 'Claude deja borradores para que los apruebes'}</span>
        </div>
      </section>

      <section className="card mt-lg">
        <div className="set-head"><IconBox icon={Sparkles} /><div><h3>Prueba a pedirle esto</h3><p>Copia una frase y pégala en Claude.</p></div></div>
        <div className="examples">
          {EXAMPLES.map((e) => (
            <div className="example" key={e}>
              <p>“{e}”</p>
              <CopyButton text={e} />
            </div>
          ))}
        </div>
      </section>

      <section className="card mt-lg">
        <div className="set-head"><IconBox icon={KeyRound} /><div><h3>Acceso avanzado</h3><p>Token para conectar otros programas compatibles con MCP.</p></div>
          <Button variant="ghost" size="sm" onClick={() => setAdv((v) => !v)}>{adv ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {adv ? 'Ocultar' : 'Mostrar'}</Button></div>
        {adv && (
          <>
            <p>El token es como una contraseña para Claude. {info.hasToken ? 'Ya tienes al menos uno. Si crees que alguien lo ha visto, pulsa “Desconectar Claude”: todos dejarán de funcionar y podrás generar uno nuevo.' : 'Aún no has generado ninguno.'}</p>
            <div className="btn-row">
              <Button variant="secondary" icon={KeyRound} loading={busy === 'token'} onClick={genToken}>{info.hasToken ? 'Generar token nuevo' : 'Generar token'}</Button>
              {info.hasToken ? <Button variant="ghost" loading={busy === 'revoke'} onClick={revoke}>Desconectar Claude</Button> : null}
            </div>
            {token && (
              <div className="notice warn mt"><div>
                <b>Cópialo ahora: no volverás a verlo.</b>
                <div className="code-box"><code>{token}</code><CopyButton text={token} /></div>
              </div></div>
            )}
            {mcpJson && (
              <>
                <p className="mt">Configuración MCP (para conectar a mano):</p>
                <div className="code-box block"><pre>{mcpJson}</pre><CopyButton text={mcpJson} /></div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
