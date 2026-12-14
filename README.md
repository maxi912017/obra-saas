# AR CONSTRUCTORA — CRM & CÓMPUTO MÉTRICO DE MATERIALES
> **Sistema Web Progresivo (PWA) de Gestión de Obras, Cómputos Métricos, Presupuestos y CRM Operativo estilo Monday.com**  
> Desarrollado para **AR Constructora** | Responsable Técnico: **M.M.O. Alexis Ruiz (Mat. 3019)**  
> Ubicación: Calle 17 N° 1062 e/ 20 y 22, General Pico, La Pampa, Argentina  
> Contacto: +54 9 2302 591600 | aruiz.estudioarl@gmail.com  
> Despliegue objetivo: **Vercel** (`arconstructora.vercel.app`) | Persistencia actual: **Supabase (PostgreSQL + Auth + Storage) con caché local en LocalStorage**.

---

## 📋 ESTADO Y CHECKLIST MASTER DE DESARROLLO (TRACKING DE TAREAS)

Este documento sirve como **guía maestra y memoria técnica** para ser ejecutada y continuada por cualquier IA (Cursor, Claude, ChatGPT, Qoder) o desarrollador. Las tareas marcadas con `[x]` representan lo analizado, especificado y estructurado en la fase inicial; las tareas `[ ]` son la hoja de ruta de implementación.

### Fase 1: Análisis, Coeficientes y Definición Arquitectónica
- [x] Extracción y análisis forense de la planilla `HOJA DE CALCULOS MATERIAL.xls` (37 rubros y tareas).
- [x] Mapeo de rendimientos unitarios de materiales y coeficientes de mano de obra (Oficial y Ayudante).
- [x] Análisis del Manual de Marca: Paleta Rojo Borgoña corporativo (`#A51A28`), Negro Profundo (`#0A0A0A`), Blanco (`#FFFFFF`).
- [x] Especificación de tipografías: Primaria *Cabolafe* (o serif editorial equivalente), Secundaria *Acumin Variable Concept Bold* (Inter / Montserrat / Plus Jakarta Sans).
- [x] Definición de esquemas de bases de datos para Supabase y Firebase (con solución para evitar pausas en plan gratuito).
- [x] Diseño de opciones de cálculo (Analítico, Rápido Paramétrico m², Consolidado de Corralón).

### Fase 2: Interfaz Gráfica del Dashboard y Calculadora Excel (PRIORIDAD INMEDIATA)
- [x] Configuración del layout base responsive: Sidebar colapsable en móvil, Header con logo AR Constructora, selector de tema/contraste.
- [x] Implementación del Dashboard Principal con KPIs: Obras activas, Metros Cuadrados en Ejecución, Presupuesto Global Acumulado, Egresos del Mes. El stock crítico y el cemento a pedir se ven en la ficha de cada obra.
- [x] Tarjetas interactivas de Obra estilo Monday.com con tags de estado (Cotización, Acopio, Estructura, Terminaciones, Llave en mano), barra de progreso (%) y avatar de capataz/cliente.
- [x] Módulo Calculador de Cómputos Métricos (las 37 tareas del Excel agrupadas por rubros: Mampostería, Revoques, Estructuras, Techos, Pisos, etc.).
- [x] Tabla interactiva de insumos en vivo: al modificar las cantidades en m², m³ o ml, calcula en tiempo real kilos, bolsas de 25/50kg, toneladas y horas de trabajo.
- [x] Módulo Consolidado de Pedido a Corralón: resumen agrupado de materiales listos para pedir (bolsas de cemento Holcim, cal Cacique, arena en toneladas, hierro Acindar, ladrillos Chirino).

### Fase 3: CRM Operativo de Obras (Estilo Monday.com)
- [x] Ficha de obra por URL propia (`/obras/$id`) con la obra como centro del CRM: la tarjeta y el panel enlazan ahí.
- [x] Módulo de movimientos de caja por obra (cobros y pagos: tipo, contra, fecha, monto, concepto) con gráfico de flujo acumulado.
- [x] Recordatorios con vencimiento por obra (pago, material, inspección) y agenda "Hoy y esta semana" en el panel.
- [x] Línea de tiempo de notas fechadas por obra, con nota rápida desde la tarjeta sin abrir la ficha.
- [x] Registrar un pago o una toma un clic desde la tarjeta de obra.
- [x] Vista `/gerencia` con obras por estado, materiales consolidados de las obras activas y totales por obra (presupuesto, egresos, saldo, margen).
- [ ] Tablero Kanban de Obras arrastrable (Drag & Drop) con columnas de estados.
- [ ] Vista Tabla expandible con sub-tareas y fechas de vencimiento.
- [ ] Vista Cronograma / Gantt simplificado por etapas constructivas.
- [~] Módulo de Clientes (WhatsApp directo con un clic y datos de contacto viven en la obra; falta ficha de cliente con historial de obras, que requiere tabla propia).
- [x] Sin obras de ejemplo: el store arranca vacío (`SEED.obras = []`). Motivo: una herramienta con plata real no se muestra con maquetas, y los datos inventarios ensuciaban los KPIs del panel.
- [x] Fuera el campo `prioridad` (baja/media/alta/urgente): se cargaba y se mostraba, pero no ordenaba el panel ni filtraba la agenda. Si algún día sirve, vuelve como orden del listado, no como etiqueta.

