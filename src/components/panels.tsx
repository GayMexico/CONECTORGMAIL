import { useEffect, useRef, useState } from "react";
import type { LogEntry, Settings } from "../lib/data";
import { LABEL_POOL, MAILBOX, copyText, relTime } from "../lib/data";
import {
  IconArchive,
  IconBolt,
  IconCheck,
  IconChevron,
  IconClock,
  IconCopy,
  IconEye,
  IconEyeOff,
  IconGear,
  IconKey,
  IconLock,
  IconMail,
  IconSend,
  IconShield,
} from "./icons";

/* ---------- utilidades compartidas ---------- */

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("on");
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function SectionHead({
  icon,
  title,
  over,
  right,
}: {
  icon: React.ReactNode;
  title: string;
  over: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-5 py-4">
      <span className="grid h-8 w-8 place-items-center rounded-md border border-line bg-raise text-fog2">
        {icon}
      </span>
      <div>
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          {over}
        </p>
        <h3 className="font-display text-base font-bold leading-tight">{title}</h3>
      </div>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  );
}

export function Toggle({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`press focusable relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 ${
        on ? "border-ggreen/60 bg-ggreen/80" : "border-line bg-raise"
      } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
    >
      <span
        className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-fog shadow transition-all duration-200 ${
          on ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

/* ---------- registro de actividad ---------- */

const LEVEL_STYLE: Record<LogEntry["level"], { dot: string; tag: string }> = {
  info: { dot: "bg-gblue", tag: "text-gblue" },
  ok: { dot: "bg-ggreen", tag: "text-ggreen" },
  warn: { dot: "bg-gyellow", tag: "text-gyellow" },
  err: { dot: "bg-brand", tag: "text-brand-hi" },
};

export function ActivityLog({ log, now }: { log: LogEntry[]; now: number }) {
  return (
    <div className="flex h-[380px] flex-col">
      <div className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {log.length === 0 && (
          <p className="px-2 py-8 text-center text-sm text-fog3">
            Sin eventos todavía. Conecta el conector para empezar a recibir actividad.
          </p>
        )}
        {log.map((e) => {
          const s = LEVEL_STYLE[e.level];
          return (
            <div
              key={e.id}
              className="anim-slide-in group flex items-start gap-2.5 rounded-md px-2 py-1.5 transition hover:bg-raise"
            >
              <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} />
              <p className="min-w-0 flex-1 text-[13px] leading-snug text-fog2 group-hover:text-fog">
                {e.msg}
              </p>
              <span
                className="shrink-0 font-mono text-[10px] text-fog3"
                title={relTime(e.time, now)}
              >
                {new Date(e.time).toLocaleTimeString("es-ES", { hour12: false })}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-2 border-t border-line px-5 py-2.5 font-mono text-[10px] text-fog3">
        <span className="anim-caret inline-block h-3 w-1.5 bg-ggreen" />
        tail -f nexo-gmail.log — {log.length} eventos en memoria
      </div>
    </div>
  );
}

/* ---------- ajustes de sincronización ---------- */

export function SettingsPanel({
  settings,
  connected,
  onChange,
  notifyLog,
}: {
  settings: Settings;
  connected: boolean;
  onChange: (patch: Partial<Settings>) => void;
  notifyLog: (msg: string) => void;
}) {
  const intervals = [5, 15, 30, 60];
  const rows: { key: keyof Settings; title: string; desc: string }[] = [
    { key: "inboxOnly", title: "Solo bandeja de entrada", desc: "Ignora enviados, borradores y archivo" },
    { key: "includeSpam", title: "Incluir spam", desc: "Procesar también la carpeta de no deseados" },
    { key: "archiveAfter", title: "Archivar tras procesar", desc: "Mueve cada mensaje leído al archivo" },
  ];

  return (
    <div className="divide-y divide-line">
      <div className="px-5 py-4">
        <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          Intervalo de sondeo
        </p>
        <div className="grid grid-cols-4 gap-1 rounded-lg border border-line bg-bg p-1">
          {intervals.map((m) => (
            <button
              key={m}
              disabled={!connected}
              onClick={() => {
                onChange({ interval: m });
                notifyLog(`Intervalo de sondeo cambiado a ${m} min`);
              }}
              className={`press focusable rounded-md py-1.5 font-mono text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                settings.interval === m
                  ? "bg-raise text-fog shadow ring-1 ring-line2"
                  : "text-fog3 hover:text-fog2"
              }`}
            >
              {m}m
            </button>
          ))}
        </div>
      </div>

      {rows.map((r) => (
        <div key={r.key} className="flex items-center gap-4 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-semibold ${connected ? "" : "text-fog3"}`}>{r.title}</p>
            <p className="text-xs text-fog3">{r.desc}</p>
          </div>
          <Toggle
            on={settings[r.key] as boolean}
            disabled={!connected}
            onChange={(v) => {
              onChange({ [r.key]: v } as Partial<Settings>);
              notifyLog(`Ajuste «${r.title}» ${v ? "activado" : "desactivado"}`);
            }}
          />
        </div>
      ))}

      <div className="px-5 py-4">
        <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          Etiquetas sincronizadas
        </p>
        <div className="flex flex-wrap gap-1.5">
          {LABEL_POOL.map((l) => {
            const active = settings.labels.includes(l);
            return (
              <button
                key={l}
                disabled={!connected}
                onClick={() => {
                  const next = active
                    ? settings.labels.filter((x) => x !== l)
                    : [...settings.labels, l];
                  onChange({ labels: next });
                  notifyLog(`Etiqueta «${l}» ${active ? "excluida" : "añadida"} de la sincronización`);
                }}
                className={`press focusable rounded-full border px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? "border-brand/50 bg-brand/15 text-brand-hi"
                    : "border-line bg-panel2 text-fog3 hover:border-line2 hover:text-fog2"
                }`}
              >
                {l}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- endpoint webhook ---------- */

export function EndpointCard({
  token,
  connected,
  onRotate,
  notify,
  notifyLog,
}: {
  token: string;
  connected: boolean;
  onRotate: () => void;
  notify: (msg: string) => void;
  notifyLog: (msg: string) => void;
}) {
  const url = "https://api.nexo.app/v1/webhooks/gmail";
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState<"url" | "token" | null>(null);
  const [confirming, setConfirming] = useState(false);

  const doCopy = async (what: "url" | "token", value: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopied(what);
      notify("Copiado al portapapeles");
      setTimeout(() => setCopied(null), 1600);
    }
  };

  return (
    <div className="space-y-3 px-5 py-4">
      <div>
        <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          URL de recepción · POST
        </p>
        <div className="flex items-center gap-1 rounded-md border border-line bg-bg px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-fog2">{url}</code>
          <button
            onClick={() => doCopy("url", url)}
            className="press focusable rounded p-1.5 text-fog3 transition hover:bg-raise hover:text-fog"
            aria-label="Copiar URL"
          >
            {copied === "url" ? <IconCheck className="h-3.5 w-3.5 text-ggreen" /> : <IconCopy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div>
        <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          <IconKey className="h-3 w-3" /> Secret de firmado (HMAC-SHA256)
        </p>
        <div className="flex items-center gap-1 rounded-md border border-line bg-bg px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-fog2">
            {connected ? (show ? token : token.slice(0, 9) + "•".repeat(26)) : "— sin conexión activa —"}
          </code>
          <button
            disabled={!connected}
            onClick={() => setShow((s) => !s)}
            className="press focusable rounded p-1.5 text-fog3 transition enabled:hover:bg-raise enabled:hover:text-fog disabled:opacity-30"
            aria-label="Mostrar token"
          >
            {show ? <IconEyeOff className="h-3.5 w-3.5" /> : <IconEye className="h-3.5 w-3.5" />}
          </button>
          <button
            disabled={!connected}
            onClick={() => doCopy("token", token)}
            className="press focusable rounded p-1.5 text-fog3 transition enabled:hover:bg-raise enabled:hover:text-fog disabled:opacity-30"
            aria-label="Copiar token"
          >
            {copied === "token" ? <IconCheck className="h-3.5 w-3.5 text-ggreen" /> : <IconCopy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-panel2 px-3 py-2.5">
        <p className="flex items-center gap-2 text-xs text-fog2">
          <IconShield className="h-4 w-4 text-fog3" />
          Verificación de firma en cada entrega
        </p>
        {!confirming ? (
          <button
            disabled={!connected}
            onClick={() => setConfirming(true)}
            className="press focusable rounded-md border border-line px-3 py-1.5 text-xs font-semibold text-fog2 transition enabled:hover:border-line2 enabled:hover:text-fog disabled:opacity-40"
          >
            Rotar secret
          </button>
        ) : (
          <span className="flex items-center gap-1.5">
            <button
              onClick={() => {
                onRotate();
                notifyLog("Secret del webhook rotado — el anterior queda invalidado");
                notify("Secret rotado correctamente");
                setConfirming(false);
              }}
              className="press focusable rounded-md bg-brand px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-brand-hi"
            >
              Confirmar
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="press focusable rounded-md px-2 py-1.5 text-xs text-fog3 transition hover:text-fog"
            >
              Cancelar
            </button>
          </span>
        )}
      </div>

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-fog3">
        <IconBolt className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gyellow" />
        Cada evento llega firmado. Rechaza cualquier petición cuyo header
        <code className="mx-1 rounded bg-raise px-1 font-mono text-[10px] text-fog2">X-Nexo-Signature</code>
        no coincida.
      </p>
    </div>
  );
}

/* ---------- bandeja sincronizada ---------- */

export function MailPreview({
  connected,
  notify,
}: {
  connected: boolean;
  notify: (msg: string) => void;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const startRef = useRef(Date.now());

  if (!connected) {
    return (
      <div className="relative overflow-hidden">
        <div className="pointer-events-none select-none blur-[7px] opacity-50" aria-hidden="true">
          {MAILBOX.slice(0, 4).map((m) => (
            <div key={m.id} className="flex items-center gap-3 border-b border-line px-5 py-3.5">
              <span className="h-8 w-8 rounded-full bg-raise" />
              <span className="flex-1 space-y-1.5">
                <span className="block h-2.5 w-2/5 rounded bg-raise" />
                <span className="block h-2 w-4/5 rounded bg-raise" />
              </span>
            </div>
          ))}
        </div>
        <div className="absolute inset-0 grid place-items-center">
          <div className="anim-pop flex flex-col items-center gap-2 rounded-xl border border-line bg-panel/90 px-8 py-6 text-center">
            <IconLock className="h-6 w-6 text-fog3" />
            <p className="font-display text-sm font-bold">Bandeja bloqueada</p>
            <p className="max-w-[220px] text-xs text-fog3">
              Conecta una cuenta de Gmail para ver los mensajes sincronizados aquí.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {MAILBOX.map((m) => {
        const open = openId === m.id;
        return (
          <div key={m.id} className="border-b border-line last:border-0">
            <button
              onClick={() => setOpenId(open ? null : m.id)}
              className="press focusable flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-raise/60"
            >
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-sm font-bold text-white"
                style={{ background: `hsl(${(m.from.length * 61) % 360} 45% 44%)` }}
              >
                {m.from.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className={`truncate text-sm ${m.unread ? "font-bold" : "font-medium text-fog2"}`}>
                    {m.from}
                  </span>
                  {m.unread && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gblue" />}
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-fog3">
                    {relTime(startRef.current - m.mins * 60000, Date.now())}
                  </span>
                </span>
                <span className={`block truncate text-[13px] ${m.unread ? "font-semibold text-fog" : "text-fog2"}`}>
                  {m.subject}
                </span>
              </span>
              <span className="hidden shrink-0 rounded-full border border-line bg-panel2 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-fog3 sm:block">
                {m.label}
              </span>
              <IconChevron
                className={`h-4 w-4 shrink-0 text-fog3 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
              />
            </button>
            {open && (
              <div className="anim-slide-in border-t border-dashed border-line bg-bg/60 px-5 py-3.5 pl-[68px]">
                <p className="text-[13px] leading-relaxed text-fog2">{m.snippet}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => notify("Demo: respuesta compuesta desde Nexo")}
                    className="press focusable flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-fog2 transition hover:border-line2 hover:text-fog"
                  >
                    <IconSend className="h-3.5 w-3.5" /> Responder
                  </button>
                  <button
                    onClick={() => notify("Demo: mensaje archivado")}
                    className="press focusable flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-fog2 transition hover:border-line2 hover:text-fog"
                  >
                    <IconArchive className="h-3.5 w-3.5" /> Archivar
                  </button>
                  <span className="ml-auto self-center font-mono text-[10px] text-fog3">{m.email}</span>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- franja de métricas ---------- */

export function StatStrip({
  synced,
  lastSync,
  latency,
  quota,
  now,
}: {
  synced: number;
  lastSync: number | null;
  latency: number;
  quota: number;
  now: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-px border-t border-line bg-line md:grid-cols-4">
      <div className="bg-panel px-5 py-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          Mensajes indexados
        </p>
        <p className="mt-1 font-display text-3xl font-extrabold tabular-nums tracking-tight">
          {synced > 0 ? synced.toLocaleString("es-ES") : "—"}
        </p>
      </div>
      <div className="bg-panel px-5 py-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          Última sincronización
        </p>
        <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-bold">
          <IconClock className="h-4 w-4 text-fog3" />
          {lastSync ? relTime(lastSync, now) : "sin datos"}
        </p>
      </div>
      <div className="bg-panel px-5 py-4">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          Latencia media API
        </p>
        <p className="mt-1 font-display text-lg font-bold tabular-nums">
          {latency} <span className="text-sm font-semibold text-fog3">ms</span>
        </p>
      </div>
      <div className="bg-panel px-5 py-4">
        <p className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-fog3">
          Cuota diaria
          <span className="tabular-nums text-fog2">{Math.round(quota)}%</span>
        </p>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-raise">
          <div
            className="anim-bar h-full rounded-full transition-all duration-1000"
            style={{
              width: `${quota}%`,
              background: quota > 70 ? "#fbbc04" : "linear-gradient(90deg,#43bd6e,#6ba3f7)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- estado vacío de correo (icono de apoyo) ---------- */
export function MailGlyph() {
  return <IconMail className="h-4 w-4" />;
}
export function GearGlyph() {
  return <IconGear className="h-4 w-4" />;
}
