export type Level = "info" | "ok" | "warn" | "err";

export interface LogEntry {
  id: string;
  time: number;
  level: Level;
  msg: string;
}

export interface Account {
  name: string;
  email: string;
  hue: number;
}

export interface Settings {
  interval: number;
  inboxOnly: boolean;
  includeSpam: boolean;
  archiveAfter: boolean;
  labels: string[];
}

export interface Stored {
  connected: boolean;
  account: Account | null;
  token: string;
  connectedAt: number | null;
  settings: Settings;
  synced: number;
  lastSync: number | null;
  log: LogEntry[];
}

export interface Scope {
  id: string;
  code: string;
  title: string;
  desc: string;
  required: boolean;
}

export const SCOPES: Scope[] = [
  {
    id: "read",
    code: "gmail.readonly",
    title: "Leer tu correo",
    desc: "Acceso de lectura a mensajes, hilos y etiquetas.",
    required: true,
  },
  {
    id: "send",
    code: "gmail.send",
    title: "Enviar en tu nombre",
    desc: "Permite componer y enviar mensajes desde Nexo.",
    required: false,
  },
  {
    id: "labels",
    code: "gmail.labels",
    title: "Gestionar etiquetas",
    desc: "Crear, editar y aplicar etiquetas a los hilos.",
    required: false,
  },
  {
    id: "settings",
    code: "gmail.settings.basic",
    title: "Leer configuración básica",
    desc: "Idioma, zona horaria y filtros de la cuenta.",
    required: false,
  },
];

export const SUGGESTED_ACCOUNTS: Account[] = [
  { name: "Valentina Ruiz", email: "valentina@estudio-norte.com", hue: 4 },
  { name: "Marco Díaz", email: "marco.diaz@lumina.dev", hue: 212 },
];

export const LABEL_POOL = [
  "Recibidos",
  "Facturas",
  "Newsletter",
  "Proyectos",
  "Personal",
  "Soporte",
];

export const DEFAULT_SETTINGS: Settings = {
  interval: 15,
  inboxOnly: true,
  includeSpam: false,
  archiveAfter: false,
  labels: ["Recibidos", "Facturas", "Proyectos"],
};

export interface Mail {
  id: number;
  from: string;
  email: string;
  subject: string;
  snippet: string;
  label: string;
  mins: number;
  unread?: boolean;
}

export const MAILBOX: Mail[] = [
  {
    id: 1,
    from: "Lucía Fernández",
    email: "lucia@andina.studio",
    subject: "Presupuesto Q3 — revisión final",
    snippet:
      "Hola, adjunto la versión definitiva del presupuesto con los ajustes que comentamos el jueves. Quedó pendiente tu visto bueno para enviarlo al cliente…",
    label: "Proyectos",
    mins: 4,
    unread: true,
  },
  {
    id: 2,
    from: "Stripe",
    email: "receipts@stripe.com",
    subject: "Recibo Nº 2481-9902 · suscripción Pro",
    snippet:
      "Tu pago de 29,00 € se procesó correctamente. Este recibo corresponde al ciclo de facturación de marzo. Descarga la factura en PDF…",
    label: "Facturas",
    mins: 32,
  },
  {
    id: 3,
    from: "Diego Paredes",
    email: "diego@kawalabs.io",
    subject: "Re: API de webhooks — dudas de autenticación",
    snippet:
      "Probé el header X-Nexo-Signature y todo correcto. Solo me falta entender cómo rotan los secrets cuando hay más de un entorno desplegado…",
    label: "Soporte",
    mins: 58,
    unread: true,
  },
  {
    id: 4,
    from: "Figma",
    email: "team@figma.com",
    subject: "Sofía compartió «Onboarding v4» contigo",
    snippet:
      "Tienes 12 comentarios sin resolver en el archivo. Revisa el marco «Activación» antes de la demo del viernes a las 10:00…",
    label: "Proyectos",
    mins: 126,
  },
  {
    id: 5,
    from: "Boletín Lateral",
    email: "hola@lateral.news",
    subject: "Nº 87 — El coste oculto de los conectores",
    snippet:
      "Esta semana: por qué las integraciones fallan en silencio, rate limits que nadie lee y una guía breve para OAuth 2.0 bien hecho…",
    label: "Newsletter",
    mins: 300,
  },
  {
    id: 6,
    from: "Camila Torres",
    email: "camila.t@grupoorbita.mx",
    subject: "Factura 0034 — confirmación de pago",
    snippet:
      "Confirmamos la recepción del pago por $18,500 MXN. La factura CFDI timbrada ya está disponible en tu portal de cliente…",
    label: "Facturas",
    mins: 470,
  },
];

export const HEARTBEATS = [
  "ping de webhook OK · suscripción push activa",
  "verificación de certificado TLS completada",
  "cola de eventos vaciada (0 pendientes)",
  "refresh token validado · sin derivas de reloj",
  "Gmail push notification recibida · historyId actualizado",
  "métrica de latencia exportada al panel",
];

export const STORAGE_KEY = "nexo-gmail-v1";

export function genToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return (
    "nxo_live_" +
    Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
  );
}

export function nid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function relTime(ts: number, now: number): string {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 5) return "ahora mismo";
  if (s < 60) return `hace ${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}

export function clock(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function loadStored(): Stored {
  const base: Stored = {
    connected: false,
    account: null,
    token: "",
    connectedAt: null,
    settings: DEFAULT_SETTINGS,
    synced: 0,
    lastSync: null,
    log: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}
