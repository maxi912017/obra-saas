# Roadmap

El checklist maestro vive en [README.md](README.md); esta es solo la vista corta del orden de trabajo.

**Hecho**
- Dashboard + calculadora de cómputos métricos (Fase 1 y 2).
- Saludo por franja horaria en el panel.
- Marca servida desde `public/` y proyecto **fuera de Lovable**: Vite propio, sin assets `/__l5e/`, sin telemetría ni reglas de Lovable.
- CRM operativo en localStorage (Fase 3): ficha de obra en `/obras/$id` con movimientos de caja, flujo acumulado, materiales, recordatorios y línea de tiempo; vista `/gerencia` con la foto global; acciones rápidas desde la tarjeta.
- Esquema de datos v2 con migración desde v1 y backup `.arc.json`.

**Siguiente**
1. Despliegue: definir target de build y publicar (Vercel con `npx vercel`). Hoy no hay hosting porque Lovable se fue.
2. Service worker para que la PWA funcione realmente offline.
3. Kanban arrastrable y cronograma por etapas (Fase 3, pendiente).
4. Ficha de cliente con historial de obras — requiere tabla propia, tiene sentido si algún día hay backend.
5. Exportación a CSV y presupuesto con precios de mano de obra opcional.
