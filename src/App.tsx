import { useCallback, useEffect, useRef, useState } from "react";
import type { Account, Level, LogEntry, Stored } from "./lib/data";
import {
  HEARTBEATS,
  STORAGE_KEY,
  clock,
  genToken,
  loadStored,
  nid,
  relTime,
} from "./lib/data";
import OAuthModal from "./components/OAuthModal";
import {
  ActivityLog,
  EndpointCard,
  MailPreview,
  Reveal,
  SectionHead,
  SettingsPanel,
  StatStrip,
} from "./components/panels";
import {
  GmailMark,
  GlyphBag,
  GlyphHash,
  GlyphOrbit,
  GlyphPage,
  IconBolt,
  IconGear,
  IconKey,
  IconMail,
  IconPlug,
  IconSync,
  IconTrash,
  Spinner,
} from "./components/icons";

interface Toast {
  id: string;
  msg: string;
  kind: "ok" | "info";
}

const entry = (level: Level, msg: string, time = Date.now()): LogEntry => ({
  id: nid(),
  time,
  level,
  msg,
});

const OTHER_CONNECTORS = [
  { name: "Slack", Glyph: GlyphHash },
  { name: "Notion", Glyph: GlyphPage },
  { name: "HubSpot", Glyph: GlyphOrbit },
  { name: "Shopify", Glyph: GlyphBag },
];

