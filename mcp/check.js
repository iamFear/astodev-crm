import { config, connection, CrmError } from './connection.js';

try {
  await connection(config)();
  console.log('Acceso al CRM verificado. Escritura MCP:', config.CRM_ALLOW_WRITE === 'true');
} catch (error) {
  console.error(error instanceof CrmError ? error.message : 'No se pudo conectar con Supabase.');
  process.exitCode = 1;
}
