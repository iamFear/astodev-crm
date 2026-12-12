# Astodev CRM

CRM de prospección de Astodev: vistas Hoy, Pipeline, Leads y Métricas, ficha de lead, plantillas de mensajes y tema claro/oscuro. Es una app estática (Vite + JavaScript vanilla) con datos y autenticación en Supabase.

---
## Pending:
- Migrar tecnología de JavaScript a TypeScript.
- Agregar funcionalidades según ideas y resultados.

## MCP local para Codex, Claude y otros agentes

Usa Node 22 o superior y abre el proyecto desde su raíz. El servidor usa stdio y la misma cuenta de Supabase que la web. No requiere Vite en ejecución, puertos abiertos ni cambios en la base de datos.

1. Instala las dependencias con `npm ci` si aún no están instaladas.
2. Ejecuta `npm run mcp:setup`. Crea los archivos locales que falten sin sobrescribir los existentes.
3. Verifica que `.env.local` o `.env` contenga las dos variables de `.env.example`. Usa la URL HTTPS del proyecto y su clave pública `sb_publishable_…`.
4. En `.env.mcp.local` escribe `CRM_EMAIL` y `CRM_PASSWORD` de una cuenta incluida en `allowed_users`. Entrecomilla valores con espacios o #. Mantén estas credenciales fuera de Git, del chat y de variables con prefijo `VITE_`. También puedes inyectarlas desde el entorno del proceso. Nunca uses una clave de administración.
5. Comprueba el acceso con `npm run mcp:check`. Reinicia el cliente después de cambiar la configuración y pídele «Usa crm_estado y muéstrame los seguimientos pendientes de hoy».

### Clientes

- **Codex** carga `.codex/config.toml` en proyectos de confianza. Si el archivo ya existe o la carpeta está protegida, el instalador muestra el bloque TOML para integrar manualmente. Como alternativa, desde la raíz ejecuta `codex mcp add astodev-crm -- node "$PWD/mcp/server.js"` para registrarlo a nivel de usuario.
- **Claude Code** usa el archivo de proyecto `.mcp.json`. Abre Claude desde la raíz, aprueba el servidor y revisa `/mcp`.
- **OpenCode** usa `opencode.jsonc`. Desde la raíz ejecuta `opencode mcp list` para comprobar que aparezca `astodev-crm`.
- **Claude Desktop y clientes stdio** pueden usar el bloque JSON con rutas absolutas que imprime el instalador. Integra la entrada en `mcpServers` conservando las demás. El proceso es `node` con la ruta absoluta de `mcp/server.js` como argumento. Para ejecución manual usa `npm run --silent mcp` para evitar texto adicional en stdout.

Este servidor funciona en el equipo donde está el repositorio. No ofrece una URL para clientes exclusivamente web. El transporte JSON-RPC por líneas admite la negociación de versiones MCP de 2024-11-05 a 2025-11-25.

### Herramientas

| Herramienta | Función |
| --- | --- |
| `crm_estado` | Comprueba la cuenta, el modo de escritura y la fecha de Bogotá. |
| `buscar_leads` | Filtra por nombre parcial, estado, segmento y prioridad. |
| `obtener_lead` | Devuelve la ficha completa y sus notas por ID. |
| `seguimientos_pendientes` | Lista vencidos y pendientes hasta hoy o hasta una fecha YYYY-MM-DD. |
| `resumen_pipeline` | Cuenta prospectos por etapa. |
| `plantillas` | Consulta los textos comerciales. |
| `crear_lead` | Crea un lead por contactar con nombre y segmento. |
| `actualizar_lead` | Edita campos, cambia de etapa o agrega una nota. |
| `registrar_seguimiento` | Registra un contacto y programa el siguiente en cuatro días. |

Las listas admiten `desde` (posición inicial desde cero) y `limite` (25 por defecto, máximo 100). Las últimas tres herramientas solo se habilitan con `CRM_ALLOW_WRITE=true` al iniciar el servidor. El modo de lectura limita las herramientas que ofrece el MCP. La cuenta mantiene sus permisos en Supabase, así que usa únicamente clientes de confianza. El servidor no borra registros ni envía mensajes.

Ejecuta `npm test` para comprobar las reglas del CRM y el intercambio MCP con respuestas simuladas de Supabase.