### Fase 4: Persistencia de Datos, Modo Offline y Despliegue en Vercel
- [x] Persistencia local en LocalStorage (`src/lib/obras-store.ts`, clave `arconstructora:v2`). Decisión tomada: la app es offline-first y sin backend; la nube queda fuera del alcance actual.
- [x] Migración automática desde el esquema v1 (clave `arconstructora:v1` intacta, para poder volver atrás).
- [x] Exportación/importación de una obra completa en `.arc.json` versión 2 (también acepta archivos v1).
- [x] Sincronización en la nube (2026-12-11): proyecto Supabase `ar-constructora` (`onrdkkyardwgwwfjllnl`, plan Free, `sa-east-1`) con **aislamiento estricto por `owner_id = auth.uid()`**, cifrado E2E en navegador (`AES-256-GCM`, `src/lib/crypto-vault.ts`, columna `datos_cifrados` en tablas) y Storage cifrado (`pdfs`, `backups` y `fotos` en `<auth.uid()>/...`).
- [x] Registro automático de errores + reporte manual por WhatsApp (2026-12-11): `src/lib/error-log.ts` y botón **Log** en el header (`src/components/app/ErrorLogButton.tsx`) que envía el detalle técnico a `+54 9 2664 404901`.
- [x] Modo discreto en pantalla (`PrivacyToggle`): oculta importes y cifras sensibles con un clic sin afectar los PDFs ni la impresión.
- [x] Mecanismo Keep-Alive del plan gratuito de Supabase (2026-12-05): tabla `keep_alive`, endpoint `/api/keepalive` en `src/server.ts` y workflow `.github/workflows/keep-alive.yml` cada 3 días.
- [~] Configuración PWA (manifest + íconos listos; sin service worker ni modo offline real) (`manifest.webmanifest`, iconos para instalar en pantalla de inicio de Android/iOS).
- [x] Despliegue en Vercel (2026-11-28): **https://arconstructora.vercel.app**. Lo que costó: `vite build` solo deja `dist/client` + `dist/server/server.js` y Vercel responde 404 a todas las rutas porque no sabe servir ese `dist`. Hace falta el Build Output API: `bunx nitro build --preset vercel` con `nitro.config.ts` (`entry: dist/server/server.js`, `publicAssets: dist/client`) genera `.vercel/output`.
- [x] Headers de caché (2026-11-28) en `nitro.config.ts`: `routeRules` mandan `public, max-age=31536000, immutable` a `/assets/**` (nombre con hash) y `no-cache` al resto, para que el teléfono no se quede con los chunks del deploy anterior. Medido en producción: `arconstructora.vercel.app/` responde `no-cache` y `/assets/index-*.js` responde `immutable`.
- [x] Subir cambios: `bun run deploy` (build de Vite + Nitro + `vercel deploy --prebuilt --prod`), o `npx vercel redeploy <deployment bueno> --target production`. `[~]` el 2026-12-11 se quitó el preset `tanstack-start` en Vercel (`framework: null`, `outputDirectory: null`) para que corra `buildCommand` (`vite build && nitro build --preset vercel`) al pushear; queda por verificar en el próximo push a `main`.
- [~] **Cuidado con el push** (comprobado 2026-11-28 y 2026-12-07): cada `git push` a `main` mientras estaba activo el preset `tanstack-start` dejaba el sitio en 404 y había que restaurar con `bun run deploy`. Tras cambiar `framework` a `null` en Vercel y redesplegar prebuilt el 2026-12-11, abrir `https://arconstructora.vercel.app` después del próximo push para confirmar el build por CI.

