import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const script = fileURLToPath(new URL('server.js', import.meta.url));
const node = JSON.stringify(process.execPath);
const args = JSON.stringify([script]);
const toml = '[mcp_servers.astodev-crm]\ncommand = ' + node + '\nargs = ' + args + '\n';
try {
  writeFileSync(new URL('.env.mcp.local', root), readFileSync(new URL('.env.mcp.example', root)),
    { flag: 'wx', mode: 0o600 });
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
}
console.log('Revisa .env.local y completa .env.mcp.local. Claude Code usa .mcp.json.');
try {
  mkdirSync(new URL('.codex/', root), { recursive: true });
  writeFileSync(new URL('.codex/config.toml', root), toml, { flag: 'wx' });
  console.log('Configuración local de Codex creada.');
} catch (e) {
  console.log('No se modificó la configuración de Codex (' + e.code + '). Si falta el servidor, añade este bloque a ~/.codex/config.toml:\n' + toml);
}
console.log('Para clientes de escritorio, combina este bloque con tu configuración:');
console.log(JSON.stringify({ mcpServers: { 'astodev-crm': { command: process.execPath, args: [script] } } }, null, 2));
