# Firma de los binarios de Windows con SignPath (guía interna)

Fecha: 2026-12-04. Complementa a [CODE_SIGNING_POLICY.md](../CODE_SIGNING_POLICY.md) (la política
pública, en inglés) con lo que hay que hacer en SignPath y en GitHub. Solo Windows: SignPath firma
Authenticode. macOS necesita Apple Developer (99 USD/año) y notarización; Linux no exige firma.

## 0. Condición previa: la licencia (resuelta el 2026-12-04)

SignPath Foundation exige "licencia open source aprobada por la OSI **sin doble licencia
comercial** para todos los componentes". RunPost ofrecía AGPL-3.0 más licencia comercial; Paul
decidió **retirar la comercial** (ver D-LIC-2 en [DEVIATIONS.md](DEVIATIONS.md)), así que el proyecto
es AGPL-3.0-only y califica. La alternativa descartada era un certificado OV "Open Source" de Certum
(≈ 70–100 € al año) a nombre de Paul con `signtool` en el workflow. El editor que verá Windows es
"SignPath Foundation".

## 1. Lo que ya está en el repositorio

| Archivo | Para qué |
|---|---|
| `CODE_SIGNING_POLICY.md` | Política pública obligatoria: qué se firma, roles, proceso, privacidad |
| `README.md` / `README.es.md` | Sección "Code signing policy" y aviso en Instalar (la página de descarga debe mencionar a SignPath Foundation) |
| `site/index.html` / `site/es.html` | Atribución en el pie de la web |
| `.github/workflows/release.yml` | Job `sign-windows`: manda el artefacto `windows-x64` a SignPath y publica los `.exe` firmados |

El job `sign-windows` **no corre** hasta que exista la variable de repositorio
`SIGNPATH_ORGANIZATION_ID`. Así los releases siguen saliendo (sin firma) mientras la solicitud está en
revisión.

## 2. Solicitud (la envías tú, con tu cuenta)

1. Activa la verificación en dos pasos (MFA) en GitHub: Settings → Password and authentication.
   SignPath la exige a todos los miembros del equipo.
2. Haz push de estos cambios a `main` para que la política y la atribución sean públicas (la web se
   redepliega sola con `pages.yml`).
3. Entra en <https://signpath.org/apply> y rellena el formulario (campos reales a 2026-12-04):

| Campo | Qué poner |
|---|---|
| Project Name | `RunPost` |
| Repository URL | `https://github.com/paul0610/runpost` |
| Homepage URL | `https://paul0610.github.io/runpost/` |
| Download URL | `https://github.com/paul0610/runpost/releases/latest` (el README que se ve al lado menciona a SignPath Foundation; si prefieres, la web, que lo tiene en el pie) |
| Privacy Policy URL | `https://github.com/paul0610/runpost/blob/main/CODE_SIGNING_POLICY.md#privacy-policy` |
| Wikipedia URL | vacío |
| Tagline | `A local Postman-style HTTP client with a built-in, token-frugal MCP server for AI agents.` |
| Category | Developer Tools (o la más cercana que ofrezca la lista) |
| Description | `RunPost is a desktop HTTP client (Rust, Tauri) for people who work with Postman-style collections and AI coding agents. It stores collections as plain JSON files, needs no account and sends no telemetry. Its built-in MCP server lets agents such as Claude Code or Codex run the same saved requests with compact answers and masked secrets, while the user watches every call and approves the risky ones from the app.` |
| Reputation | Enlaces a: el repositorio (estrellas, releases), la web, el plugin de Claude Code (`claude plugin install runpost --marketplace paul0610/runpost`), `docs/COMPARISON.md`, y cualquier artículo o hilo que exista. Sé honesto: proyecto joven, un mantenedor. |
| Maintainer Type | Individual |
| Build System | GitHub Actions |
| First Name / Last Name | Paul / Rojas (será tu usuario en SignPath) |
| Email | el tuyo (ahí llegan las notificaciones de aprobación) |
| Company Name | vacío |
| Primary Discovery Channel | lo que corresponda (p. ej. "Search engine" o "Documentation") |
| Casillas | Marca "I have read and agree to the SignPath Foundation Code of Conduct…" y "I agree to allow SignPath to store and process my personal data". La de comunicaciones comerciales es opcional. |

4. Espera el correo. La revisión es manual; cuentan semanas, no días. Pueden pedir cambios (por
   ejemplo, más reputación o ajustes a la política).

