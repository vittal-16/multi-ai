import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdmin } from "@supabase/supabase-js";

const LIMIT = 10000;
const MAX_OUT = 1500;

const MODELS = {
  gemini: google("gemini-3.8-flash"),
  llama: groq("openai/gpt-oss-20b"),
} as const;

// Admin client: only used on the server, to save usage rows
const admin = createAdmin(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });

  const { model, messages } = await req.json();
  if (!(model in MODELS) || !Array.isArray(messages)) {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  // 1. How much has this user already used on this model?
  const { data: rows, error: readError } = await supabase
    .from("usage")
    .select("total_tokens")
    .eq("model", model);
  if (readError) return Response.json({ error: readError.message }, { status: 500 });

  const used = (rows ?? []).reduce((sum, r) => sum + r.total_tokens, 0);

  // 2. Check the budget BEFORE calling the model (rough estimate)
  const chars = messages.map((m: { content: string }) => m.content).join("").length;
  const estimate = Math.ceil(chars / 4) + MAX_OUT;
  if (used + estimate > LIMIT) {
    return Response.json({ error: "Budget finished for this model", used }, { status: 429 });
  }

  // 3. Call the model
  try {
    const result = await generateText({
      model: MODELS[model as keyof typeof MODELS],
      messages,
      maxOutputTokens: MAX_OUT,
    });

    const input = result.usage.inputTokens ?? 0;
    const output = result.usage.outputTokens ?? 0;
    const total = result.usage.totalTokens ?? input + output;

    // 4. Save the usage
    const { error: saveError } = await admin.from("usage").insert({
      user_id: user.id,
      model,
      input_tokens: input,
      output_tokens: output,
      total_tokens: total,
    });
    if (saveError) console.error("Could not save usage:", saveError.message);

    return Response.json({ text: result.text, used: used + total });
    } catch (e) {
    console.error(e);
    const raw = e instanceof Error ? e.message : "";
    const busy = /high demand|overloaded|rate limit|quota|429|503/i.test(raw);
    return Response.json(
      {
        error: busy
          ? "This model is busy right now. Please try again in a minute, or switch to the other model."
          : "Something went wrong. Please try again.",
      },
      { status: busy ? 503 : 500 }
    );
  }
}