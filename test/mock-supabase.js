// Solo se carga en el proceso hijo de prueba. Nunca sale a la red.
const row = { id: 'abc', actualizado: '2026-12-01T12:00:00Z', estado: 'contactado', seguimientos: 2,
  notas: [{ texto: 'anterior' }] };
globalThis.fetch = async (input, init) => {
  const { pathname, searchParams: query } = new URL(input);
  const json = data => Response.json(data, { headers: { 'content-range': '0-0/1' } });
  if (pathname === '/auth/v1/token') return json({
    access_token: 'dummy', refresh_token: 'dummy', expires_in: 3600, token_type: 'bearer', user: { id: 'u' }
  });
  if (pathname === '/rest/v1/allowed_users') return json(process.env.DENY ? [] : [{ user_id: 'u' }]);
  if (pathname === '/rest/v1/plantillas') return json([{ msg1: 'hola' }]);
  if (pathname !== '/rest/v1/leads') throw Error('Ruta inesperada');
  if (init.method === 'HEAD') return json([]);
  if (init.method === 'POST') return json(JSON.parse(init.body));
  if (init.method === 'PATCH') {
    if (query.get('actualizado') !== 'eq.' + row.actualizado || process.env.CONFLICT) return json([]);
    return json([{ ...row, ...JSON.parse(init.body) }]);
  }
  if (query.has('id')) return json([row]);
  return json([Object.fromEntries(query)]);
};
