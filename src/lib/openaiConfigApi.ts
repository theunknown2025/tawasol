import { supabase } from "@/lib/supabase";

export type OpenAiKeyStatus = {
  configured: boolean;
  last4: string | null;
  updated_at: string | null;
};

export type OpenAiTestResult = {
  ok: boolean;
  message: string;
  last4: string | null;
  latency_ms: number;
  models_status: number | null;
  models_count: number;
  has_gpt_4o_mini: boolean;
  sample_models: string[];
  chat_status: number | null;
  chat_reply: string | null;
  chat_usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  } | null;
};

export type UsageBucket = {
  source?: string;
  model?: string;
  day?: string;
  requests: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  estimated_usd?: number;
};

export type UsageEvent = {
  id: string;
  created_at: string;
  source: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  ok: boolean;
  http_status: number | null;
  email: string | null;
};

export type AppUsageReport = {
  days: number;
  since: string;
  requests: number;
  failed: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  estimated_usd: number;
  by_day: UsageBucket[];
  by_source: UsageBucket[];
  by_model: UsageBucket[];
  recent: UsageEvent[];
};

export type OpenAiOrgUsage = {
  available: boolean;
  message: string | null;
  total_usd: number | null;
  costs_by_day: { day: string; usd: number }[];
  costs_by_line: { line: string; usd: number }[];
  by_endpoint: {
    endpoint: string;
    model: string;
    requests: number;
    input_tokens: number;
    output_tokens: number;
  }[];
};

export type UsageReport = {
  app: AppUsageReport;
  openai: OpenAiOrgUsage;
};

function messageFrom(error: { message?: string } | null, fallback: string) {
  return error?.message?.trim() || fallback;
}

export async function fetchOpenAiKeyStatus(): Promise<OpenAiKeyStatus> {
  const { data, error } = await supabase.rpc("openai_key_status");
  if (error) throw new Error(messageFrom(error, "Impossible de lire l'état de la clé."));
  const row = (data ?? {}) as Partial<OpenAiKeyStatus>;
  return {
    configured: row.configured === true,
    last4: row.last4 ?? null,
    updated_at: row.updated_at ?? null,
  };
}

export async function saveOpenAiKey(apiKey: string): Promise<OpenAiKeyStatus> {
  const { data, error } = await supabase.rpc("admin_save_openai_api_key", { p_key: apiKey });
  if (error) throw new Error(messageFrom(error, "Impossible d'enregistrer la clé."));
  const row = (data ?? {}) as Partial<OpenAiKeyStatus>;
  return {
    configured: row.configured === true,
    last4: row.last4 ?? null,
    updated_at: row.updated_at ?? null,
  };
}

export async function clearOpenAiKey(): Promise<OpenAiKeyStatus> {
  const { data, error } = await supabase.rpc("admin_clear_openai_api_key");
  if (error) throw new Error(messageFrom(error, "Impossible de retirer la clé."));
  const row = (data ?? {}) as Partial<OpenAiKeyStatus>;
  return {
    configured: row.configured === true,
    last4: row.last4 ?? null,
    updated_at: row.updated_at ?? null,
  };
}

async function invokeConfig<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("openai-config", { body });
  if (error) {
    let message = error.message || "La fonction Configuration est indisponible.";
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === "function") {
      try {
        const payload = await context.json();
        if (payload && typeof payload === "object" && typeof payload.error === "string") {
          message = payload.error;
        }
      } catch {
        /* garder le message d'origine */
      }
    }
    throw new Error(message);
  }
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
    throw new Error(data.error);
  }
  return data as T;
}

export function testOpenAiKey() {
  return invokeConfig<OpenAiTestResult>({ action: "test" });
}

export function fetchOpenAiUsage(days: number) {
  return invokeConfig<UsageReport>({ action: "usage", days });
}
