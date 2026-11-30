import { createContext, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { api, setAdminToken } from "../services/api";
import { Icon } from "./icons";

export const AdminAccess = createContext(false);
export const useAdmin = () => useContext(AdminAccess);

export function AccessControl({ admin, change }: { admin: boolean; change: (value: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    let timer: number;
    async function refresh() {
      try {
        const session = await api.session();
        if (current) change(session.role === "admin");
      } catch {
        if (current) change(false);
      }
      if (current) timer = window.setTimeout(refresh, 60000);
    }
    void refresh();
    const onExpired = () => change(false);
    window.addEventListener("netpulse-session-ended", onExpired);
    return () => {
      current = false;
      window.clearTimeout(timer);
      window.removeEventListener("netpulse-session-ended", onExpired);
    };
  }, [change, admin]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      if (admin) {
        await api.logout();
        setAdminToken(null);
        change(false);
      } else {
        const result = await api.login(String(new FormData(form).get("password")));
        setAdminToken(result.token);
        change(true);
      }
      form.reset();
      dialog.current?.close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update access.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className="btn-secondary" type="button" onClick={() => { setError(""); dialog.current?.showModal(); }}>
      <Icon name="security" className="h-4 w-4" />{admin ? "Sign out" : "Admin sign in"}
    </button>
    <dialog ref={dialog} className="access-dialog" aria-labelledby="access-title" onClose={() => dialog.current?.querySelector("form")?.reset()}>
      <form onSubmit={submit} className="space-y-5">
        <h2 id="access-title" className="text-xl font-semibold">{admin ? "Sign out of admin access?" : "Administrator sign in"}</h2>
        <p className="text-sm text-slate-600">{admin ? "You can continue viewing network records." : "Enter the administrator password to run checks, manage monitoring, and generate reports."}</p>
        {!admin && <label className="block text-sm font-medium">Password<input name="password" type="password" required autoComplete="current-password" autoFocus className="field mt-2" /></label>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Please wait…" : admin ? "Sign out" : "Sign in"}</button>
        </div>
      </form>
    </dialog>
  </>;
}
