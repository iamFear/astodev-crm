import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const call = (name, args = {}) => ({ method: 'tools/call', params: { name, arguments: args } });
function run(requests, options = {}) {
  const input = [
    { id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } },
    { method: 'notifications/initialized' },
    ...requests.map((r, i) => ({ id: i + 1, ...r }))
  ].map(r => JSON.stringify({ jsonrpc: '2.0', ...r })).join('\n') + '\n';
  const child = spawnSync(process.execPath, ['--import', './test/mock-supabase.js', 'mcp/server.js'], {
    input, timeout: 10000, encoding: 'utf8', env: {
      VITE_SUPABASE_URL: 'https://test.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      CRM_EMAIL: 'agent@example.org', CRM_PASSWORD: 'pass-test', CRM_ALLOW_WRITE: 'false', ...options
    }
  });
  assert.equal(child.status, 0, child.stderr || String(child.error));
  assert.doesNotMatch(child.stdout, /pass-test|sb_publishable_test|dummy/);
  const [init, ...responses] = child.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(responses.length, requests.length);
  return responses;
}
function data(response) {
  assert.ok(!response.result.isError, JSON.stringify(response));
  return JSON.parse(response.result.content[0].text);
}

test('stdio, consultas y bloqueo de escrituras', () => {
  const [list, status, search, due, lead, counts, templates, denied] = run([
    { method: 'tools/list' }, call('crm_estado'), call('buscar_leads', { nombre: 'Spa', limite: 5 }),
    call('seguimientos_pendientes', { hasta: '2026-12-12' }), call('obtener_lead', { id: 'abc' }),
    call('resumen_pipeline'), call('plantillas'), call('crear_lead')
  ]);
  assert.equal(list.result.tools.length, 6);
  assert.equal(data(status).escritura, false);
  assert.equal(data(search).leads[0].nombre, 'ilike.%Spa%');
  assert.equal(data(due).leads[0].proximo_seguimiento, 'lte.2026-12-12');
  assert.equal(data(lead).id, 'abc');
  assert.equal(data(counts).cliente, 1);
  assert.equal(data(templates).msg1, 'hola');
  assert.equal(denied.error.code, -32602);
});

test('altas, cambios de etapa, notas y seguimiento', () => {
  const [created, closed, follow] = run([
    call('crear_lead', { nombre: 'Demo', segmento: 'otro' }),
    call('actualizar_lead', { id: 'abc', estado: 'cliente', nota: 'nueva' }),
    call('registrar_seguimiento', { id: 'abc' })
  ], { CRM_ALLOW_WRITE: 'true' });
  assert.equal(data(created).nombre, 'Demo');
  assert.equal(data(closed).proximo_seguimiento, null);
  assert.deepEqual(data(closed).notas.map(n => n.texto), ['anterior', 'nueva']);
  assert.equal(data(follow).seguimientos, 3);
  assert.equal(Date.parse(data(follow).proximo_seguimiento) - Date.parse(data(follow).ultimo_contacto), 4 * 86400000);
});

test('rechaza campos ajenos, fechas imposibles y límites excesivos', () => {
  for (const r of run([call('actualizar_lead', { id: 'abc', notas: [] }),
    call('seguimientos_pendientes', { hasta: '2026-02-30' }), call('buscar_leads', { limite: 101 })],
    { CRM_ALLOW_WRITE: 'true' })) assert.equal(r.error.code, -32602);
});

test('cuenta sin acceso y conflicto concurrente', () => {
  assert.match(run([call('buscar_leads')], { DENY: '1' })[0].result.content[0].text, /sin acceso/);
  assert.match(run([call('actualizar_lead', { id: 'abc', nota: 'test' })],
    { CRM_ALLOW_WRITE: 'true', CONFLICT: '1' })[0].result.content[0].text, /cambió/);
});