### Fase 5: Exportación Profesional y Reportes PDF
- [x] Reporte imprimible (Ctrl+P → Guardar como PDF) con logotipo oficial servido desde `public/logo4.jpeg`, sin dependencias externas.
- [~] Detalle técnico para el cliente (m² de obra, tareas computadas, pedido de materiales, mano de obra y totales; falta el desglose por etapas llave en mano).
- [~] Lista de Compra de Materiales (PDF por impresión del navegador) para el Corralón (sin precios de mano de obra, solo insumos y cantidades comerciales).
- [x] Barra de acciones de la calculadora rediseñada (2026-11-28), con nombres que dicen qué hacen: **Guardar proyecto para continuar más tarde** (localStorage) · **Cargar proyecto guardado** (lee `.arc.json`, también v1) · **Descargar PDF** (baja el archivo `.pdf` directo, sin diálogo de impresión) · **Compartir pedido** (Web Share, si no WhatsApp; desactivado solo cuando no hay nada pedido, con el motivo explicado en pantalla) · **Copia .arc.json** como acción secundaria. `[~]` falta exportar en CSV.
- [x] PDF propio con jsPDF + jspdf-autotable (`src/lib/pdf.ts`): mismo informe que `PrintReport` (logotipo, matrícula, tareas, pedido, líneas sueltas, mano de obra, totales y pie de página), generado como archivo descargable. `PrintReport` queda intacto para `Ctrl+P`. Los espacios finos que mete `Intl` se sanitizan porque jsPDF escribe en WinAnsi.
- [x] Logotipo del PDF (2026-11-28): `public/logo4.jpeg` es una panorámica 1280×373 y además JPEG **progresivo** (marcador SOF2). jsPDF lo incrustaba tal cual como `DCTDecode`, que en PDF pide JPEG *baseline*: en escritorio se veía bien y en Android salía estirado. Ahora el logo pasa por un canvas y se re-codifica baseline, y el tamaño se lee de los marcadores SOF del archivo (sin decodificar) para que el PDF siempre lleve matriz de escala explícita. Medido en el archivo emitido: JPEG `0xC0`, `116.73 0 0 34.02 cm` = 41.18×12.0 mm. `PrintReport` usa `shrink-0 object-contain` para que el flex del encabezado no deforme la imagen al imprimir desde el teléfono.
- [x] "Compartir pedido" ya no se desactiva solo porque el analítico esté vacío: se habilita también con líneas sueltas, y cuando está apagado una línea debajo explica qué falta.
- [x] Líneas sueltas del pedido: ítems que no están en la planilla (flete, servicios, material puntual) por obra, con cantidad, precio y subtotal; se suman al total, salen en el PDF y van en el texto de WhatsApp.

### Fase 6: Referencias de costos (escala UOCRA y precios de materiales)
- [x] Datos de referencia del banco abierto `cerptech/cerp-items-data` (bundle `ar/`): escala CCT 76/75 (UOCRA) por zona salarial y precios de materiales, con su edición (`src/lib/referencias-generado.ts`).
- [x] Actualización automática: `bun run actualizar:referencias` baja el JSON del repo (raw.githubusercontent responde `Access-Control-Allow-Origin: *`) y regenera el archivo. El mapeo humano de cada material con su unidad vive en el script, así el diff de cada actualización se puede revisar.
- [x] Tabla "Referencia UOCRA por día" en la calculadora: valor por jornada y por hora según zona y con/sin cargas sociales (coeficiente derivado de la fuente). Es sugerencia, no obligación: cada empresa paga lo que decide.
- [x] Botón "A valor hora" para el pago por día que fija la empresa: convierte el jornal diario en valor hora con la jornada de 8 h.
- [x] Columna "Referencia" en el pedido de corralón y botón "Sugerir precios de referencia": completa solo los precios que están vacíos; el precio propio nunca se pisa.
- [ ] Refresh desde la app en tiempo de ejecución (hoy la actualización es por script/CI; haría falta un botón que baje el JSON y avise si cambió la edición).
- [x] Login con Supabase (2026-12-11): acceso exclusivo con **Google** (`src/components/app/AuthGate.tsx`, sin Apple ni registro por mail) limitado por lista blanca a `aruiz.estudioarl@gmail.com` (`admin`, propietario) y `maxi.91.2017@gmail.com` (`editor`, cuenta de prueba independiente), con bóveda privada AES-256-GCM y datos completamente separados entre ambos.

