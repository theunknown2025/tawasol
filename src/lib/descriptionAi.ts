const OPENAI_CHAT_URL = import.meta.env.DEV
  ? "/api/openai/chat"
  : "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";

export type DescriptionAiAction = "ameliorer" | "rectifier" | "traduire-ar" | "traduire-fr";

const PROMPTS: Record<DescriptionAiAction, { system: string; temperature: number }> = {
  ameliorer: {
    temperature: 0.5,
    system: [
      "Tu es un rédacteur pour la plateforme Tawasol / REMESS.",
      "Améliore le texte : clarté, fluidité et intérêt, avec une structure légère si le texte est long.",
      "Conserve strictement les faits, dates, lieux, noms et chiffres. N'invente rien.",
      "Garde la langue du texte source.",
      "Réponds uniquement avec le texte amélioré, sans introduction, sans titre ajouté et sans guillemets.",
    ].join(" "),
  },
  rectifier: {
    temperature: 0.1,
    system: [
      "Tu es un correcteur de français.",
      "Corrige uniquement l'orthographe, la grammaire, les accords et la ponctuation.",
      "Ne reformule pas, n'enrichis pas, ne change pas le sens ni le ton, et ne traduis pas.",
      "Si une phrase est déjà correcte, laisse-la telle quelle.",
      "Réponds uniquement avec le texte corrigé, sans commentaire.",
    ].join(" "),
  },
  "traduire-ar": {
    temperature: 0.2,
    system: [
      "Traduis le texte en arabe standard clair.",
      "Conserve les noms propres, les dates et les chiffres.",
      "Réponds uniquement avec la traduction arabe, sans le texte source et sans commentaire.",
    ].join(" "),
  },
  "traduire-fr": {
    temperature: 0.2,
    system: [
      "Traduis le texte en français clair et naturel.",
      "Conserve les noms propres, les dates et les chiffres.",
      "Réponds uniquement avec la traduction française, sans le texte source et sans commentaire.",
    ].join(" "),
  },
};

function getApiKey(): string {
  const key = (import.meta.env.VITE_OPENAI_API_KEY ?? "").toString().trim();
  if (!key) {
    throw new Error(
      "Clé OpenAI manquante. Ajoutez VITE_OPENAI_API_KEY dans .env.local puis redémarrez l'application."
    );
  }
  return key;
}

function cleanModelText(raw: string): string {
  let text = raw.trim();
  text = text.replace(/^```[\w-]*\s*/, "").replace(/\s*```$/, "").trim();
  if (
    (text.startsWith('"') && text.endsWith('"') && text.length > 1) ||
    (text.startsWith("«") && text.endsWith("»") && text.length > 1)
  ) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

export function appendDescriptionTranslation(
  original: string,
  translation: string,
  lang: "ar" | "fr"
): string {
  const heading = lang === "ar" ? "Traduction (arabe)" : "Traduction (français)";
  const base = original.trimEnd();
  const translated = translation.trim();
  if (!base) return `${heading}\n${translated}`;
  return `${base}\n\n${heading}\n${translated}`;
}

export async function requestDescriptionAi(
  source: string,
  action: DescriptionAiAction
): Promise<string> {
  const text = source.trim();
  if (!text) {
    throw new Error("Écrivez d'abord une description.");
  }

  const { system, temperature } = PROMPTS[action];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!import.meta.env.DEV) {
    headers.Authorization = `Bearer ${getApiKey()}`;
  }

  let res: Response;
  try {
    res = await fetch(OPENAI_CHAT_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: MODEL,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: text },
        ],
      }),
    });
  } catch {
    throw new Error(
      "Impossible de joindre l'assistant. La requête vers OpenAI a été bloquée par le navigateur."
    );
  }

  const json = (await res.json().catch(() => null)) as {
    error?: { message?: string };
    choices?: { message?: { content?: string } }[];
  } | null;
  if (!res.ok) {
    throw new Error(json?.error?.message || "L'assistant n'a pas pu traiter le texte.");
  }

  const answer = cleanModelText(json.choices?.[0]?.message?.content ?? "");
  if (!answer) {
    throw new Error("Réponse vide de l'assistant.");
  }
  return answer;
}
