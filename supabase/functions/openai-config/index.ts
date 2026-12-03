/**
 * Teste la clé OpenAI enregistrée et interroge la consommation du compte.
 * La clé ne quitte jamais le serveur.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const USAGE_ENDPOINTS = [
  "completions",
  "embeddings",
  "images",
  "audio_speeches",
  "audio_transcriptions",
  "moderations",
];

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as { error?: { message?: string } | string; message?: string };
  if (typeof record.error === "string" && record.error.trim()) return record.error.trim();
  if (record.error && typeof record.error === "object" && record.error.message) return record.error.message;
  if (typeof record.message === "string" && record.message.trim()) return record.message.trim();
  return fallback;
}

async function openaiGet(apiKey: string, path: string) {
  const response = await fetch(`https://api.openai.com${path}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = null;
  }
  return { status: response.status, payload };
}

type Bucket = {
  start_time?: number;
  results?: Record<string, unknown>[];
};

async function fetchPages(apiKey: string, path: string) {
  const buckets: Bucket[] = [];
  let page = "";
  let status = 0;
  let failure: string | null = null;

  for (let i = 0; i < 8; i++) {
    const url = page ? `${path}&page=${encodeURIComponent(page)}` : path;
    const result = await openaiGet(apiKey, url);
    status = result.status;
    if (status === 401 || status === 403) {
      failure =
        "Cette clé n'a pas les droits administrateur OpenAI. La consommation officielle du compte reste masquée. Les appels partis de Tawasol sont affichés plus haut.";
      break;
    }
    if (status >= 400) {
      failure = errorMessage(result.payload, `OpenAI a répondu ${status} pour la consommation.`);
      break;
    }
    const record = (result.payload ?? {}) as {
      data?: Bucket[];
      has_more?: boolean;
      next_page?: string | null;
    };
    buckets.push(...(record.data ?? []));
    if (!record.has_more || !record.next_page) break;
    page = record.next_page;
  }

  return { status, failure, buckets };
}

function dayFromUnix(value: number) {
  return new Date(value * 1000).toISOString().slice(0, 10);
}

function amountOf(result: Record<string, unknown>) {
  const amount = result.amount;
  if (typeof amount === "number" && Number.isFinite(amount)) return amount;
  if (amount && typeof amount === "object") {
    const value = (amount as { value?: unknown }).value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Méthode non autorisée." });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Connexion requise." });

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
  if (userErr || !user) return json(401, { error: "Session expirée. Reconnectez-vous." });

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: profile } = await admin
    .from("profiles")
    .select("role, is_active, configuration_access")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !profile ||
    profile.is_active === false ||
    profile.role !== "super_admin" ||
    profile.configuration_access !== true
  ) {
    return json(403, { error: "Accès Configuration requis." });
  }

  let body: { action?: unknown; days?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Requête invalide." });
  }

  const { data: secret } = await admin
    .from("platform_openai_secret")
    .select("api_key, key_last4")
    .eq("id", 1)
    .maybeSingle();
  const apiKey = String(secret?.api_key ?? "").trim();
  const last4 = secret?.key_last4 ? String(secret.key_last4) : null;

  if (body.action === "test") {
    if (!apiKey) {
      return json(400, { error: "Aucune clé enregistrée. Collez une clé puis enregistrez-la." });
    }
    const started = Date.now();
    try {
      const models = await openaiGet(apiKey, "/v1/models");
      const modelIds = Array.isArray((models.payload as { data?: { id?: string }[] } | null)?.data)
        ? ((models.payload as { data: { id?: string }[] }).data
            .map((item) => item.id)
            .filter((id): id is string => typeof id === "string"))
        : [];
      if (models.status === 401) {
        return json(200, {
          ok: false,
          message: "OpenAI refuse cette clé. Vérifiez que vous avez collé la clé complète, puis enregistrez-la à nouveau.",
          last4,
          latency_ms: Date.now() - started,
          models_status: models.status,
          models_count: 0,
          has_gpt_4o_mini: false,
          sample_models: [],
          chat_status: null,
          chat_reply: null,
          chat_usage: null,
        });
      }
      if (models.status >= 400) {
        return json(200, {
          ok: false,
          message: errorMessage(models.payload, `La liste des modèles a répondu ${models.status}.`),
          last4,
          latency_ms: Date.now() - started,
          models_status: models.status,
          models_count: 0,
          has_gpt_4o_mini: false,
          sample_models: [],
          chat_status: null,
          chat_reply: null,
          chat_usage: null,
        });
      }

      const chatResponse = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0,
          max_tokens: 8,
          messages: [{ role: "user", content: "Réponds uniquement par le mot OK." }],
        }),
      });
      const chatText = await chatResponse.text();
      let chatJson: {
        model?: string;
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
        error?: { message?: string };
      } | null = null;
      try {
        chatJson = JSON.parse(chatText);
      } catch {
        chatJson = null;
      }
      const promptTokens = Number(chatJson?.usage?.prompt_tokens ?? 0) || 0;
      const completionTokens = Number(chatJson?.usage?.completion_tokens ?? 0) || 0;
      const totalTokens = Number(chatJson?.usage?.total_tokens ?? promptTokens + completionTokens) || 0;
      await admin.from("openai_usage_events").insert({
        user_id: user.id,
        source: "test-cle",
        model: chatJson?.model ?? "gpt-4o-mini",
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
        http_status: chatResponse.status,
        ok: chatResponse.ok,
      });

      const reply = chatJson?.choices?.[0]?.message?.content?.trim() || null;
      const ok = chatResponse.ok && !!reply;
      return json(200, {
        ok,
        message: ok
          ? "La clé fonctionne. OpenAI a répondu à un appel de chat."
          : chatJson?.error?.message || `L'appel de chat a répondu ${chatResponse.status}.`,
        last4,
        latency_ms: Date.now() - started,
        models_status: models.status,
        models_count: modelIds.length,
        has_gpt_4o_mini: modelIds.some((id) => id.includes("gpt-4o-mini")),
        sample_models: modelIds.slice(0, 12),
        chat_status: chatResponse.status,
        chat_reply: reply,
        chat_usage: chatJson?.usage
          ? { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: totalTokens }
          : null,
      });
    } catch (error) {
      return json(502, {
        error: error instanceof Error ? error.message : "Impossible de joindre OpenAI.",
      });
    }
  }

  if (body.action === "usage") {
    const days = typeof body.days === "number" && Number.isFinite(body.days) ? body.days : 30;
    const { data: app, error: reportError } = await userClient.rpc("openai_usage_report", { p_days: days });
    if (reportError) return json(500, { error: reportError.message });

    const emptyOrg = {
      available: false,
      message: apiKey
        ? null
        : "Aucune clé enregistrée : la consommation du compte OpenAI ne peut pas être lue.",
      total_usd: null as number | null,
      costs_by_day: [] as { day: string; usd: number }[],
      costs_by_line: [] as { line: string; usd: number }[],
      by_endpoint: [] as {
        endpoint: string;
        model: string;
        requests: number;
        input_tokens: number;
        output_tokens: number;
      }[],
    };

    if (!apiKey) return json(200, { app, openai: emptyOrg });

    const end = Math.floor(Date.now() / 1000);
    const start = end - Math.min(Math.max(Math.floor(days), 1), 180) * 86400;
    try {
      const costs = await fetchPages(
        apiKey,
        `/v1/organization/costs?start_time=${start}&end_time=${end}&bucket_width=1d&limit=31`
      );
      const costsByDay = new Map<string, number>();
      const costsByLine = new Map<string, number>();
      if (!costs.failure) {
        for (const bucket of costs.buckets) {
          const day = typeof bucket.start_time === "number" ? dayFromUnix(bucket.start_time) : "—";
          for (const result of bucket.results ?? []) {
            const usd = amountOf(result);
            costsByDay.set(day, (costsByDay.get(day) ?? 0) + usd);
            const line = typeof result.line_item === "string" && result.line_item ? result.line_item : "Autre";
            costsByLine.set(line, (costsByLine.get(line) ?? 0) + usd);
          }
        }
      }

      const byEndpoint: OpenAiOrgRow[] = [];
      let usageFailure = costs.failure;
      if (!costs.failure) {
        for (const endpoint of USAGE_ENDPOINTS) {
          const page = await fetchPages(
            apiKey,
            `/v1/organization/usage/${endpoint}?start_time=${start}&end_time=${end}&bucket_width=1d&limit=31&group_by=model`
          );
          if (page.status === 404 || page.status === 400) continue;
          if (page.failure) {
            if ((page.status === 401 || page.status === 403) && endpoint === "completions") {
              usageFailure = page.failure;
            }
            continue;
          }
          const grouped = new Map<string, { requests: number; input_tokens: number; output_tokens: number }>();
          for (const bucket of page.buckets) {
            for (const result of bucket.results ?? []) {
              const model = typeof result.model === "string" && result.model ? result.model : "inconnu";
              const current = grouped.get(model) ?? { requests: 0, input_tokens: 0, output_tokens: 0 };
              current.requests += Number(result.num_model_requests ?? result.requests ?? 0) || 0;
              current.input_tokens += Number(result.input_tokens ?? result.input_text_tokens ?? 0) || 0;
              current.output_tokens += Number(result.output_tokens ?? result.output_text_tokens ?? 0) || 0;
              if (endpoint === "images") {
                current.requests += Number(result.images ?? result.num_images ?? 0) || 0;
              }
              grouped.set(model, current);
            }
          }
          for (const [model, totals] of grouped) {
            if (totals.requests === 0 && totals.input_tokens === 0 && totals.output_tokens === 0) continue;
            byEndpoint.push({ endpoint, model, ...totals });
          }
        }
      }

      const total = [...costsByDay.values()].reduce((sum, value) => sum + value, 0);
      return json(200, {
        app,
        openai: {
          available: !costs.failure,
          message: usageFailure,
          total_usd: costs.failure ? null : total,
          costs_by_day: [...costsByDay.entries()]
            .map(([day, usd]) => ({ day, usd }))
            .sort((a, b) => a.day.localeCompare(b.day)),
          costs_by_line: [...costsByLine.entries()]
            .map(([line, usd]) => ({ line, usd }))
            .sort((a, b) => b.usd - a.usd),
          by_endpoint: byEndpoint.sort((a, b) => b.input_tokens + b.output_tokens - (a.input_tokens + a.output_tokens)),
        },
      });
    } catch (error) {
      return json(200, {
        app,
        openai: {
          ...emptyOrg,
          message: error instanceof Error ? error.message : "Impossible de lire la consommation OpenAI.",
        },
      });
    }
  }

  return json(400, { error: "Action inconnue." });
});

type OpenAiOrgRow = {
  endpoint: string;
  model: string;
  requests: number;
  input_tokens: number;
  output_tokens: number;
};
