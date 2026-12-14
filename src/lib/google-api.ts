import { getGoogleProviderToken } from "./cloud-sync";
import { logAppError } from "./error-log";
import type { TipoContacto } from "./obras-store";

export interface GoogleCalendarEventInput {
  titulo: string;
  fecha: string; // YYYY-MM-DD
  hora?: string; // HH:mm opcional
  descripcion?: string;
}

function addOneHourIso(fecha: string, hora: string): string {
  const d = new Date(`${fecha}T${hora}:00`);
  if (Number.isNaN(d.getTime())) return `${fecha}T${hora}:00`;
  d.setHours(d.getHours() + 1);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.toISOString().slice(0, 10)}T${hh}:${mm}:00`;
}

function addOneDay(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Crea el evento directamente en Google Calendar vía API (sin abrir ventanas externas).
 * Si falta el token o expiró, devuelve { via: "missing_token" }.
 */
export async function crearEventoGoogleCalendar(
  ev: GoogleCalendarEventInput,
): Promise<{ via: "api" | "missing_token" | "error"; htmlLink?: string }> {
  const token = getGoogleProviderToken();
  if (!token) {
    return { via: "missing_token" };
  }

  const endDate = addOneDay(ev.fecha);
  const hasHora = Boolean(ev.hora && /^\d{2}:\d{2}$/.test(ev.hora));
  const tz = "America/Argentina/Buenos_Aires";

  try {
    const start = hasHora
      ? { dateTime: `${ev.fecha}T${ev.hora}:00`, timeZone: tz }
      : { date: ev.fecha };
    const end = hasHora
      ? { dateTime: addOneHourIso(ev.fecha, ev.hora!), timeZone: tz }
      : { date: endDate };

    const res = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: ev.titulo,
          description: ev.descripcion ?? "Recordatorio generado desde AR Constructora",
          start,
          end,
          reminders: {
            useDefault: false,
            overrides: [
              { method: "popup", minutes: 30 },
              { method: "popup", minutes: 0 },
            ],
          },
        }),
      },
    );

    if (res.ok) {
      const data = (await res.json()) as { htmlLink?: string };
      return { via: "api", ...(data.htmlLink ? { htmlLink: data.htmlLink } : {}) };
    }

    if (res.status === 401 || res.status === 403) {
      return { via: "missing_token" };
    }

    const txt = await res.text();
    logAppError("google-calendar", `HTTP ${res.status}: ${txt.slice(0, 200)}`);
    return { via: "error" };
  } catch (err) {
    logAppError("google-calendar", err);
    return { via: "error" };
  }
}

export interface GoogleContactItem {
  nombre: string;
  telefono: string;
  email: string;
  empresa: string;
  tipo: TipoContacto;
}

interface PeopleConnection {
  names?: { displayName?: string }[];
  phoneNumbers?: { value?: string }[];
  emailAddresses?: { value?: string }[];
  organizations?: { name?: string; title?: string }[];
}

function mapPerson(person: PeopleConnection): GoogleContactItem | null {
  const displayName = person.names?.[0]?.displayName?.trim() ?? "";
  const telefono = person.phoneNumbers?.[0]?.value?.trim() ?? "";
  const email = person.emailAddresses?.[0]?.value?.trim() ?? "";
  const empresa = person.organizations?.[0]?.name?.trim() ?? "";
  const nombre = displayName || empresa || email || telefono;
  if (!nombre) return null;
  return {
    nombre,
    telefono,
    email,
    empresa,
    tipo: "otro",
  };
}

export async function fetchGoogleContacts(): Promise<GoogleContactItem[]> {
  const token = getGoogleProviderToken();
  if (!token) {
    throw new Error(
      "Tu sesión no tiene un token activo de Google Contactos. Reconectá Google desde Configuración.",
    );
  }

  const list: GoogleContactItem[] = [];
  let pageToken = "";

  // Recorre todas las páginas de "Mis contactos" (hasta 1000 por página).
  for (let page = 0; page < 10; page++) {
    const qs = new URLSearchParams({
      personFields: "names,emailAddresses,phoneNumbers,organizations",
      pageSize: "1000",
      ...(pageToken ? { pageToken } : {}),
    });

    const res = await fetch(`https://people.googleapis.com/v1/people/me/connections?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const txt = await res.text();
      logAppError("google-contacts", `HTTP ${res.status}: ${txt.slice(0, 200)}`);
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          "Faltan permisos o expiró el token de Google Contactos. Reconectá tu cuenta desde Configuración.",
        );
      }
      throw new Error("No se pudieron leer los contactos de Google.");
    }

    const data = (await res.json()) as {
      connections?: PeopleConnection[];
      nextPageToken?: string;
    };

    for (const person of data.connections ?? []) {
      const mapped = mapPerson(person);
      if (mapped) list.push(mapped);
    }

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return list;
}
