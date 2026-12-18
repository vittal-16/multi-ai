"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const LIMIT = 10000;
const NAMES = { gemini: "Gemini", llama: "Llama (Groq)" } as const;
type ModelKey = keyof typeof NAMES;
type Msg = { role: "user" | "assistant"; content: string };

export default function Home() {
  const router = useRouter();
  const [model, setModel] = useState<ModelKey>("gemini");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [used, setUsed] = useState<Record<ModelKey, number>>({ gemini: 0, llama: 0 });

  // Load saved usage; send to login if not signed in
  useEffect(() => {
    fetch("/api/usage").then(async (res) => {
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setUsed({ gemini: data.gemini ?? 0, llama: data.llama ?? 0 });
    });
  }, [router]);

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function send() {
    if (!input.trim() || loading) return;
    const next = [...messages, { role: "user" as const, content: input }];
    setMessages(next);
    setInput("");
    setLoading(true);

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: next }),
    });
    const data = await res.json();
    setLoading(false);

    if (res.status === 401) {
      router.push("/login");
      return;
    }
    if (!res.ok) {
      if (typeof data.used === "number") setUsed((u) => ({ ...u, [model]: data.used }));
      setMessages([...next, { role: "assistant", content: "Error: " + data.error }]);
      return;
    }
    setMessages([...next, { role: "assistant", content: data.text }]);
    setUsed((u) => ({ ...u, [model]: data.used }));
  }

  return (
    <main className="max-w-2xl mx-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Multi-AI</h1>
        <div className="flex gap-3 text-sm">
          <button onClick={() => setMessages([])} className="underline">New chat</button>
          <button onClick={signOut} className="underline">Sign out</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(NAMES) as ModelKey[]).map((k) => (
          <button
            key={k}
            onClick={() => setModel(k)}
            className={`p-2 rounded border text-sm ${model === k ? "bg-black text-white" : ""}`}
          >
            {NAMES[k]}
            <div>{used[k]} / {LIMIT}</div>
          </button>
        ))}
      </div>

      <div className="space-y-2 min-h-64">
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <span className="inline-block bg-gray-100 text-black rounded p-2 whitespace-pre-wrap">
              {m.content}
            </span>
          </div>
        ))}
        {loading && <p>Thinking...</p>}
      </div>

      <div className="flex gap-2">
        <input
          className="flex-1 border rounded p-2"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={`Message ${NAMES[model]}...`}
        />
        <button onClick={send} className="px-4 rounded bg-black text-white">Send</button>
      </div>
    </main>
  );
}