export default function App() {
  const [st, setSt] = useState<Stored>(loadStored);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [now, setNow] = useState(Date.now());
  const [latency, setLatency] = useState(44);
  const [quota, setQuota] = useState(18);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const connRef = useRef(st.connected);
  connRef.current = st.connected;

  /* ---------- persistencia ---------- */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [st]);

  /* ---------- arranque: log inicial ---------- */
  useEffect(() => {
    setSt((s) =>
      s.log.length
        ? s
        : {
            ...s,
            log: [
              entry("info", "Conector Gmail v2.4.1 cargado — OAuth 2.0 + push API"),
              entry("info", "Consola de conectores iniciada · entorno producción"),
            ],
          }
    );
    const saved = timers.current;
    return () => saved.forEach(clearTimeout);
  }, []);

  /* ---------- reloj ---------- */
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  /* ---------- latido del sistema ---------- */
  useEffect(() => {
    if (!st.connected) return;
    const id = setInterval(() => {
      setLatency(34 + Math.round(Math.random() * 26));
      setQuota((q) => Math.min(74, Math.max(8, q + (Math.random() * 3 - 1))));
      if (Math.random() < 0.8) {
        pushLog("info", HEARTBEATS[Math.floor(Math.random() * HEARTBEATS.length)]);
      }
    }, 15000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.connected]);

  /* ---------- helpers ---------- */
  const pushLog = useCallback((level: Level, msg: string) => {
    setSt((s) => ({ ...s, log: [entry(level, msg), ...s.log].slice(0, 80) }));
  }, []);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  const addToast = useCallback((msg: string, kind: Toast["kind"] = "ok") => {
    const id = nid();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  /* ---------- acciones ---------- */
  const onOAuthDone = useCallback(
    (account: Account, scopes: string[]) => {
      setModalOpen(false);
      const token = genToken();
      setSt((s) => ({
        ...s,
        connected: true,
        account,
        token,
        connectedAt: Date.now(),
        synced: s.synced > 0 ? s.synced : 1284,
        lastSync: Date.now(),
        log: [
          entry("info", "Suscripción push registrada — eventos en tiempo real activos"),
          entry(
            "ok",
            `Cuenta ${account.email} conectada · ${scopes.length} scope${scopes.length > 1 ? "s" : ""} concedido${scopes.length > 1 ? "s" : ""}`
          ),
          ...s.log,
        ].slice(0, 80),
      }));
      addToast(`Conectado como ${account.email}`, "ok");
      later(1600, () => connRef.current && pushLog("info", "Sync inicial: importando etiquetas y filtros…"));
      later(3200, () => connRef.current && pushLog("ok", "Sync inicial completada: 128 mensajes de los últimos 7 días"));
    },
    [addToast, later, pushLog]
  );

  const syncNow = useCallback(() => {
    if (!connRef.current || syncing) return;
    setSyncing(true);
    pushLog("info", "Sincronización manual iniciada (delta desde historyId)");
    later(900, () => connRef.current && pushLog("info", `Gmail API · users.messages.list → 200 OK (${latency} ms)`));
    later(1800, () => connRef.current && pushLog("info", "Indexando hilos nuevos y aplicando etiquetas…"));
    later(2600, () => {
      setSyncing(false);
      if (!connRef.current) return;
      const n = 2 + Math.floor(Math.random() * 7);
      setSt((s) => ({ ...s, synced: s.synced + n, lastSync: Date.now() }));
      pushLog("ok", `Delta aplicado: ${n} mensajes indexados sin errores`);
      addToast(`Sincronización completada · ${n} mensajes nuevos`, "ok");
    });
  }, [syncing, latency, pushLog, later, addToast]);

  const disconnect = useCallback(() => {
    setConfirmOut(false);
    setSt((s) => ({
      ...s,
      connected: false,
      account: null,
      token: "",
      connectedAt: null,
      log: [
        entry("info", "Tokens eliminados del almacén cifrado"),
        entry("warn", "Acceso revocado por el usuario — suscripción push cancelada"),
        ...s.log,
      ].slice(0, 80),
    }));
    addToast("Conector desconectado", "info");
  }, [addToast]);

  const rotateToken = useCallback(() => {
    setSt((s) => ({ ...s, token: genToken() }));
  }, []);

  /* ---------- derivados ---------- */
  const remaining = st.connectedAt
    ? 3600 - (Math.floor((now - st.connectedAt) / 1000) % 3600)
    : 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  const pill = modalOpen
    ? { txt: "autorizando…", cls: "text-gyellow", dot: "bg-gyellow" }
    : st.connected
      ? { txt: "conectado", cls: "text-ggreen", dot: "bg-ggreen" }
      : { txt: "desconectado", cls: "text-fog3", dot: "bg-fog3" };

  return (
    <div className="relative min-h-screen">
      {/* ===== fondo ambiental por capas ===== */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="bg-grid absolute inset-0" />
        <div className="glow -top-40 left-[8%] h-[420px] w-[420px] bg-brand/[0.09] anim-float" />
        <div className="glow top-[20%] -right-32 h-[380px] w-[380px] bg-gblue/[0.08] anim-float" style={{ animationDelay: "-3s" }} />
        <div className="glow bottom-[-140px] left-[30%] h-[420px] w-[420px] bg-ggreen/[0.06] anim-float" style={{ animationDelay: "-6s" }} />
        <div className="glow top-[55%] left-[-120px] h-[320px] w-[320px] bg-gyellow/[0.05] anim-float" style={{ animationDelay: "-4.5s" }} />
        {[
          { c: "top-[12%] left-[16%]", s: "h-7 w-7", d: "0s" },
          { c: "top-[26%] right-[22%]", s: "h-10 w-10", d: "-4s" },
          { c: "top-[64%] left-[8%]", s: "h-6 w-6", d: "-8s" },
          { c: "top-[78%] right-[12%]", s: "h-8 w-8", d: "-12s" },
          { c: "top-[42%] left-[52%]", s: "h-5 w-5", d: "-6s" },
        ].map((e) => (
          <div key={e.c} className={`anim-drift absolute ${e.c} text-fog/[0.07]`} style={{ animationDelay: e.d }}>
            <IconMail className={e.s} />
          </div>
        ))}
        <div className="noise absolute inset-0" />
      </div>

      {/* ===== cabecera ===== */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-white shadow-[0_6px_20px_-6px_#ea4335aa]">
              <IconPlug className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-lg font-extrabold tracking-tight">
                nexo<span className="text-brand">.</span>
              </p>
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.22em] text-fog3">
                consola de conectores
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <span className="hidden font-mono text-xs tabular-nums text-fog3 md:block">
              {clock(now)} <span className="text-fog3/60">CET</span>
            </span>
            <span className={`flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest ${pill.cls}`}>
              <span className={`dot-live h-1.5 w-1.5 rounded-full ${pill.dot}`} style={{ color: "inherit" }} />
              {pill.txt}
            </span>
            {st.account && (
              <span
                className="hidden h-8 w-8 place-items-center rounded-full font-display text-sm font-bold text-white ring-2 ring-ggreen/50 sm:grid"
                style={{ background: `hsl(${st.account.hue} 55% 46%)` }}
                title={st.account.email}
              >
                {st.account.name.slice(0, 1)}
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[248px_1fr] lg:py-8">
        {/* ===== riel lateral ===== */}
        <aside className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:block lg:space-y-5 lg:overflow-visible lg:px-0">
          <Reveal className="w-[248px] shrink-0 lg:w-auto">
            <div className="rounded-xl border border-line bg-panel tile-shadow">
              <p className="border-b border-line px-4 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-fog3">
                Conectores
              </p>
              <div className="p-2">
                <button className="focusable flex w-full items-center gap-3 rounded-lg bg-raise px-3 py-2.5 ring-1 ring-line2">
                  <span className="grid h-9 w-11 place-items-center rounded-md border border-line bg-bg p-1.5">
                    <GmailMark className="h-4 w-6" />
                  </span>
                  <span className="text-left leading-tight">
                    <span className="block text-sm font-bold">Gmail</span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-ggreen">activo · v2.4.1</span>
                  </span>
                </button>
                {OTHER_CONNECTORS.map(({ name, Glyph }) => (
                  <button
                    key={name}
                    onClick={() => addToast(`El conector de ${name} llegará muy pronto`, "info")}
                    className="press focusable group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-raise"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-panel2 text-fog3 transition group-hover:text-fog2">
                      <Glyph className="h-4.5 w-4.5" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-sm font-semibold text-fog2">{name}</span>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-fog3">próximamente</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={120} className="hidden w-[248px] shrink-0 lg:block lg:w-auto">
            <div className="rounded-xl border border-line bg-panel tile-shadow p-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-fog3">
                Salud del sistema
              </p>
              <svg viewBox="0 0 120 32" className="mt-3 w-full text-ggreen">
                <polyline
                  className="anim-ecg"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points="0,16 16,16 22,16 26,6 30,26 34,12 38,16 58,16 64,16 68,4 72,28 76,14 80,16 120,16"
                />
              </svg>
              <div className="mt-3 flex items-baseline justify-between">
                <p className="text-sm font-semibold text-ggreen">Operativo</p>
                <p className="font-mono text-[10px] text-fog3">uptime 99,98%</p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raise">
                <div className="h-full w-[99.98%] rounded-full bg-ggreen/70" />
              </div>
            </div>
          </Reveal>
        </aside>

        {/* ===== columna principal ===== */}
        <main className="min-w-0 space-y-5">
          {/* --- franja de estado --- */}
          <Reveal>
            <section className="overflow-hidden rounded-xl border border-line bg-panel tile-shadow">
              <div className="flex flex-col gap-8 p-6 md:p-8 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-col gap-6 sm:flex-row sm:items-start">
                  <div className="anim-float shrink-0">
                    <div className="rounded-xl border border-line bg-bg p-3 shadow-[0_16px_44px_-18px_#ea433566]">
                      <GmailMark className="h-14 w-[70px]" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-brand-hi">
                      integración oficial · oauth 2.0 · push api
                    </p>
                    <h1 className="mt-1.5 font-display text-4xl font-extrabold leading-[1.04] tracking-tight sm:text-5xl">
                      Conector de Gmail
                    </h1>
                    <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-fog2">
                      Sincroniza mensajes, etiquetas e hilos de cualquier cuenta de Google con tu
                      espacio de Nexo. Autoriza una vez y recibe cada correo nuevo en tu webhook,
                      con firmado HMAC y cifrado en reposo.
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      {!st.connected ? (
                        <button
                          onClick={() => setModalOpen(true)}
                          className="press focusable group flex items-center gap-2.5 rounded-lg bg-brand px-5 py-3 font-display text-sm font-bold text-white shadow-[0_12px_32px_-10px_#ea4335cc] transition hover:bg-brand-hi hover:shadow-[0_16px_40px_-10px_#ea4335]"
                        >
                          <IconPlug className="h-4.5 w-4.5 transition-transform group-hover:-rotate-12" />
                          Conectar con Gmail
                        </button>
                      ) : (
                        <button
                          onClick={syncNow}
                          disabled={syncing}
                          className="press focusable flex items-center gap-2.5 rounded-lg bg-brand px-5 py-3 font-display text-sm font-bold text-white shadow-[0_12px_32px_-10px_#ea4335cc] transition hover:bg-brand-hi disabled:opacity-70"
                        >
                          {syncing ? <Spinner className="h-4.5 w-4.5" /> : <IconSync className="h-4.5 w-4.5" />}
                          {syncing ? "Sincronizando…" : "Sincronizar ahora"}
                        </button>
                      )}
                      {st.connected && st.account && (
                        <span className="flex items-center gap-2.5 rounded-lg border border-line bg-panel2 py-2 pl-2 pr-4">
                          <span
                            className="grid h-7 w-7 place-items-center rounded-full font-display text-xs font-bold text-white"
                            style={{ background: `hsl(${st.account.hue} 55% 46%)` }}
                          >
                            {st.account.name.slice(0, 1)}
                          </span>
                          <span className="leading-tight">
                            <span className="block text-xs font-bold">{st.account.name}</span>
                            <span className="block max-w-[180px] truncate font-mono text-[10px] text-fog3">
                              {st.account.email}
                            </span>
                          </span>
                          <span className="dot-live h-1.5 w-1.5 rounded-full bg-ggreen text-ggreen" />
                        </span>
                      )}
                      {st.connected ? (
                        <button
                          onClick={() => setConfirmOut(true)}
                          className="press focusable flex items-center gap-2 rounded-lg border border-line px-4 py-3 text-sm font-semibold text-fog2 transition hover:border-brand/50 hover:text-brand-hi"
                        >
                          <IconTrash className="h-4 w-4" />
                          Revocar acceso
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-fog3">
                          sin credenciales almacenadas
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 rounded-xl border border-line bg-bg/70 px-5 py-4 lg:ml-auto">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-fog3">
                    Access token
                  </p>
                  {st.connected ? (
                    <>
                      <p className="mt-1 font-display text-2xl font-extrabold tabular-nums tracking-tight">
                        {mm}:{ss}
                      </p>
                      <p className="mt-0.5 text-[11px] text-fog3">
                        para la renovación automática · refresh vigente
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 font-display text-2xl font-extrabold tracking-tight text-fog3">
                        —:—
                      </p>
                      <p className="mt-0.5 text-[11px] text-fog3">conecta para emitir tokens</p>
                    </>
                  )}
                </div>
              </div>
              <StatStrip
                synced={st.synced}
                lastSync={st.lastSync}
                latency={latency}
                quota={quota}
                now={now}
              />
            </section>
          </Reveal>

          {/* --- paneles --- */}
          <div className="grid gap-5 xl:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <Reveal delay={80}>
                <section className="overflow-hidden rounded-xl border border-line bg-panel tile-shadow">
                  <SectionHead
                    icon={<IconMail className="h-4 w-4" />}
                    over="gmail api · messages"
                    title="Bandeja sincronizada"
                    right={
                      st.connected ? (
                        <span className="rounded-full border border-ggreen/40 bg-ggreen/10 px-2.5 py-1 font-mono text-[10px] font-bold text-ggreen">
                          {st.synced.toLocaleString("es-ES")} msgs
                        </span>
                      ) : (
                        <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[10px] font-bold text-fog3">
                          bloqueada
                        </span>
                      )
                    }
                  />
                  <MailPreview connected={st.connected} notify={(m) => addToast(m, "info")} />
                </section>
              </Reveal>

              <Reveal delay={140}>
                <section className="overflow-hidden rounded-xl border border-line bg-panel tile-shadow">
                  <SectionHead
                    icon={<IconGear className="h-4 w-4" />}
                    over="preferencias del conector"
                    title="Ajustes de sincronización"
                  />
                  <SettingsPanel
                    settings={st.settings}
                    connected={st.connected}
                    onChange={(patch) => setSt((s) => ({ ...s, settings: { ...s.settings, ...patch } }))}
                    notifyLog={(m) => pushLog("info", m)}
                  />
                </section>
              </Reveal>
            </div>

            <div className="min-w-0 space-y-5">
              <Reveal delay={110}>
                <section className="overflow-hidden rounded-xl border border-line bg-panel tile-shadow">
                  <SectionHead
                    icon={<IconBolt className="h-4 w-4" />}
                    over="stream de eventos"
                    title="Actividad en tiempo real"
                    right={
                      <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ggreen">
                        <span className="dot-live h-1.5 w-1.5 rounded-full bg-ggreen text-ggreen" />
                        en vivo
                      </span>
                    }
                  />
                  <ActivityLog log={st.log} now={now} />
                </section>
              </Reveal>

              <Reveal delay={170}>
                <section className="overflow-hidden rounded-xl border border-line bg-panel tile-shadow">
                  <SectionHead
                    icon={<IconKey className="h-4 w-4" />}
                    over="entrega saliente · https"
                    title="Endpoint del webhook"
                  />
                  <EndpointCard
                    token={st.token}
                    connected={st.connected}
                    onRotate={rotateToken}
                    notify={(m) => addToast(m, "ok")}
                    notifyLog={(m) => pushLog("warn", m)}
                  />
                </section>
              </Reveal>
            </div>
          </div>

          <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 pb-2">
            <p className="font-mono text-[11px] text-fog3">
              nexo · consola de conectores — <span className="text-fog2">demo funcional</span>, todos los datos son simulados en tu navegador
            </p>
            <p className="ml-auto font-mono text-[11px] text-fog3">
              última carga {relTime(now - 1000 * 60 * 2, now)} · build 2.4.1
            </p>
          </footer>
        </main>
      </div>

      {/* ===== modal OAuth ===== */}
      <OAuthModal open={modalOpen} onClose={() => setModalOpen(false)} onComplete={onOAuthDone} />

      {/* ===== confirmación de revocación ===== */}
      {confirmOut && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            aria-label="Cerrar"
            onClick={() => setConfirmOut(false)}
            className="absolute inset-0 bg-[#05080c]/80 backdrop-blur-[3px] cursor-default"
          />
          <div className="anim-pop relative w-full max-w-sm rounded-xl border border-line bg-panel p-6 tile-shadow">
            <span className="grid h-11 w-11 place-items-center rounded-lg border border-brand/40 bg-brand/10 text-brand-hi">
              <IconTrash className="h-5 w-5" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">¿Revocar el acceso?</h2>
            <p className="mt-2 text-sm leading-relaxed text-fog2">
              Se cancelará la suscripción push y los tokens de{" "}
              <span className="font-mono text-xs text-fog">{st.account?.email}</span> se eliminarán
              del almacén cifrado. Tus ajustes se conservarán.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmOut(false)}
                className="press focusable flex-1 rounded-md border border-line py-2.5 text-sm font-semibold text-fog2 transition hover:border-line2 hover:text-fog"
              >
                Mantener conexión
              </button>
              <button
                onClick={disconnect}
                className="press focusable flex-1 rounded-md bg-brand py-2.5 text-sm font-bold text-white transition hover:bg-brand-hi"
              >
                Sí, revocar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== toasts ===== */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[300px] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`anim-pop pointer-events-auto flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-semibold shadow-xl ${
              t.kind === "ok"
                ? "border-ggreen/40 bg-[#10231a] text-ggreen"
                : "border-gblue/40 bg-[#101c2b] text-gblue"
            }`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.kind === "ok" ? "bg-ggreen" : "bg-gblue"}`} />
            <span className="min-w-0 flex-1 text-[13px] text-fog">{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
