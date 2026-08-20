import { useEffect, useRef, useState } from "react";
import type { Account, Scope } from "../lib/data";
import { SCOPES, SUGGESTED_ACCOUNTS } from "../lib/data";
import {
  GmailMark,
  IconArrowRight,
  IconCheck,
  IconLock,
  IconShield,
  IconX,
  Spinner,
} from "./icons";

type Step = "account" | "consent" | "auth";

const AUTH_LINES = [
  "Redirigiendo a accounts.google.com/v1/oauth…",
  "Código de autorización recibido (4/4dx·q7Ht…)",
  "Intercambiando código por access + refresh tokens…",
  "Registrando suscripción push (watch) en Gmail API…",
  "Tokens cifrados (AES-256) y guardados en el almacén",
];

interface Props {
  open: boolean;
  onClose: () => void;
  onComplete: (account: Account, scopes: string[]) => void;
}

export default function OAuthModal({ open, onClose, onComplete }: Props) {
  const [step, setStep] = useState<Step>("account");
  const [account, setAccount] = useState<Account | null>(null);
  const [custom, setCustom] = useState(false);
  const [cName, setCName] = useState("");
  const [cEmail, CSetEmail] = useState("");
  const [granted, setGranted] = useState<Record<string, boolean>>({});
  const [line, setLine] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;

  useEffect(() => {
    if (!open) return;
    setStep("account");
    setAccount(null);
    setCustom(false);
    setCName("");
    CSetEmail("");
    setGranted(Object.fromEntries(SCOPES.map((s) => [s.id, s.required])));
    setLine(0);
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [open]);

  useEffect(() => {
    if (step !== "auth") return;
    setLine(0);
    AUTH_LINES.forEach((_, i) => {
      timers.current.push(
        setTimeout(() => setLine(i + 1), 560 * (i + 1))
      );
    });
    timers.current.push(
      setTimeout(() => {
        if (account) doneRef.current(account, activeScopes());
      }, 560 * (AUTH_LINES.length + 1) + 350)
    );
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && step !== "auth") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step, onClose]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const activeScopes = () =>
    SCOPES.filter((s) => granted[s.id]).map((s) => s.code);

  const emailOk = /.+@.+\..+/.test(cEmail);
  const canContinue = custom ? cName.trim().length > 1 && emailOk : !!account;

  const pickCustom = () => {
    setAccount({
      name: cName.trim(),
      email: cEmail.trim().toLowerCase(),
      hue: (cEmail.length * 47) % 360,
    });
    setStep("consent");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        aria-label="Cerrar"
        onClick={() => step !== "auth" && onClose()}
        className="absolute inset-0 bg-[#05080c]/80 backdrop-blur-[3px] cursor-default"
      />
      <div className="anim-pop relative w-full max-w-md rounded-xl border border-line bg-panel tile-shadow overflow-hidden">
        {/* barra superior estilo ventana */}
        <div className="flex items-center gap-2 border-b border-line bg-panel2 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 truncate font-mono text-[11px] text-fog3">
            accounts.google.com — consentimiento OAuth 2.0
          </span>
          {step !== "auth" && (
            <button
              onClick={onClose}
              className="press focusable ml-auto rounded-md p-1 text-fog3 transition hover:bg-raise hover:text-fog"
            >
              <IconX className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* -------- paso: cuenta -------- */}
        {step === "account" && (
          <div className="p-6">
            <div className="flex flex-col items-center text-center">
              <GmailMark className="h-12 w-14" />
              <h2 className="mt-4 font-display text-2xl font-bold">
                Iniciar sesión con Google
              </h2>
              <p className="mt-1 text-sm text-fog2">
                para continuar en <span className="font-semibold text-fog">Nexo · Conectores</span>
              </p>
            </div>

            <div className="mt-6 space-y-2">
              {SUGGESTED_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  onClick={() => {
                    setAccount(a);
                    setStep("consent");
                  }}
                  className="press focusable group flex w-full items-center gap-3 rounded-lg border border-line bg-panel2 px-4 py-3 text-left transition hover:border-line2 hover:bg-raise"
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-sm font-bold text-white"
                    style={{ background: `hsl(${a.hue} 55% 46%)` }}
                  >
                    {a.name.slice(0, 1)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{a.name}</span>
                    <span className="block truncate font-mono text-xs text-fog3">{a.email}</span>
                  </span>
                  <IconArrowRight className="ml-auto h-4 w-4 text-fog3 transition group-hover:translate-x-0.5 group-hover:text-fog" />
                </button>
              ))}

              {!custom ? (
                <button
                  onClick={() => setCustom(true)}
                  className="press focusable flex w-full items-center gap-3 rounded-lg border border-dashed border-line px-4 py-3 text-sm text-fog2 transition hover:border-line2 hover:text-fog"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-line font-display text-lg text-fog3">
                    +
                  </span>
                  Usar otra cuenta
                </button>
              ) : (
                <div className="anim-rise space-y-2 rounded-lg border border-line bg-panel2 p-4">
                  <input
                    autoFocus
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="Nombre completo"
                    className="focusable w-full rounded-md border border-line bg-bg px-3 py-2 text-sm outline-none placeholder:text-fog3 focus:border-brand"
                  />
                  <input
                    value={cEmail}
                    onChange={(e) => CSetEmail(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && canContinue && pickCustom()}
                    placeholder="correo@ejemplo.com"
                    type="email"
                    className="focusable w-full rounded-md border border-line bg-bg px-3 py-2 font-mono text-sm outline-none placeholder:text-fog3 focus:border-brand"
                  />
                  <button
                    disabled={!canContinue}
                    onClick={pickCustom}
                    className="press focusable w-full rounded-md bg-brand py-2 text-sm font-semibold text-white transition enabled:hover:bg-brand-hi disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Continuar
                  </button>
                </div>
              )}
            </div>

            <p className="mt-5 flex items-start gap-2 text-[11px] leading-relaxed text-fog3">
              <IconShield className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Simulación local de OAuth 2.0 — no se envía ninguna credencial fuera de tu navegador.
            </p>
          </div>
        )}

        {/* -------- paso: consentimiento -------- */}
        {step === "consent" && account && (
          <div className="p-6">
            <div className="flex items-center gap-3">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display font-bold text-white"
                style={{ background: `hsl(${account.hue} 55% 46%)` }}
              >
                {account.name.slice(0, 1)}
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight">
                  Nexo solicita acceso
                </h2>
                <p className="truncate font-mono text-xs text-fog3">{account.email}</p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {SCOPES.map((s: Scope) => (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition ${
                    granted[s.id]
                      ? "border-line2 bg-raise"
                      : "border-line bg-panel2 hover:border-line2"
                  } ${s.required ? "cursor-not-allowed opacity-90" : ""}`}
                >
                  <button
                    type="button"
                    disabled={s.required}
                    onClick={() =>
                      setGranted((g) => ({ ...g, [s.id]: !g[s.id] }))
                    }
                    className={`focusable mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border transition ${
                      granted[s.id]
                        ? "border-brand bg-brand text-white"
                        : "border-line2 bg-bg text-transparent"
                    }`}
                  >
                    {s.required ? <IconLock className="h-3 w-3" /> : <IconCheck className="h-3 w-3" />}
                  </button>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold">{s.title}</span>
                      <span className="font-mono text-[10px] text-fog3">{s.code}</span>
                      {s.required && (
                        <span className="rounded bg-brand/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-brand-hi">
                          obligatorio
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-fog2">
                      {s.desc}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setStep("account")}
                className="press focusable flex-1 rounded-md border border-line py-2.5 text-sm font-semibold text-fog2 transition hover:border-line2 hover:text-fog"
              >
                Cambiar cuenta
              </button>
              <button
                onClick={() => setStep("auth")}
                className="press focusable flex-1 rounded-md bg-brand py-2.5 text-sm font-bold text-white transition hover:bg-brand-hi"
              >
                Permitir
              </button>
            </div>
          </div>
        )}

        {/* -------- paso: autorizando -------- */}
        {step === "auth" && (
          <div className="p-6">
            <h2 className="font-display text-lg font-bold">Autorizando conexión…</h2>
            <p className="mt-1 text-sm text-fog2">
              Intercambio seguro con <span className="font-mono text-xs text-fog">accounts.google.com</span>
            </p>
            <div className="mt-5 space-y-2.5 rounded-lg border border-line bg-bg p-4 font-mono text-[12px]">
              {AUTH_LINES.map((l, i) => (
                <div
                  key={l}
                  className={`flex items-center gap-2.5 transition-opacity duration-300 ${
                    i < line ? "opacity-100" : i === line ? "opacity-80" : "opacity-25"
                  }`}
                >
                  {i < line ? (
                    <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-ggreen/20 text-ggreen">
                      <IconCheck className="h-2.5 w-2.5" />
                    </span>
                  ) : i === line ? (
                    <Spinner className="h-4 w-4 shrink-0 text-gyellow" />
                  ) : (
                    <span className="h-4 w-4 shrink-0 rounded-full border border-line" />
                  )}
                  <span className={i < line ? "text-fog2" : "text-fog"}>{l}</span>
                </div>
              ))}
              <span className="anim-caret inline-block h-3.5 w-2 translate-y-0.5 bg-ggreen" />
            </div>
            <p className="mt-4 text-center text-[11px] text-fog3">
              No cierres esta ventana — suele tardar menos de 4 segundos
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
