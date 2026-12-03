/**
 * Server-side OpenAI chat proxy.
 * The browser must not call api.openai.com (CORS) and must not see the API key.
 *
 * Key: platform_openai_secret (Configuration), then secret OPENAI_API_KEY.
 * Body: { temperature?, max_tokens?, response_format?: { type: "json_object" }, messages }
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";
const ALLOWED_ROLES = new Set(["super_admin", "admin", "member"]);

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

type IncomingMessage = { role?: unknown; content?: unknown };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json(405, { error: { message: "Méthode non autorisée." } });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json(401, { error: { message: "Connexion requise pour utiliser l'assistant." } });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user) {
    return json(401, { error: { message: "Session expirée. Reconnectez-vous, puis réessayez." } });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: profile } = await admin
    .from("profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!profile || profile.is_active === false || !ALLOWED_ROLES.has(String(profile.role))) {
    return json(403, { error: { message: "Votre compte ne peut pas utiliser l'assistant." } });
  }

  const { data: secretRow } = await admin
    .from("platform_openai_secret")
    .select("api_key")
    .eq("id", 1)
    .maybeSingle();
  const apiKey = String(secretRow?.api_key ?? Deno.env.get("OPENAI_API_KEY") ?? "").trim();
  if (!apiKey) {
    return json(500, {
      error: {
        message:
          "Clé OpenAI absente. Un Super Admin avec l'accès Configuration peut l'enregistrer, ou ajoutez le secret OPENAI_API_KEY.",
      },
    });
  }

  let body: {
    temperature?: unknown;
    max_tokens?: unknown;
    response_format?: unknown;
    messages?: unknown;
    usage_source?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: { message: "Requête invalide." } });
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : null;
  if (!rawMessages || rawMessages.length === 0 || rawMessages.length > 40) {
    return json(400, { error: { message: "Messages invalides." } });
  }

  const messages: { role: string; content: string }[] = [];
  for (const item of rawMessages) {
    const msg = item as IncomingMessage;
    const role = msg.role;
    const content = typeof msg.content === "string" ? msg.content : "";
    if (role !== "system" && role !== "user" && role !== "assistant") {
      return json(400, { error: { message: "Rôle de message non autorisé." } });
    }
    if (!content.trim() || content.length > 24000) {
      return json(400, { error: { message: "Un message est vide ou trop long." } });
    }
    messages.push({ role, content });
  }

  const temperature =
    typeof body.temperature === "number" && Number.isFinite(body.temperature) && body.temperature >= 0 && body.temperature <= 2
      ? body.temperature
      : 0.3;
  const maxTokens =
    typeof body.max_tokens === "number" && Number.isFinite(body.max_tokens) && body.max_tokens > 0
      ? Math.min(Math.floor(body.max_tokens), 4000)
      : undefined;
  const wantsJson =
    !!body.response_format &&
    typeof body.response_format === "object" &&
    (body.response_format as { type?: unknown }).type === "json_object";
  const rawSource = typeof body.usage_source === "string" ? body.usage_source.trim().toLowerCase() : "";
  const usageSource = /^[a-z0-9-]{1,40}$/.test(rawSource) ? rawSource : "autre";

  try {
    const upstream = await fetch(OPENAI_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature,
        messages,
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        ...(wantsJson ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    const text = await upstream.text();
    let parsed: {
      model?: string;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    } | null = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const promptTokens = Number(parsed?.usage?.prompt_tokens ?? 0) || 0;
    const completionTokens = Number(parsed?.usage?.completion_tokens ?? 0) || 0;
    const totalTokens = Number(parsed?.usage?.total_tokens ?? promptTokens + completionTokens) || 0;
    const { error: logError } = await admin.from("openai_usage_events").insert({
      user_id: user.id,
      source: usageSource,
      model: typeof parsed?.model === "string" ? parsed.model : MODEL,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      http_status: upstream.status,
      ok: upstream.ok,
    });
    if (logError) console.error("openai usage log:", logError.message);

    if (upstream.status === 401) {
      return json(401, {
        error: {
          message:
            "La clé OpenAI est refusée. Remplacez-la dans Configuration, ou le secret OPENAI_API_KEY.",
        },
      });
    }
    return new Response(text, {
      status: upstream.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return json(502, {
      error: {
        message: error instanceof Error ? error.message : "Impossible de joindre OpenAI.",
      },
    });
  }
});