### Fase 7: Forma de ERP (módulos sincronizados sobre el mismo store)
Decisión del 2026-11-28: **la app es el ERP, sin servidor**. Las plantillas de `Dashboard ARConstructora-PLANTILLASproject.zip` son canvas de Qoder, no código: se usaron como maqueta de pantalla y como fuente del modelo de datos (su paleta ya coincide con los tokens de `src/styles.css`; las tipografías y el logo del canvas se descartaron por no ser la identidad de la app). Un ERP de código libre (ERPNext / Odoo Community / OpenConstructionERP) queda para más adelante, por exportación e importación, no por proxy.

- [x] `Movimiento` con `categoria`, `pagado` y `vencimiento` (enum copiado del SQL del cliente). Es la espina que sincroniza todo: no hay tablas paralelas por módulo.
- [x] Selectores compartidos en `src/lib/finanzas.ts`: `cajaObra`, `resumenCartera`, `gastosPorCategoria`, `pendientes`, `obrasEnRiesgo`. Tests en `src/test/finanzas.test.ts`.
- [x] Sidebar en 4 grupos como las plantillas: Operación (Hoy, Resumen general) · Cálculo (Cómputos, Catálogo de materiales) · ERP (Compras e inventario, Finanzas, Personal y equipos, Subcontratos) · Administración (Clientes y proveedores, Configuración).
- [x] `/catalogo` — los 39 materiales de la planilla con unidad comercial, precio propio y referencia CERP lado a lado.
- [x] `/compras` — pedido sugerido por obra desde el cómputo consolidado. `[~]` las columnas Comprado y En depósito están vacías hasta el lote de órdenes de compra y stock del pañol (así lo dice en pantalla, no lo simula).
- [x] `/finanzas` — cobrado/pagado realizado, neto pendiente, cuentas por cobrar y por pagar, y composición del gasto por categoría.
- [x] `/personal` — horas de oficial y ayudante por obra desde el cómputo, contra lo efectivamente pagado en categoría mano de obra. `[~]` legajo y asistencia no están: requieren tabla propia.
- [x] `/subcontratos` — agrupado por contratista y obra desde los egresos `subcontrato`. `[~]` falta el certificado de avance con % sobre contrato y su retención.
- [x] `/clientes` — cartera por nombre de cliente, cobrado y por cobrar. `[~]` sigue siendo un derivado de la obra: la ficha de cliente con historial necesita tabla propia.
- [x] `/configuracion` — respaldo completo en un archivo (`snapshot()` / `restoreSnapshot()`, baja y sube) y modo de ejemplo aislado.
- [x] Obras de ejemplo **solo** desde un botón (`src/lib/demo.ts`, ids `demo-1|2|3`): el SEED sigue vacío y "Quitar ejemplo" las borra de un clic. Motivo: las pantallas se tienen que poder ver pobladas sin ensuciar la caja real.
- [x] `/gerencia` y `/clientes` ahora sacan sus totales de `cajaObra`: lo realizado y lo pendiente se muestran separados y los números de ficha, gerencia y finanzas coinciden.
- [ ] Lote 2 (aún sin modelar): `OrdenCompra`, `ItemDeposito` (stock del pañol), `Tarea` con su CRUD, herramientas y certificado de avance. No se agregaron tipos vacíos para no dejar código muerto.
- [ ] Verificado en `bun test` (55), `bunx tsc --noEmit` y `bun run build`; pasada por las 7 rutas en `http://127.0.0.1:5173/` con 0 obras y con el ejemplo cargado.

---

## 📐 OPCIONES DE CÁLCULO ESPECÍFICAS (BASADAS EN LA PLANILLA)

Basado en la ingeniería de costos de la planilla de Alexis Ruiz, el sistema ofrece 4 modalidades operativas:

### 1. Cómputo Analítico Detallado (Modo M.M.O.)
Permite ingresar las dimensiones exactas de cada tarea (37 ítems analizados). Calcula automáticamente:
- **Materiales en bruto**: Kilos de cal, cemento, arena gruesa, arena fina, hidrófugo, piedra partida, puzolana.
- **Unidades comerciales**: 
  - Cal Hidráulica en bolsas de 25 kg (`kg / 25`).
  - Cemento en bolsas de 50 kg o 25 kg (`kg / 50` o `kg / 25`).
  - Áridos (Arena fina, gruesa, piedra) en toneladas (`kg / 1000`).
  - Hierro en metros lineales y barras comerciales de 12 metros.
  - Ladrillos por unidad con porcentaje de desperdicio.
- **Mano de Obra**: Horas Oficial + Horas Ayudante por cada m² o unidad construida.

