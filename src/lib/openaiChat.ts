import { supabase } from "@/lib/supabase";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ChatCompletionRequest = {
  temperature?: number;
  max_tokens?: number;
  response_format?: { type: "json_object" };
  messages: ChatMessage[];
};

export type ChatCompletionResponse = {
  error?: { message?: string };
  choices?: { message?: { content?: string } }[];
};

const DEV_PROXY_URL = "/api/openai/chat";

function messageFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as {
    error?: { message?: string } | string;
    message?: string;
    msg?: string;
  };
  if (typeof record.error === "string" && record.error.trim()) return record.error.trim();
  if (record.error && typeof record.error === "object" && record.error.message?.trim()) {
    return record.error.message.trim();
  }
  if (typeof record.message === "string" && record.message.trim()) return record.message.trim();
  if (typeof record.msg === "string" && record.msg.trim()) return record.msg.trim();
  return null;
}

async function requestViaDevProxy(body: ChatCompletionRequest): Promise<ChatCompletionResponse> {
  let res: Response;
  try {
    res = await fetch(DEV_PROXY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Impossible de joindre l'assistant. Relancez l'application locale (npm run dev) pour activer le proxy."
    );
  }

  const json = (await res.json().catch(() => null)) as ChatCompletionResponse | null;
  if (!res.ok) {
    throw new Error(messageFromPayload(json) || "L'assistant n'a pas pu traiter la demande.");
  }
  return json ?? {};
}

async function requestViaEdgeFunction(body: ChatCompletionRequest): Promise<ChatCompletionResponse> {
  let data: unknown = null;
  let error: { message?: string; context?: Response } | null = null;
  try {
    const result = await supabase.functions.invoke("openai-chat", { body });
    data = result.data;
    error = result.error;
  } catch {
    throw new Error("Impossible de joindre l'assistant. Vérifiez la connexion, puis réessayez.");
  }

  if (!error) {
    const failed = messageFromPayload(data);
    if (failed && !((data as ChatCompletionResponse | null)?.choices?.length)) {
      throw new Error(failed);
    }
    return (data as ChatCompletionResponse | null) ?? {};
  }

  let message = "";
  const context = error.context;
  if (context && typeof context.json === "function") {
    try {
      message = messageFromPayload(await context.json()) ?? "";
    } catch {
      message = "";
    }
  }
  if (!message && context && typeof context.status === "number" && context.status === 404) {
    message =
      "L'assistant n'est pas encore disponible sur le serveur. Redéployez la fonction openai-chat.";
  }
  if (!message || /non-2xx|edge function/i.test(message) || /failed to send/i.test(error.message ?? "")) {
    message = message && !/non-2xx|edge function|failed to send/i.test(message)
      ? message
      : "L'assistant n'a pas pu traiter la demande.";
  }
  throw new Error(message);
}

/** Chat completion. Dev uses the Vite proxy; production uses the openai-chat edge function. */
export async function requestOpenAIChat(
  body: ChatCompletionRequest
): Promise<ChatCompletionResponse> {
  if (import.meta.env.DEV) return requestViaDevProxy(body);
  return requestViaEdgeFunction(body);
}
