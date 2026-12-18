import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  // The row-level security rule means this only returns this user's rows
  const { data, error } = await supabase.from("usage").select("model, total_tokens");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const totals: Record<string, number> = { gemini: 0, llama: 0 };
  for (const row of data ?? []) {
    totals[row.model] = (totals[row.model] ?? 0) + row.total_tokens;
  }
  return Response.json(totals);
}