### 2. Cómputo Rápido Paramétrico por Superficie (Llave en Mano)
Para presupuestos preliminares inmediatos a clientes:
- Ingreso de **Superficie Cubierta (m²)** y **Tipo Constructivo**.
- El sistema proyecta las proporciones reales observadas en el proyecto modelo de la planilla (para 83.48 m² de obra):
  - Platea H21: 11 m³ de hormigón + malla sima.
  - Mampostería exterior (Portante 18x19x33): ~65 m².
  - Mampostería interior (Hueco 18 y 12): ~103 m².
  - Revoques totales (grueso, fino, azotado): ~713 m².
  - Encadenados (inferior y superior 0.20x0.20): ~131 ml.
  - Cubierta (Losa viguetas o chapa sinusoidal): ~84 m².

### 3. Modo Pedido de Corralón (Resumen Consolidado)
Totaliza los insumos de todas las etapas eliminando duplicados y aplicando redondeo comercial:
- Ejemplo: Cemento total de cimientos + mampostería + revoques + carpetas = $N$ bolsas de 50kg.
- Marcas sugeridas en planilla: Holcim / Loma Negra (cemento), Cacique / Hidrat (cal), Chirino (ladrillos), Acindar (hierros y mallas), Tensolite (viguetas), Weber / Klaukol (pegamentos y pastinas).

### 4. Módulo de Rendimiento y Costo de Mano de Obra
- Sumatoria de Horas Oficial y Horas Ayudante por etapa y rubro.
- Multiplicador por valor hora actualizable según paritaria UOCRA.

---

## 🗄️ ESQUEMA DE DATOS ACTIVO (LocalStorage, versión 2)

Vive en `src/lib/obras-store.ts`. Cada `Obra` lleva dentro sus colecciones, así el backup `.arc.json` guarda la obra entera y borrarla es atómico:

```ts
Movimiento   { id, tipo: "ingreso" | "egreso", fecha: "YYYY-MM-DD", contra, concepto, monto,
               categoria, pagado: boolean, vencimiento: "YYYY-MM-DD" | "" }  // monto > 0, en ARS
categoria = "materiales" | "mano_obra" | "subcontrato" | "equipos" | "honorarios" | "impuestos" | "otros"
Recordatorio { id, fecha: "YYYY-MM-DD", titulo, tipo: "pago" | "material" | "inspeccion" | "otro", hecho, creadoEn }
NotaObra     { id, fecha: ISO completo, texto }
LineaSuelta  { id, nombre, unidad, cantidad, precioUnitario }  // pedido que no sale de la planilla
Obra         { ..., lineasSueltas: LineaSuelta[], movimientos: Movimiento[], recordatorios: Recordatorio[], notasObra: NotaObra[] }
```

- El enum de `categoria` es **el mismo** de `movimientos.categoria` en el SQL de Supabase (`arc/supabase/00_all_in_one_v2.sql`). Está copiado a mano a propósito: si algún día la app habla con un ERP o con una base, el mapeo es directo y no hay traducción de etiquetas.
- `pagado: false` convierte el movimiento en cuenta por cobrar / por pagar. `vencimiento` solo tiene efecto cuando está pendiente; el alta lo deja vacío si se marca como realizado.
- Un movimiento v1 sin estos campos migra a `categoria: "otros"`, `pagado: true`, `vencimiento: ""`: la plata ya registrada no cambia de lugar.

- Clave de almacenamiento: `arconstructora:v2`. La v1 (`arconstructora:v1`) se lee al migrar y **no** se borra.
- El campo `notas` (texto libre) de v1 pasa a la primera entrada de `notasObra` con la fecha de `updatedAt`. Cualquier colección que falte en un objeto guardado se crea vacía, así una obra vieja nunca rompe la app.
- Finanzas derivadas, no almacenadas: `src/lib/finanzas.ts` calcula saldo, flujo por mes, egresos del mes, vencimientos, `cajaObra` / `resumenCartera` (realizado vs pendiente), `gastosPorCategoria`, `pendientes` (cuentas por cobrar y por pagar) y `obrasEnRiesgo` (gastado % contra avance %). Ninguna pantalla guarda un total propio: las siete rutas nuevas leen de acá.
- Referencias de costos (no almacenadas): `src/lib/referencias-generado.ts` + `src/lib/referencias.ts`. Los precios sugeridos se escriben en `settings.precios` solo si el campo está vacío.



## 🗄️ BASE DE DATOS: SUPABASE (SQL COMPLETO — DOCUMENTACIÓN DE DISEÑO, NO ACTIVA)