## 3. Después de la aprobación: configurar SignPath

En la organización que te crean (`https://app.signpath.io`):

1. **Usuarios y roles**: tú como Author, Reviewer y Approver (igual que en la política). MFA activa.
2. **Trusted Build System**: añade el predefinido "GitHub.com" a la organización y enlázalo al
   proyecto. Instala la SignPath GitHub App en el repositorio (sirve para la verificación de origen y
   el registro de auditoría).
3. **Proyecto** `runpost` (slug). Repositorio: `https://github.com/paul0610/runpost`.
4. **Artifact configuration** con slug `windows-release`. El artefacto de GitHub es un ZIP con los
   tres `.exe` en la raíz:

```xml
<?xml version="1.0" encoding="utf-8"?>
<artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1">
  <zip-file>
    <pe-file-set>
      <include path="RunPost_*_x64-setup.exe" />
      <include path="RunPost_*_x64-portable.exe" />
      <include path="runpost_mcp_*_windows-x64.exe" />
      <for-each>
        <authenticode-sign />
      </for-each>
    </pe-file-set>
  </zip-file>
</artifact-configuration>
```

   La Foundation suele exigir "metadata restrictions" (`product-name`, `product-version`) en el
   `pe-file-set`. `runpost_app.exe` ya lleva ProductName `RunPost` y la versión (los pone Tauri);
   **`runpost_mcp.exe` no tiene recurso de versión** todavía. Antes de añadir esas restricciones hay
   que incrustarlo en el CLI (crate `winresource` en un `build.rs` de `runpost-cli`, con
   `ProductName=RunPost`, `ProductVersion` y `FileDescription`). Hasta entonces, deja la configuración
   sin restricciones o aplícalas solo a los dos primeros `include` (atributos por `include`).

   El instalador NSIS se firma como un `.exe` entero; el desinstalador que lleva dentro queda sin
   firma (limitación de firmar después de compilar; es lo habitual en proyectos con SignPath).

5. **Signing policy** con slug `release-signing`: certificado de release de la Foundation, origen
   solo el Trusted Build System de GitHub, con **aprobación manual** (tú como aprobador). Si te
   ofrecen una policy `test-signing`, úsala primero con un tag de prueba.
6. **Policies de GitHub** del proyecto: `require_github_hosted: true` (ya se cumple: todos los jobs
   corren en runners de GitHub), rama `main`, tags `v*`.
7. **API token**: en tu usuario, "Add API token" (o un usuario CI dedicado). Cópialo una sola vez.

## 4. Después de la aprobación: configurar GitHub

Settings → Secrets and variables → Actions:

| Tipo | Nombre | Valor |
|---|---|---|
| Secret | `SIGNPATH_API_TOKEN` | el token del paso 3.7 |
| Variable | `SIGNPATH_ORGANIZATION_ID` | el GUID de la organización (URL de app.signpath.io) |
| Variable (opcional) | `SIGNPATH_PROJECT_SLUG` | si no es `runpost` |
| Variable (opcional) | `SIGNPATH_SIGNING_POLICY_SLUG` | si no es `release-signing` |
| Variable (opcional) | `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG` | si no es `windows-release` |

Con la variable `SIGNPATH_ORGANIZATION_ID` puesta, el siguiente tag `v*` dispara `sign-windows`. El
job se queda esperando (hasta 1 h) a que apruebes la petición en SignPath; te llega un correo. Al
aprobar, descarga los `.exe` firmados y `publish` los sube al release en lugar de los sin firmar, con
`SHA256SUMS.txt` calculado sobre los firmados.

## 5. Comprobar

En Windows, sobre el `.exe` descargado: botón derecho → Propiedades → Firmas digitales debe mostrar
**SignPath Foundation** y una marca de tiempo. SmartScreen puede seguir avisando las primeras
semanas hasta que el certificado y el archivo ganen reputación; con firma válida ese periodo es
corto y el aviso ya no dice "editor desconocido".

## 6. Pendientes relacionados

- Recurso de versión en `runpost_mcp.exe` (ver 3.4) antes de activar metadata restrictions.
- macOS: Apple Developer Program + `tauri build` con `APPLE_CERTIFICATE`, `APPLE_SIGNING_IDENTITY`,
  `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` para firmar y notarizar; quitar entonces el
  `xattr -dr com.apple.quarantine` del README.
