import { randomUUID } from 'node:crypto';
import { CLOSED, moveToPatch, patchFor } from '../src/ui/actions.js';
import { CrmError, checked } from './connection.js';

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Bogota' });
const text = (maxLength = 200) => ({ type: 'string', minLength: 1, maxLength });
const choice = (...values) => ({ type: 'string', enum: values });
const estado = choice('por_contactar', 'contactado', 'respondio', 'diagnostico', 'llamada', 'propuesta', 'cliente', 'descartado');
const segmento = choice('salud_estetica', 'arquitectura_ingenieria', 'otro');
const prioridad = { type: 'integer', minimum: 1, maximum: 3 };
const page = {
  limite: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
  desde: { type: 'integer', minimum: 0, maximum: 10000000, default: 0 }
};
const id = text();
const fecha = { ...text(10), format: 'date' };
const fields = {
  nombre: text(), segmento, prioridad, categoria: text(), barrio: text(), telefono: text(50),
  web: text(1000), observacion: text(2000), plan: text(), origen: text(),
  valor: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER, description: 'COP' },
  proximo_seguimiento: fecha
};

function tool(name, description, properties, required, run, write = false) {
  const inputSchema = { type: 'object', properties, required, additionalProperties: false };
  const annotations = { readOnlyHint: !write, destructiveHint: write, openWorldHint: false };
  return { name, description, inputSchema, annotations, run };
}

// El mismo esquema publicado en tools/list limita las columnas y valores aceptados.
export function valid({ properties, required }, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return false;
  if (!required.every(k => Object.hasOwn(args, k))) return false;
  return Object.entries(args).every(([k, v]) => {
    if (!Object.hasOwn(properties, k)) return false;
    const spec = properties[k];
    if (spec.enum) return spec.enum.includes(v);
    if (spec.type === 'integer') return Number.isSafeInteger(v) && v >= spec.minimum && v <= spec.maximum;
    if (typeof v !== 'string' || !v.trim() || v.includes('\0') || v.length > spec.maxLength) return false;
    if (spec.format !== 'date') return true;
    return /^[1-9]\d{3}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v;
  });
}

const summary = 'id,nombre,estado,segmento,prioridad,barrio,telefono,proximo_seguimiento,valor';
async function list(db, { nombre, estado, segmento, prioridad, limite = 25, desde = 0 }, until) {
  let query = db.from('leads').select(summary, { count: 'exact' });
  if (nombre) query = query.ilike('nombre', '%' + nombre.replace(/[\\%_]/g, '\\$&') + '%');
  if (estado) query = query.eq('estado', estado);
  if (segmento) query = query.eq('segmento', segmento);
  if (prioridad) query = query.eq('prioridad', prioridad);
  if (until) {
    query = query.lte('proximo_seguimiento', until).neq('estado', 'cliente').neq('estado', 'descartado')
      .order('proximo_seguimiento');
  }
  const result = await query.order('prioridad').order('id').range(desde, desde + limite - 1);
  return { hasta: until, total: result.count, desde, leads: checked(result) };
}

async function lead(db, { id }) {
  const row = checked(await db.from('leads').select('*').eq('id', id).maybeSingle());
  if (!row) throw new CrmError('Lead no encontrado.');
  return row;
}

async function pipeline(db) {
  const counts = {};
  for (const stage of estado.enum) {
    const result = await db.from('leads').select('id', { count: 'exact', head: true }).eq('estado', stage);
    checked(result);
    counts[stage] = result.count;
  }
  return counts;
}

async function create(db, args) {
  const row = { id: 'm-' + randomUUID(), creado: today(), prioridad: 2, origen: 'mcp', ...args };
  return checked(await db.from('leads').insert(row).select(summary).single());
}

async function update(db, { id, estado, nota, ...changes }, follow = false) {
  if (!estado && !nota && !follow && !Object.keys(changes).length) throw new CrmError('Indica algún cambio.');
  const row = await lead(db, { id });
  const date = today();
  if ((follow || changes.proximo_seguimiento) && CLOSED[estado ?? row.estado]) {
    throw new CrmError('No se puede programar un seguimiento para un lead cerrado.');
  }
  const patch = follow ? patchFor('seguimiento', row, date) :
    estado && estado !== row.estado ? moveToPatch(row, estado, date) : {};
  if (patch.proximo_seguimiento === '') patch.proximo_seguimiento = null;
  if (nota) patch.notas = [...row.notas, { fecha: date, texto: nota }];
  const result = checked(await db.from('leads').update({ ...patch, ...changes })
    .eq('id', id).eq('actualizado', row.actualizado).select(summary + ',seguimientos').maybeSingle());
  if (!result) throw new CrmError('El lead cambió. Consulta su ficha antes de volver a intentarlo.');
  return result;
}

export function tools(write) {
  const reads = [
    tool('crm_estado', 'Verifica acceso a Astodev CRM y permisos del MCP.', {}, [],
      () => ({ conectado: true, escritura: write, hoy: today() })),
    tool('buscar_leads', 'Filtra por nombre parcial, etapa, segmento o prioridad. desde comienza en cero.',
      { nombre: text(), estado, segmento, prioridad, ...page }, [], list),
    tool('obtener_lead', 'Consulta la ficha y las notas por ID.', { id }, ['id'], lead),
    tool('seguimientos_pendientes', 'Seguimientos abiertos hasta la fecha indicada, por defecto hoy en Bogotá.',
      { hasta: fecha, ...page }, [], (db, args) => list(db, args, args.hasta ?? today())),
    tool('resumen_pipeline', 'Cuenta leads por estado.', {}, [], pipeline),
    tool('plantillas', 'Lee los mensajes guardados. No los envía.', {}, [],
      async db => checked(await db.from('plantillas').select('*').eq('id', 'default').maybeSingle()))
  ];
  if (!write) return reads;
  return [...reads,
    tool('crear_lead', 'Crea un prospecto por contactar. Busca duplicados primero.', fields, ['nombre', 'segmento'], create, true),
    tool('actualizar_lead', 'Edita campos, mueve de etapa o añade una nota. Al cambiar etapa aplica las fechas del CRM.',
      { id, ...fields, estado, nota: text(4000) }, ['id'], update, true),
    tool('registrar_seguimiento', 'Registra un contacto ya realizado y agenda el próximo en cuatro días. No envía mensajes.',
      { id, nota: text(4000) }, ['id'], (db, args) => update(db, args, true), true)
  ];
}