Si algún día se decide sincronizar entre dispositivos, este script inicializa la base en el **SQL Editor** de Supabase con un solo clic:
```sql
-- TABLA DE CLIENTES
CREATE TABLE IF NOT EXISTS clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  telefono TEXT,
  email TEXT,
  direccion TEXT,
  ciudad TEXT DEFAULT 'General Pico',
  provincia TEXT DEFAULT 'La Pampa',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABLA DE OBRAS (CRM MONDAY.COM STYLE)
CREATE TABLE IF NOT EXISTS obras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID REFERENCES clientes(id) ON DELETE SET NULL,
  nombre TEXT NOT NULL,
  ubicacion TEXT,
  superficie_m2 NUMERIC DEFAULT 0,
  estado TEXT DEFAULT 'cotizacion' CHECK (estado IN ('cotizacion', 'aprobado', 'acopio', 'estructura', 'revoques_techos', 'terminaciones', 'entregado')),
  progreso_porcentaje INT DEFAULT 0 CHECK (progreso_porcentaje BETWEEN 0 AND 100),
  presupuesto_total NUMERIC DEFAULT 0,
  costo_materiales NUMERIC DEFAULT 0,
  costo_mano_obra NUMERIC DEFAULT 0,
  fecha_inicio DATE,
  fecha_fin_estimada DATE,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABLA DE COMPUTOS MÉTRICOS (ITEMS DE LA PLANILLA)
CREATE TABLE IF NOT EXISTS computo_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  rubro TEXT NOT NULL, -- mamposteria, revoque, estructuras, etc.
  tarea_nombre TEXT NOT NULL,
  unidad TEXT NOT NULL, -- m2, m3, ml, u
  cantidad NUMERIC NOT NULL DEFAULT 0,
  valor_unitario NUMERIC DEFAULT 0,
  total_precio NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABLA DE DESGLOSE DE MATERIALES CALCULADOS
CREATE TABLE IF NOT EXISTS computo_materiales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  material_nombre TEXT NOT NULL,
  unidad_base TEXT NOT NULL, -- kg, m2, ml, u, hs
  cantidad_total NUMERIC NOT NULL DEFAULT 0,
  unidad_comercial TEXT, -- bolsa_25kg, bolsa_50kg, tonelada, barra_12m
  cantidad_comercial NUMERIC DEFAULT 0,
  marca_sugerida TEXT,
  etapa TEXT,
  comprado BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TABLA DE TAREAS / HITOS TIPO MONDAY.COM
CREATE TABLE IF NOT EXISTS tareas_obra (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  obra_id UUID NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  etapa TEXT NOT NULL,
  responsable TEXT,
  fecha_limite DATE,
  completada BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- TRIGGERS PARA UPDATED_AT
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = NOW();
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_obras_updated_at BEFORE UPDATE ON obras FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_clientes_updated_at BEFORE UPDATE ON clientes FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- POLÍTICAS DE SEGURIDAD (RLS)
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE obras ENABLE ROW LEVEL SECURITY;
ALTER TABLE computo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE computo_materiales ENABLE ROW LEVEL SECURITY;
ALTER TABLE tareas_obra ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acceso total publico/autenticado clientes" ON clientes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso total publico/autenticado obras" ON obras FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso total publico/autenticado computo_items" ON computo_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso total publico/autenticado computo_materiales" ON computo_materiales FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acceso total publico/autenticado tareas_obra" ON tareas_obra FOR ALL USING (true) WITH CHECK (true);
```

### ⚡ Estrategia Anti-Pausa para Supabase (Plan Gratuito)
El plan gratuito de Supabase se pausa si no recibe actividad en 7 días consecutivos. Para mantenerlo activo 24/7 sin pagar:
1. **Vercel Cron Job Automático**: Añadir en `vercel.json` una tarea cron que ejecute cada 3 días un ping a una ruta API simple (`/api/keepalive`) que realice un `SELECT 1` en Supabase.
2. **Monitor Externo Gratuito**: Configurar un servicio gratuito como UptimeRobot o cron-job.org que consulte la URL de health de la aplicación cada 48 horas.
3. **Persistencia Híbrida LocalStorage (Garantía Cero Caídas)**: Si Supabase se pausara o no hubiera señal celular en la obra, la app guarda todo en el navegador del usuario y permite sincronizar con un solo clic al recuperar conexión.

---

## 🔥 ALTERNATIVA: ESTRUCTURA FIREBASE FIRESTORE

