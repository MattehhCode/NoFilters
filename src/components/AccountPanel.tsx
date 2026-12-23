"use client";

import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { ensureUser, supabase } from "@/lib/supabase";

type AccountMode = "register" | "sign-in";

export function AccountPanel() {
  const accountDetails = useRef<HTMLDetailsElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<AccountMode>("register");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    const authParams = new URLSearchParams(window.location.hash.slice(1));
    const authError = authParams.get("error");
    if (authError) {
      if (accountDetails.current) accountDetails.current.open = true;
      setError(
        authParams.get("error_code") === "otp_expired"
          ? "Il link di verifica è scaduto o è già stato usato. Puoi inviarne uno nuovo qui sotto."
          : "La verifica dell'email non è riuscita. Puoi inviare un nuovo link qui sotto.",
      );
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }

    const client = supabase();
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      setEmail(currentUser?.new_email ?? currentUser?.email ?? "");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isGuest = user?.is_anonymous === true;
  const hasVerifiedAccount = Boolean(user && !isGuest && user.email_confirmed_at);
  const pendingEmail = user?.new_email ?? (user?.email_confirmed_at ? null : user?.email);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      if (mode === "sign-in") {
        const { data, error: signInError } = await supabase().auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        setUser(data.user);
        setEmail(data.user.email ?? email);
        setPassword("");
        setNotice("Accesso effettuato.");
      } else {
        let currentUser = user;
        if (!currentUser) {
          await ensureUser();
          const { data, error: userError } = await supabase().auth.getUser();
          if (userError) throw userError;
          currentUser = data.user;
          setUser(currentUser);
        }

        if (currentUser?.is_anonymous && currentUser.email_confirmed_at) {
          if (password.length < 8) throw new Error("La password deve contenere almeno 8 caratteri.");
          const { data, error: passwordError } = await supabase().auth.updateUser({ password });
          if (passwordError) throw passwordError;
          setUser(data.user);
          setPassword("");
          setNotice("Account attivato. La tua sessione ospite è stata conservata.");
        } else if (currentUser?.is_anonymous) {
          const { data, error: emailError } = await supabase().auth.updateUser(
            { email: email.trim() },
            { emailRedirectTo: window.location.origin },
          );
          if (emailError) throw emailError;
          setUser(data.user);
          setEmail(data.user.new_email ?? email.trim());
          setPassword("");
          setNotice("Ti abbiamo inviato un'email di verifica. Apri il link su questo stesso dispositivo per poi impostare la password.");
        } else {
          throw new Error("Questa sessione non è un account ospite. Se hai già un account, accedi.");
        }
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Operazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }

  async function resendVerificationEmail() {
    if (!pendingEmail) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error: resendError } = await supabase().auth.resend({
        type: "email_change",
        email: pendingEmail,
        options: { emailRedirectTo: window.location.origin },
      });
      if (resendError) throw resendError;
      setNotice(`Abbiamo inviato un nuovo link a ${pendingEmail}. Usa il link più recente.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossibile inviare un nuovo link.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error: signOutError } = await supabase().auth.signOut();
      if (signOutError) throw signOutError;
      setUser(null);
      setEmail("");
      setPassword("");
      setMode("register");
      setNotice("Hai chiuso la sessione. Potrai continuare come ospite.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossibile uscire dall'account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details ref={accountDetails} className="pointer-events-auto relative">
      <summary
        aria-label="Account (facoltativo)"
        title="Account (facoltativo)"
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-white/10 bg-white/5 text-nf-gray transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-nf-red"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="1.8">
          <circle cx="12" cy="8" r="3.5" />
          <path strokeLinecap="round" d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      </summary>
      <div className="absolute right-0 top-14 z-50 max-h-[calc(100svh-5.5rem)] w-[min(90vw,24rem)] overflow-y-auto rounded-2xl border border-white/10 bg-[#141520] p-5 text-left shadow-2xl">
        <p className="text-sm text-nf-gray">
          Puoi giocare senza registrarti. L&apos;account verificato serve per conservare i servizi
          personali e, quando saranno disponibili, gli acquisti.
        </p>

        {hasVerifiedAccount ? (
          <div className="space-y-3">
            <p role="status">Account verificato: {user?.email}</p>
            <button type="button" className="btn" disabled={busy} onClick={() => void signOut()}>
              Esci dall&apos;account
            </button>
          </div>
        ) : isGuest && user?.email_confirmed_at ? (
          <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
            <p className="text-sm">
              Email verificata: <b>{user.email}</b>. Scegli una password per completare l&apos;account.
            </p>
            <label htmlFor="account-password">Password (almeno 8 caratteri)</label>
            <input id="account-password" className="field" type="password" autoComplete="new-password"
              minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="btn" disabled={busy || password.length < 8}>
              {busy ? "Un attimo…" : "Completa account"}
            </button>
          </form>
        ) : isGuest && pendingEmail ? (
          <div className="space-y-3">
            <p role="status">
              Verifica l&apos;indirizzo {pendingEmail} aprendo il link su questo stesso dispositivo.
              Dopo la conferma potrai scegliere la password.
            </p>
            <button type="button" className="underline" disabled={busy}
              onClick={() => void resendVerificationEmail()}>
              {busy ? "Invio in corso…" : "Invia un nuovo link di verifica"}
            </button>
            <button type="button" className="underline" aria-pressed={mode === "sign-in"}
              onClick={() => { setMode("sign-in"); setError(""); setNotice(""); }}>
              Accedi con un account esistente
            </button>
            {mode === "sign-in" && (
              <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
                <p className="text-sm text-nf-gray">
                  Accedendo a un account esistente, la sessione ospite corrente verrà sostituita.
                </p>
                <label htmlFor="account-login-email">Email account</label>
                <input id="account-login-email" className="field" type="email" autoComplete="email"
                  required value={email} onChange={(event) => setEmail(event.target.value)} />
                <label htmlFor="account-login-password">Password</label>
                <input id="account-login-password" className="field" type="password"
                  autoComplete="current-password" required value={password}
                  onChange={(event) => setPassword(event.target.value)} />
                <button className="btn" disabled={busy || !email.trim() || !password}>
                  {busy ? "Un attimo…" : "Accedi"}
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            <div className="flex gap-4 text-sm">
              <button type="button" className="underline" aria-pressed={mode === "register"}
                onClick={() => { setMode("register"); setError(""); setNotice(""); }}>
                Crea account
              </button>
              <button type="button" className="underline" aria-pressed={mode === "sign-in"}
                onClick={() => { setMode("sign-in"); setError(""); setNotice(""); }}>
                Accedi
              </button>
            </div>
            <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
              <label htmlFor="account-email">Email</label>
              <input id="account-email" className="field" type="email" autoComplete="email"
                required value={email} onChange={(event) => setEmail(event.target.value)} />
              {mode === "register" ? (
                <p className="text-sm text-nf-gray">Dopo la verifica email imposterai la password.</p>
              ) : (
                <>
                  <label htmlFor="account-password">Password</label>
                  <input id="account-password" className="field" type="password" autoComplete="current-password"
                    required value={password} onChange={(event) => setPassword(event.target.value)} />
                </>
              )}
              {mode === "sign-in" && isGuest && (
                <p className="text-sm text-nf-gray">
                  Accedendo a un account esistente, la sessione ospite corrente verrà sostituita.
                  Per conservare questa identità, crea un account da ospite.
                </p>
              )}
              <button className="btn" disabled={busy || !email.trim() || (mode === "sign-in" && !password)}>
                {busy ? "Un attimo…" : mode === "register" ? "Invia email di verifica" : "Accedi"}
              </button>
            </form>
          </>
        )}

        {notice && <p role="status" className="text-sm">{notice}</p>}
        {error && <p role="alert" className="text-sm text-nf-red">{error}</p>}
      </div>
    </details>
  );
}
