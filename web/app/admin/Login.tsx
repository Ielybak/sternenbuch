"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function Login() {
  const [state, action, pending] = useActionState(login, null as { error?: string } | null);
  return (
    <form action={action} className="adm-login">
      <h1>Pilotage</h1>
      <p>Tableau de bord privé de Lenas Sternenbuch.</p>
      <input type="password" name="password" placeholder="Mot de passe" autoComplete="current-password" required autoFocus />
      <button className="adm-btn" disabled={pending}>{pending ? "…" : "Entrer"}</button>
      {state?.error && <p className="adm-err">{state.error}</p>}
    </form>
  );
}
