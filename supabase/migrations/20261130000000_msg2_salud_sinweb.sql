alter table public.plantillas add column if not exists msg2_salud_sinweb text;

update public.plantillas
set msg2_salud_sinweb = '¡Gracias! 🙌 Soy Daniel, de Astodev, aquí en Medellín.

Vi que {observacion} Si nadie alcanza a responder a tiempo, ese paciente se va a otra clínica.

Para eso hacemos dos cosas:
🌐 Una web conectada a su perfil de Google, donde el paciente ve sus tratamientos y agenda.
🤖 Un asistente de IA en WhatsApp que responde al instante, incluso fuera de horario, y les avisa de cada paciente nuevo.

Una pregunta corta: hoy, cuando alguien nuevo escribe fuera de horario o en plena consulta, ¿cuánto suelen tardar en responderle? ⏱️'
where id = 'default' and msg2_salud_sinweb is null;