Si prefieres usar **Firebase**, su plan gratuito **Spark jamás se suspende por inactividad**:

### Estructura de Colecciones NoSQL:
```json
{
  "obras": {
    "{obraId}": {
      "nombre": "Vivienda Unifamiliar Calle 24",
      "cliente": { "nombre": "Juan Pérez", "telefono": "+54 9 2302 123456" },
      "superficie_m2": 85.5,
      "estado": "estructura", 
      "progreso": 45,
      "presupuesto_total": 45000000,
      "fecha_inicio": "2026-11-01",
      "computo_items": [
        { "rubro": "mamposteria", "tarea": "Ladrillo hueco 18x19x33 port.", "unidad": "m2", "cantidad": 65.28 }
      ],
      "materiales_consolidados": [
        { "material": "Cemento", "cantidad_bolsas_50kg": 180, "marca": "Holcim" }
      ],
      "createdAt": "2026-11-28T00:00:00Z"
    }
  }
}
```

---

## 📊 MATRIZ EXACTA DE COEFICIENTES (HOJA DE CÁLCULO AR CONSTRUCTORA)

A continuación se listan las tareas de la planilla con sus consumos unitarios extraídos fielmente del Excel:

| Rubro | Tarea Constructiva | Unidad | Materiales / Insumos y Rendimiento por Unidad | Mano de Obra (Horas) |
| :--- | :--- | :---: | :--- | :--- |
| **Mampostería** | Ladrillo Cerámico 18x19x33 Portante | m² | Cal hidr.: 6 kg, Cemento: 5.6 kg, Arena gr.: 25 kg, Arena fina: 30 kg, Ladrillo: 15 u | Oficial: 0.8 h, Ayudante: 0.7 h |
| **Mampostería** | Ladrillo Cerámico 18x18x33 No Portante | m² | Cal hidr.: 8 kg, Cemento: 3.5 kg, Arena gr.: 25 kg, Arena fina: 30 kg, Ladrillo: 17 u | Oficial: 0.8 h, Ayudante: 0.7 h |
| **Mampostería** | Ladrillo Cerámico 12x18x33 No Portante | m² | Cal hidr.: 5.3 kg, Cemento: 2.4 kg, Arena gr.: 16.6 kg, Arena fina: 20 kg, Ladrillo: 16 u | Oficial: 0.7 h, Ayudante: 0.6 h |
| **Mampostería** | Ladrillo Común 0.15 m | m² | Cal hidr.: 7.05 kg, Cemento: 4.2 kg, Arena gr.: 67 kg, Arena fina: 57 kg, Ladrillo: 60 u | Oficial: 1.1 h, Ayudante: 0.5 h |
| **Mampostería** | Ladrillo Común 0.20 m | m² | Cal hidr.: 8 kg, Cemento: 3.5 kg, Arena gr.: 25 kg, Arena fina: 30 kg, Ladrillos: 60 u | Oficial: 0.8 h, Ayudante: 0.8 h |
| **Revoques** | Azotado Hidrófugo Exterior | m² | Cemento: 5.2 kg, Arena gr.: 10.5 kg, Arena fina: 5 kg, Hidrófugo: 0.2 kg | Oficial: 0.15 h, Ayudante: 0.1 h |
| **Revoques** | Revoque Grueso Interior | m² | Cal aérea: 2.8 kg, Cemento: 3.8 kg, Arena gr.: 4.8 kg, Arena fina: 5.8 kg | Oficial: 6.8 kg/h, Ayudante: 7.8 kg/h |
| **Revoques** | Revoque Fino Interior | m² | Cal aérea: 0.74 kg, Cemento: 0.3 kg, Arena fina: 10 kg | Oficial: 0.45 h, Ayudante: 0.45 h |
| **Carpetas** | Carpeta Hidrófuga | m² | Cemento: 8 kg, Arena gr.: 24 kg, Arena fina: 11 kg, Hidrófugo: 0.2 kg | Oficial: 0.55 h, Ayudante: 0.55 h |
| **Estructuras**| Viga de Encadenado 0.20x0.20 | ml | Cemento: 9 kg, Arena gr.: 37 kg, Piedra: 37 kg, Hierro ø8: 4 ml, Hierro ø6: 4.28 ml, Tablas: 0.27 m², Alambre: 0.02 kg, Clavos: 0.01 kg | Oficial: 0.41 h, Ayudante: 0.54 h |
| **Estructuras**| Bases de Hormigón Armado | m³ | Cemento: 300 kg, Arena gr.: 1040 kg, Piedra: 1040 kg, Alambre recocido: 0.25 kg | Oficial: 6.15 h, Ayudante: 11.3 h |
| **Estructuras**| Columnas de Hormigón Armado | m³ | Cemento: 300 kg, Arena gr.: 1040 kg, Piedra: 1040 kg, Tablas: 17 m², Tirantes: 24 ml, Clavos: 1.5 kg, Alambre: 0.84 kg | Oficial: 32.5 h, Ayudante: 18.5 h |
| **Techos** | Techo Losa Cerámica + Capa Compresión | m² | Viguetas: 2.2 u, Plastes 12x25x50: 8 u, Cemento: 27 kg, Arena gr.: 53 kg, Piedra: 76 kg, Malla Sima: 1 m², Puzolana: 110 kg | Oficial: 1.5 h, Ayudante: 1.8 h |
| **Techos** | Techo de Chapa Sinusoidal | m² | Chapa sinusoidal: 1.1 m², Tornillos autoperforantes: 9 u | Oficial: 1.35 h, Ayudante: 2.2 h |
| **Pisos** | Piso Cerámico Interior | m² | Cerámicos: 1.1 m², Pegamento Klaukol: 4 kg, Pastina: 0.2 kg | Oficial: 0.7 h, Ayudante: 0.7 h |
| **Aislaciones**| Capa Aisladora Cajón (0.20x0.20) | m² | Cemento: 11 kg, Arena fina: 50 kg, Hidrófugo: 0.25 kg | Oficial: 0.6 h, Ayudante: 0.3 h |
| **Platea** | Platea H21 (10cm - encad. 15cm) | m³ | Hormigón H21: 1 m³, Malla Sima 15x15 6mm: 7.2 m², Nylon | Oficial y Ayudante s/plano |

