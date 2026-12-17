# WillyPost

**Programa tus redes en un rato, no en toda la semana.**

WillyPost es un programador de redes sociales **gratuito** que se instala en tu propio ordenador (Windows o Mac). Es un regalo sin ánimo de lucro de Nuria Olive Soler, profesora de la [Willy SEO Academy](https://willyseo.net), para cualquiera que lo quiera usar (empezando por los alumnos de la Academia).

- **Calendario visual**: ves el mes entero y arrastras las publicaciones para cambiarlas de día.
- **8 redes en un solo sitio**: Facebook (Páginas), Instagram, Threads, TikTok, YouTube Shorts, Google Business Profile, LinkedIn y Bluesky.
- **Posts, carruseles, Reels y stories**, con un texto adaptado a cada red y vista previa.
- **Cola de publicaciones**: eliges tus horas y WillyPost busca el siguiente hueco libre.
- **Claude te monta campañas**: conecta Claude Desktop o Claude Code y pídele “una campaña de Black Friday de 2 semanas”. Llega a tu calendario como borrador para que la apruebes.
- **Modo manual**: si una red no deja publicar automáticamente, a su hora te avisa y te deja el texto y los archivos listos.
- **Conectar es pulsar «Conectar» y aceptar**: WillyPost tiene sus propias apps registradas en Meta, TikTok, Google y LinkedIn (titular: Diving With Us SL). Ya no hace falta crear una app de desarrollador.
- **Tus datos son solo tuyos**: todo se guarda en tu ordenador. El servicio de conexión `auth.willypost.com` solo ve los códigos de paso, al conectar o renovar una red, y no guarda nada.

> **Web con las guías paso a paso:** <https://willypost.com/>

---

## Descargar e instalar (3 pasos)

No hace falta saber de informática. El instalador **no pide contraseña de administrador** y tarda unos 2 minutos. Necesitas conexión a internet.

### Windows 10 u 11

1. **Descarga el instalador:** **[Instalar-WillyPost.exe](https://willypost.com/descargas/Instalar-WillyPost.exe)** (es muy pequeño, unos 140 KB).
   - Si el navegador avisa de que el archivo *“no se descarga habitualmente”*, elige **Conservar** (en Edge: pulsa **···** → **Conservar** → **Mostrar más** → **Conservar de todas formas**).
2. Haz **doble clic en `Instalar-WillyPost.exe`** (lo tienes en la carpeta **Descargas**).
   - Si Windows muestra *“Windows protegió su PC”*: pulsa **Más información** y luego **Ejecutar de todas formas**.
   - Es normal: Windows avisa de todos los programas que no vienen de su tienda.
   - Si tu antivirus lo bloquea, permite el archivo (WillyPost solo copia archivos a tu usuario y descarga Node.js de nodejs.org).
3. **Espera** a ver una ventana negra con los pasos: primero descarga la última versión de WillyPost y después la instala (pasos del 1 al 6). Al terminar dice **LISTO** y se abre **WillyPost en tu navegador** (<http://localhost:4747>). Cierra la ventana negra pulsando una tecla.

Te deja un icono **WillyPost** en el Escritorio y en el menú Inicio, y arranca solo al iniciar sesión (en segundo plano, sin ventanas). Cuando termine, puedes borrar `Instalar-WillyPost.exe` (o guardarlo para actualizar).

<details>
<summary><b>Descarga manual (ZIP)</b>: si el .exe no te funciona</summary>

1. Descarga el ZIP: **[Descargar WillyPost (ZIP)](https://github.com/NuriaAtlantis/willypost/archive/refs/heads/main.zip)**.
2. **Descomprime el ZIP**: clic derecho sobre el archivo → **Extraer todo…** → **Extraer**.
   - **Importante:** no hagas doble clic dentro del ZIP sin descomprimirlo. Si lo haces, el instalador dirá “No encuentro los archivos”: cierra la ventana y descomprime primero.
   - Se abre una carpeta nueva. Si dentro ves solo otra carpeta con el mismo nombre, entra en ella hasta ver los archivos **Instalar WillyPost** y **README**.
3. Haz **doble clic en `Instalar WillyPost`** (el que tiene el icono de engranajes y **no** termina en `.command`). Si Windows avisa, igual que arriba: **Más información** → **Ejecutar de todas formas** (o, si muestra *“Advertencia de seguridad de Abrir archivo”*, **Ejecutar**).

</details>

### Mac (macOS 11 o superior)

1. **Descarga el ZIP:** **[Descargar WillyPost (ZIP)](https://github.com/NuriaAtlantis/willypost/archive/refs/heads/main.zip)**. (Otra opción: en la [página principal del proyecto](https://github.com/NuriaAtlantis/willypost), botón verde **Code** → **Download ZIP**.)
2. **Descomprime el ZIP**: doble clic sobre el archivo (en Descargas). Se crea una carpeta nueva; ábrela.
3. Haz **doble clic en `Instalar WillyPost.command`** (el que termina en `.command`).
4. **La primera vez, macOS bloqueará el archivo** porque viene de internet (es el aviso de seguridad *Gatekeeper*; es normal). Verás una ventana que dice que “no se puede abrir” o que “Apple no ha podido comprobar que no contenga software malicioso”. Según tu macOS:
   - **macOS 14 (Sonoma) o anterior:** pulsa **Cancelar**, haz **clic derecho** (o Control + clic) sobre el archivo → **Abrir** → **Abrir**.
   - **macOS 15 (Sequoia) o posterior:** pulsa **Listo**. Abre **Ajustes del Sistema → Privacidad y seguridad**, baja hasta el final, pulsa **Abrir igualmente** junto al aviso de `Instalar WillyPost.command`, escribe la contraseña de tu Mac (o usa Touch ID) y pulsa **Abrir**.
   - **Plan B (funciona siempre, en cualquier macOS):** abre la app **Terminal** (⌘ + Espacio, escribe “Terminal” e Intro), escribe `bash` seguido de **un espacio**, **arrastra** el archivo `Instalar WillyPost.command` dentro de la ventana de la Terminal y pulsa **Intro**.
   - Si macOS pregunta si la Terminal puede acceder a la carpeta **Descargas**, pulsa **Permitir** (si dijiste que no, actívalo en Ajustes del Sistema → Privacidad y seguridad → Archivos y carpetas → Terminal).
5. **Espera** unos 2 minutos: la Terminal te va contando los pasos. Al terminar dice **LISTO** y se abre **WillyPost en tu navegador** (<http://localhost:4747>).

Te crea la app **WillyPost** (búscala con ⌘ + Espacio, escribiendo “WillyPost”) y arranca sola al encender el Mac. Si macOS avisa de un “elemento en segundo plano” (puede aparecer como **node**), déjalo **activado**. Si lo desactivaste: Ajustes del Sistema → General → Ítems de inicio → activa *node* en “Permitir en segundo plano” y vuelve a ejecutar el instalador.

Si al abrir el instalador dice *“permiso denegado”*, usa el **Plan B** de arriba (es lo más fácil).

> El instalador copia WillyPost a una carpeta propia (`%LOCALAPPDATA%\WillyPost\app` en Windows, `~/Library/Application Support/WillyPost/app` en Mac), así que **cuando termine puedes borrar la carpeta que descomprimiste y el ZIP** (o `Instalar-WillyPost.exe`).

### Si algo falla

| Qué ves | Qué hacer |
|---|---|
| “No he podido descargar WillyPost” (con `Instalar-WillyPost.exe`) | Es la conexión a internet. Vuelve a abrir `Instalar-WillyPost.exe`. Si sigue igual, usa la **Descarga manual (ZIP)**. |
| “No encuentro los archivos de instalación” | No has descomprimido el ZIP. Clic derecho → Extraer todo, y abre el instalador desde la carpeta nueva. |
| Falla la descarga de Node o de las piezas | Es la conexión a internet. Comprueba que navegas bien y vuelve a hacer doble clic en **Instalar WillyPost**: continúa donde se quedó. En una red de empresa o colegio, prueba con otra red (p. ej. el móvil como punto de acceso). |
| “Otro programa está usando el puerto 4747” | Reinicia el ordenador y vuelve a ejecutar el instalador. |
| El texto rojo habla de “scripts” o “directivas” (Windows) | Tu ordenador (de empresa o colegio) bloquea instaladores. Prueba en otro ordenador o escribe a nuria.olive@gmail.com. |
| El navegador dice “No se puede acceder” | Abre el icono **WillyPost** del Escritorio (Windows) o desde Spotlight: ⌘ + Espacio y escribe WillyPost (Mac). Si sigue igual, vuelve a ejecutar el instalador (repara la instalación). |

Cualquier error deja un registro en `%APPDATA%\WillyPost\logs\servidor.log` (Windows) o `~/Library/Application Support/WillyPost/logs/servidor.log` (Mac). Si te atascas, escribe a nuria.olive@gmail.com y adjunta lo que pone la ventana.

---

## Tus primeros pasos

1. **Crea tu cuenta.** Email y contraseña, solo en tu ordenador. Guarda el **código de recuperación** que te muestra: sirve para restablecer la contraseña.
2. **Conecta tu primera red** en **Redes**: pulsa **Conectar** y acepta los permisos en la ventana de la red. Las [guías](https://willypost.com/guias/index.html) te enseñan qué vas a ver.
3. **Programa tu primera publicación** con **+ Crear publicación**.

| Guía | Tiempo |
|---|---|
| [Facebook](https://willypost.com/guias/facebook.html) · [Instagram](https://willypost.com/guias/instagram.html) · [Threads](https://willypost.com/guias/threads.html) | 2 min cada una |
| [TikTok](https://willypost.com/guias/tiktok.html) · [YouTube Shorts](https://willypost.com/guias/youtube.html) · [Google Business Profile](https://willypost.com/guias/gbp.html) · [LinkedIn](https://willypost.com/guias/linkedin.html) | 2 min cada una |
| [Bluesky](https://willypost.com/guias/bluesky.html) | 3 min (contraseña de aplicación) |
| [Claude](https://willypost.com/guias/claude.html) | 10 min |

> **¿Ya no hace falta crear una app de desarrollador?** No, en cuanto cada red aprueba la app central de WillyPost: entonces conectar es pulsar **Conectar** y aceptar. Si una red todavía no está aprobada, WillyPost te pide un “carné” para ella: usa la **opción avanzada** de su guía (tu propia app, gratis) o el modo manual. Tu propia app sigue siendo una opción siempre que la prefieras: si la guardas, WillyPost la usa en lugar de la central.

Ojo: **cada 30 días hay que reconectar cada red** (un clic en Redes → Reconectar). Desde el día 25, WillyPost te avisa.

## Conecta Claude

Dentro de WillyPost, abre **Claude** y pulsa **Conectar con Claude Desktop** (o copia el comando para Claude Code, que vale en PowerShell, en el Símbolo del sistema y en el Terminal del Mac). Después, reinicia Claude: la tarjeta pasará a «Conectado» cuando WillyPost compruebe que Claude ha entrado de verdad. Y pídele, por ejemplo:

> *“Hazme una campaña de Black Friday de 2 semanas para Instagram y TikTok.”*

Por defecto, lo que crea Claude llega como **borrador “Propuesto por Claude”**: tú lo apruebas. Más detalles en la [guía de Claude](https://willypost.com/guias/claude.html).

---

## Actualizar

- **Windows:** vuelve a abrir **`Instalar-WillyPost.exe`** (si ya no lo tienes, [descárgalo otra vez](https://willypost.com/descargas/Instalar-WillyPost.exe)). Siempre instala la última versión.
- **Mac** (o si instalaste con el ZIP): descarga el **ZIP nuevo**, descomprímelo y vuelve a hacer doble clic en **Instalar WillyPost** (en Mac, igual que la primera vez; si macOS vuelve a avisar, repite el Plan B).

Es seguro: **tus datos se conservan** porque viven aparte, en `%APPDATA%\WillyPost` (Windows) o `~/Library/Application Support/WillyPost` (Mac). Ejecutar el instalador otra vez también sirve para **reparar** una instalación que no arranca.

## Desinstalar

- **Windows:** haz doble clic en **`Desinstalar WillyPost`** (también está en el menú Inicio → WillyPost).
- **Mac:** abre la Terminal, escribe `bash ~/Library/Application\ Support/WillyPost/app/scripts/mac/desinstalar.sh` y pulsa Intro (o abre `Desinstalar WillyPost.command` de la carpeta que descomprimiste, igual que el instalador).

Quita los iconos, el arranque automático y la aplicación. **Antes de borrar tus datos (publicaciones, cuentas conectadas…) te pregunta**, y tienes que escribir `BORRAR` para confirmarlo. Para quitar también los permisos en cada red social, mira [Borrar mis datos](https://willypost.com/borrar-datos.html).

## Preguntas frecuentes

**¿Es de verdad gratis?** Sí. Sin cuotas, sin límite de redes y sin ánimo de lucro. Nadie puede venderlo ni cobrar por él.

**¿Tiene que estar el ordenador encendido?** Sí: WillyPost vive en tu ordenador y publica a la hora programada si está encendido. Si estaba apagado, al arrancar te pregunta qué hacer con lo que se quedó atrás (publicar ahora, reprogramar u omitir).

**¿Tengo que crear mi propio “carné” en cada red?** Ya no: WillyPost usa sus apps aprobadas por cada red y tú solo pulsas **Conectar**. Si prefieres que las claves sean solo tuyas, o una red aún no está aprobada, cada guía explica la opción avanzada de usar tu propia app.

**¿Cómo publica en TikTok?** Tú eliges en cada publicación: directamente o a tu bandeja de TikTok (lo terminas en la app). TikTok exige una auditoría para publicar en abierto desde una app; hasta que la app de WillyPost la tenga, la publicación directa solo funciona en privado y, si TikTok no la acepta, WillyPost manda el vídeo a tu bandeja y te avisa.

**¿Se abre en el navegador? ¿Es una web?** Se abre en tu navegador, pero funciona **en tu ordenador** (`http://localhost:4747`); no hay ninguna web de WillyPost con tus datos.

**No se abre / el navegador dice “No se puede acceder”.** Haz doble clic en el icono **WillyPost** del Escritorio (o, en Mac, búscalo con ⌘ + Espacio). Si sigue igual, vuelve a ejecutar **Instalar WillyPost**: repara la instalación. Los registros están en `%APPDATA%\WillyPost\logs` (Windows) o `~/Library/Application Support/WillyPost/logs` (Mac).

**¿Cómo lo paro?** Casi nunca hace falta: está pensado para estar siempre encendido, en segundo plano. Si quieres pararlo: en Windows, menú Inicio → WillyPost → **Detener WillyPost**; en Mac, abre la Terminal y escribe `bash ~/Library/Application\ Support/WillyPost/app/scripts/mac/detener.sh`. Al abrir el icono de WillyPost se vuelve a arrancar.

**¿Y en Linux?** No hay instalador oficial. Con Node 22.13 o superior: `npm ci --omit=dev` y `npm start`.

**Me he atascado.** Pregunta en la comunidad de la Academia o escribe a nuria.olive@gmail.com.

---

## Para desarrolladores

```bash
npm ci            # dependencias
npm start         # arranca en http://localhost:4747
npm run dev       # con recarga
npm run build:web # recompila la interfaz (web/dist se sube al repo)
npm run mcp       # servidor MCP (stdio) para Claude
```

- Node.js ≥ 22.13 (usa `node:sqlite`). Ejecuta siempre con `node --disable-warning=ExperimentalWarning server/index.js`.
- Estructura y contrato entre módulos: [`SPEC.md`](SPEC.md).
- `scripts/`: instaladores (`windows/*.ps1`, `mac/*.sh`) y `make-icons.mjs` (regenera los iconos con `sharp`).
- `scripts/windows/exe/`: fabrica `docs/descargas/Instalar-WillyPost.exe` con **IExpress** (viene con Windows, no hay que instalar nada): `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\exe\build-exe.ps1`. El .exe solo lleva un lanzador que descarga el ZIP de `main` y ejecuta `scripts/windows/instalar.ps1`, así que **no hay que reconstruirlo en cada versión** (solo si cambias algo de esa carpeta). No está firmado: por eso Windows muestra el aviso de SmartScreen.
- `docs/`: web de documentación para **GitHub Pages** con dominio propio `willypost.com` (Settings → Pages → *Deploy from a branch* → `main` / `/docs`; `docs/CNAME`). El dominio, la URL del repositorio y el email de contacto se cambian **solo en `docs/config.js`** (y en `server/config.js` y el broker si cambia el dominio). Modo central (apps aprobadas por cada red): ver [`CENTRAL.md`](CENTRAL.md).
- `solicitudes/`: kit para pedir la aprobación de las apps centrales en Meta, TikTok, Google y LinkedIn (empieza por `solicitudes/LEEME.md`).
- Variables de los instaladores (para pruebas): `DRYRUN=1` (solo muestra lo que haría), `WILLYPOST_APP_DIR`, `WILLYPOST_DATA`, `WILLYPOST_PORT`, `WILLYPOST_FORCE=1`, `WILLYPOST_NO_OPEN=1`, `WILLYPOST_SKIP_SHORTCUTS=1`. Solo para el .exe: `WILLYPOST_ZIP_URL` (otro ZIP: URL o ruta local) y `WILLYPOST_NO_PAUSE=1` (no espera una tecla al final).
- **Antes de publicar** el repositorio (y cada vez que cambies los scripts), haz `git add` de los archivos modificados y da permiso de ejecución a los scripts de Mac (git no lo guarda por `.gitattributes`):

  ```bash
  git update-index --chmod=+x "Instalar WillyPost.command" "Abrir WillyPost.command" "Desinstalar WillyPost.command"
  git update-index --chmod=+x scripts/mac/*.sh
  ```

  `.gitattributes` se encarga de que `.bat`/`.vbs`/`.ps1` lleguen con CRLF y `.command`/`.sh` con LF.

## Licencia

[MIT con Commons Clause](LICENSE) © 2026 Nuria Olive Soler. Es un regalo gratuito y sin ánimo de lucro: puedes usarlo, copiarlo y modificarlo, pero no venderlo ni cobrar por él.

---

*Hecho con cariño por Nuria Olive Soler para la Willy SEO Academy.*
