# Plan de Refactorización UI e Integraciones Google — AR Constructora

Actúa como un Senior Product Engineer y UI/UX Designer. Vamos a refactorizar y simplificar la aplicación web de "AR Constructora" (React + Vite + Tailwind + Supabase) para eliminar la sobrecarga visual, reducir módulos redundantes y conectar Google Calendar y Google Contacts.

---

### 1. Reducción y reorganización del Sidebar
Reestructura la navegación lateral (actualmente 11 ítems en 4 grupos) a únicamente **5 secciones principales**:
1. **Inicio y Agenda:** Fusiona "Hoy" y "Resumen general" + vista de calendario/recordatorios. Muestra solo obras activas, saldo pendiente de cobro/pago y próximos recordatorios.
2. **Obras y Cómputos:** Integra "Cómputos", "Catálogo de materiales", "Documentos y fotos" y "Compras" dentro del contexto de cada obra o como pestañas internas. El catálogo de materiales debe funcionar como un buscador interno/modal dentro de Cómputos o Compras, no como página aislada.
3. **Pagos y Caja:** Unifica "Finanzas", "Personal y equipos" y "Subcontratos".
4. **Contactos:** Renombra "Clientes y proveedores".
5. **Configuración:** Mueve aquí los botones técnicos del header superior (`Log` y `Cifrado al día`).

### 2. Limpieza Visual y Consistencia UI
- Unifica la tipografía a una fuente `sans-serif` moderna en toda la aplicación (elimina las fuentes `serif` de los encabezados principales).
- En **Contactos** y métricas superiores, reemplaza las tarjetas grandes (como el bloque negro de "Contactos en nube: 0") por una fila compacta de KPIs minimalistas.
- Elimina textos explicativos largos debajo de cada título; prioriza el espacio útil para tablas y acciones rápidas.

### 3. Simplificación de Pagos (Personal, Proveedores y Subcontratos)
- Crea una única vista en **Pagos y Caja** con filtros rápidos en pestañas: `Todos`, `Empleados`, `Proveedores`, `Subcontratos` y `Pendientes`.
- Reemplaza tarjetas redundantes por 3 KPIs compactos: **Total Pagado (Mes)**, **Pendiente a Proveedores** y **Pendiente a Personal**.
- Implementa un modal rápido de **"+ Registrar Pago"** con solo 5 campos:
  1. **Destinatario:** Selector autocompletable conectado a la tabla `contacts` que muestre su rol (`Cliente`, `Proveedor`, `Empleado`, `Subcontratista`).
  2. **Obra asociada:** Selector opcional (o "Gasto general").
  3. **Monto ($):** Importe numérico.
  4. **Medio de pago:** Chips rápidos (`Transferencia`, `Efectivo`, `Cheque / E-cheq`).
  5. **Estado:** Switch entre `Pagado` y `Pendiente` (si es *Pendiente* + fecha de vencimiento, ofrecer agendar recordatorio en Google Calendar).

### 4. Autenticación y Scopes en Supabase (Google OAuth)
Supabase Auth ya tiene configurado el proveedor de Google. Para solicitar los permisos de Calendar y Contactos, usa este flujo de conexión en el frontend:

```javascript
const conectarConGoogle = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      scopes: '[https://www.googleapis.com/auth/calendar.events](https://www.googleapis.com/auth/calendar.events) [https://www.googleapis.com/auth/contacts.readonly](https://www.googleapis.com/auth/contacts.readonly)',
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });
};