---

## 🚀 PROMPT MAESTRO DE LA APP (COPIAR Y PEGAR)

```text
Actúa como Arquitecto de Software y Desarrollador Frontend Senior. Construye la aplicación web profesional para la empresa constructora 'AR Constructora' (General Pico, La Pampa, Argentina), liderada por el M.M.O. Alexis Ruiz (Mat. 3019).

Requisitos estéticos y de marca:
- Aplica la paleta oficial: Rojo Borgoña corporativo (#A51A28), Negro Grafito (#0A0A0A) y Blanco (#FFFFFF).
- Incorpora el logo oficial 'AR | CONSTRUCTORA' en cabecera y reportes.
- Interfaz moderna, elegante, minimalista y ultra funcional, combinando un CRM de Obras estilo Monday.com con una Calculadora y Cómputo Métrico de Materiales exacta.
- Completamente responsive (mobile-first, tablet, desktop) y con soporte PWA (instalable en móviles).

Módulos a construir en la Fase 1:
1. DASHBOARD GENERAL:
   - Tarjetas métricas (KPIs): Obras en curso, Superficie total construida (m2), Presupuesto acumulado, Insumos a comprar.
   - Vista de proyectos estilo tarjetas Kanban interactivas (estados: Cotización, Acopio, Estructura, Terminaciones, Llave en mano) con barras de progreso y datos de cliente.

2. CALCULADORA & CÓMPUTO MÉTRICO DE MATERIALES (Basada en la planilla Excel oficial):
   - Selector por rubros: Mampostería (Portante 18, Hueco 12, Común), Revoques (Azotado, Grueso, Fino), Estructuras (Encadenados, Bases, Columnas), Techos (Losa cerámica, Chapa sinusoidal), Pisos y Revestimientos, Platea H21.
   - Inputs dinámicos donde el usuario ingresa las dimensiones (m2, m3 o ml).
   - Cálculo automático en vivo de los insumos necesarios: Kilos y bolsas de Cemento (50kg), Cal (25kg), Toneladas de Arena fina, gruesa y Piedra, Unidades de Ladrillos, Metros y barras de Hierro Acindar, y Horas de Oficial y Ayudante.
   - Pestaña 'Pedido al Corralón' que consolida todas las cantidades de las distintas tareas en una lista de compras limpia y redondeada comercialmente.

3. PERSISTENCIA Y EXPORTACIÓN:
   - Botón para 'Guardar Proyecto' (en LocalStorage inmediatamente y con soporte para Supabase/Firebase).
   - Botón para 'Descargar Presupuesto en PDF' con membrete oficial de AR Constructora, datos del M.M.O. Alexis Ruiz, desglose técnico y total.
   - Botón para compartir por WhatsApp (+54 9 2302 591600).
```
