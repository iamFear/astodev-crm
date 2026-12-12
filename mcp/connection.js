import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';

function envFile(name) {
  try {
    return parseEnv(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return {};
  }
}

export const config = {
  ...envFile('.env'), ...envFile('.env.local'), ...envFile('.env.mcp.local'), ...process.env
};

export class CrmError extends Error {}

export function checked({ data, error }) {
  if (error) throw new CrmError('Falló la operación del CRM. Verifica la conexión, los datos y los permisos.');
  return data;
}

export function connection(env) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key,
    CRM_EMAIL: email, CRM_PASSWORD: password } = env;
  let db;
  return async function connect() {
    if (!url || !key || !email || !password) {
      throw new CrmError('Faltan variables del CRM. Revisa .env y .env.mcp.local según el README.');
    }
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) &&
        !/^http:\/\/(localhost|127\.0\.0\.1):\d+\/?$/.test(url)) {
      throw new CrmError('Usa la URL HTTPS de Supabase o una instancia local.');
    }
    if (!key.startsWith('sb_publishable_')) throw new CrmError('Usa una clave sb_publishable_ de Supabase.');
    db ??= createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    let { session } = checked(await db.auth.getSession());
    if (!session) {
      const login = await db.auth.signInWithPassword({ email, password });
      if (login.error || !login.data.session) throw new CrmError('No se pudo iniciar sesión en el CRM.');
      session = login.data.session;
    }
    const access = checked(await db.from('allowed_users').select('user_id')
      .eq('user_id', session.user.id).maybeSingle());
    if (!access) throw new CrmError('Cuenta sin acceso al CRM (allowed_users).');
    return db;
  };
}
