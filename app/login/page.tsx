"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Login() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function signUp() {
  if (busy) return;
  setBusy(true);
  setMsg("");
  const { error } = await supabase.auth.signUp({ email, password });
  setBusy(false);
  if (error) return setMsg(error.message);
  router.push("/");
  router.refresh();
}

async function signIn() {
  if (busy) return;
  setBusy(true);
  setMsg("");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  setBusy(false);
  if (error) return setMsg(error.message);
  router.push("/");
  router.refresh();
}
  return (
    <main className="max-w-sm mx-auto p-4 space-y-3">
      <h1 className="text-2xl font-bold">Multi-AI login</h1>
      <input
        className="w-full border rounded p-2"
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        className="w-full border rounded p-2"
        type="password"
        placeholder="Password (6+ characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className="flex gap-2">
        <button onClick={signIn} disabled={busy} className="flex-1 p-2 rounded bg-black text-white">Sign in</button>
        <button onClick={signUp} disabled={busy} className="flex-1 p-2 rounded border">Sign up</button>
      </div>
      {msg && <p className="text-red-500 text-sm">{msg}</p>}
    </main>
  );
}