const OPENAI_CHAT_URL = import.meta.env.DEV
  ? "/api/openai/chat"
  : "https://api.openai.com/v1/chat/completions";
const MODEL = "gpt-4o-mini";

export type PlanificationBrief = {
  nom: string;
  description: string;
  cadreLogique: string;
  zone: string;
  budget: string;
  periode: string;
  bailleurs: string;
};

export type GeneratedKpi = {
  nom: string;
  description: string;
  objectif: string;
  resultat_escompte: string;
  mesure: string;
  frequence: string;
};

export type GeneratedAction = {
  axe: string;
  tache: string;
  livrable: string;
  commentaire: string;
  indicateurs: string;
  sources_verification: string;
  date_debut: string | null;
  date_fin: string | null;
  kpis: GeneratedKpi[];
};

export type GeneratedPlan = {
  actions: GeneratedAction[];
};

const SYSTEM = [
  "Tu prépares le plan d'action et les KPI d'un projet Tawasol / REMESS.",
  "La DESCRIPTION est la seule source autorisée.",
  "Chaque tâche et chaque KPI doit porter sur un élément déjà écrit dans cette description.",
  "Interdit : nouvelle activité, nouveau public, nouveau lieu, nouveau partenaire, nouveau chiffre, nouvel objectif ou nouvel indicateur.",
  "Le cadre logique, la zone, le budget, la période et les bailleurs ne servent qu'à ne pas contredire le projet. N'en tire aucune action qui n'est pas déjà dans la description.",
  "Reprend le vocabulaire de la description. Si un champ n'est pas dit dans le texte, laisse-le vide.",
  "date_debut et date_fin valent null, sauf si une date précise (jour) est écrite dans la description.",
  "N'invente aucun responsable.",
  "Reste proportionné : en général 2 à 8 tâches, et 0 à 2 KPI par tâche. S'il n'y a pas d'activité concrète, renvoie {\"actions\":[]}.",
  "Réponds uniquement avec un objet JSON de la forme",
  "{\"actions\":[{\"axe\":\"\",\"tache\":\"\",\"livrable\":\"\",\"commentaire\":\"\",\"indicateurs\":\"\",\"sources_verification\":\"\",\"date_debut\":null,\"date_fin\":null,\"kpis\":[{\"nom\":\"\",\"description\":\"\",\"objectif\":\"\",\"resultat_escompte\":\"\",\"mesure\":\"\",\"frequence\":\"\"}]}]}",
].join(" ");

const STOP = new Set([
  "dans",
  "pour",
  "avec",
  "cette",
  "leurs",
  "aussi",
  "entre",
  "apres",
  "avant",
  "comme",
  "alors",
  "projet",
  "action",
  "actions",
  "mettre",
  "etre",
  "avoir",
  "plus",
  "tous",
  "toutes",
  "leur",
  "sans",
  "sous",
  "chez",
  "vers",
  "dont",
  "quoi",
  "quel",
  "quelle",
  "cette",
  "cela",
  "ainsi",
  "depuis",
]);

export function isDescriptionReady(description: string): boolean {
  const text = description.trim();
  const words = text.split(/\s+/).filter(Boolean);
  return text.length >= 20 && words.length >= 4;
}

export type DescriptionSectionInput = {
  description: string;
  cadreLogique: string;
  zonePerimetre: string;
  zoneLibre: string;
};

/** Champs de la section Description qui ne sont pas marqués optionnels. */
export function missingDescriptionSectionFields(section: DescriptionSectionInput): string[] {
  const missing: string[] = [];
  if (!isDescriptionReady(section.description)) missing.push("la description");
  if (!section.cadreLogique.trim()) missing.push("le cadre logique");
  if (!section.zonePerimetre.trim()) missing.push("la zone d'intervention");
  if (!section.zoneLibre.trim()) missing.push("la précision de la zone");
  return missing;
}

export function isDescriptionSectionReady(section: DescriptionSectionInput): boolean {
  return missingDescriptionSectionFields(section).length === 0;
}

export function descriptionSectionHint(missing: string[]): string {
  if (missing.length === 0) {
    return "Générer le plan d'action et les KPI à partir de la description";
  }
  if (missing.length === 1) return `Complétez ${missing[0]} pour activer la génération.`;
  const last = missing[missing.length - 1];
  return `Complétez ${missing.slice(0, -1).join(", ")} et ${last} pour activer la génération.`;
}

function getApiKey(): string {
  const key = (import.meta.env.VITE_OPENAI_API_KEY ?? "").toString().trim();
  if (!key) {
    throw new Error(
      "Clé OpenAI manquante. Ajoutez VITE_OPENAI_API_KEY dans .env.local puis redémarrez l'application."
    );
  }
  return key;
}

function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function contentWords(value: string): string[] {
  return fold(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 4 && !STOP.has(word));
}

function grounded(value: string, corpus: Set<string>): string {
  const words = contentWords(value);
  if (words.length === 0) return "";
  const hits = words.filter((word) => corpus.has(word)).length;
  return hits * 2 >= words.length ? value.trim() : "";
}

function overlaps(value: string, corpus: Set<string>): boolean {
  return contentWords(value).some((word) => corpus.has(word));
}

function dateInText(value: unknown, description: string): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const iso = value.trim();
  const [year, month, day] = iso.split("-");
  const forms = [
    iso,
    `${day}/${month}/${year}`,
    `${day}-${month}-${year}`,
    `${Number(day)}/${Number(month)}/${year}`,
    `${Number(day)}-${Number(month)}-${year}`,
  ];
  return forms.some((form) => description.includes(form)) ? iso : null;
}

function emptyKpi(): GeneratedKpi {
  return {
    nom: "",
    description: "",
    objectif: "",
    resultat_escompte: "",
    mesure: "",
    frequence: "",
  };
}

function sanitizePlan(raw: unknown, description: string): GeneratedPlan {
  const corpus = new Set(contentWords(description));
  const rows = Array.isArray((raw as { actions?: unknown })?.actions)
    ? (raw as { actions: unknown[] }).actions
    : [];

  const actions: GeneratedAction[] = [];
  for (const row of rows) {
    if (actions.length >= 8 || !row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    const tache = grounded(clip(item.tache, 240), corpus);
    if (!tache || !overlaps(tache, corpus)) continue;

    const kpis: GeneratedKpi[] = [];
    const kpiRows = Array.isArray(item.kpis) ? item.kpis : [];
    for (const kpiRow of kpiRows) {
      if (kpis.length >= 2 || !kpiRow || typeof kpiRow !== "object") continue;
      const kpi = kpiRow as Record<string, unknown>;
      const nom = clip(kpi.nom, 120);
      const kpiDescription = clip(kpi.description, 320);
      const readable = `${nom} ${kpiDescription}`.trim();
      if (!readable || !overlaps(readable, corpus)) continue;
      const next: GeneratedKpi = {
        ...emptyKpi(),
        nom: grounded(nom, corpus),
        description: grounded(kpiDescription, corpus),
        objectif: grounded(clip(kpi.objectif, 200), corpus),
        resultat_escompte: grounded(clip(kpi.resultat_escompte, 240), corpus),
        mesure: grounded(clip(kpi.mesure, 160), corpus),
        frequence: grounded(clip(kpi.frequence, 80), corpus),
      };
      if (!next.nom) next.nom = next.description.slice(0, 80);
      if (!next.nom) continue;
      kpis.push(next);
    }

    actions.push({
      axe: grounded(clip(item.axe, 120), corpus),
      tache,
      livrable: grounded(clip(item.livrable, 200), corpus),
      commentaire: grounded(clip(item.commentaire, 240), corpus),
      indicateurs: grounded(clip(item.indicateurs, 200), corpus),
      sources_verification: grounded(clip(item.sources_verification, 200), corpus),
      date_debut: dateInText(item.date_debut, description),
      date_fin: dateInText(item.date_fin, description),
      kpis,
    });
  }

  return { actions };
}

function buildUserMessage(brief: PlanificationBrief): string {
  const line = (label: string, value: string) =>
    value && value !== "—" ? `${label} : ${value}` : `${label} : (non renseigné)`;

  return [
    "DESCRIPTION (seule source des tâches et des KPI) :",
    brief.description.trim(),
    "",
    "Contexte à ne pas contredire, et à ne pas utiliser pour ajouter des éléments :",
    line("Nom", brief.nom),
    line("Cadre logique", brief.cadreLogique),
    line("Zone", brief.zone),
    line("Budget", brief.budget),
    line("Période", brief.periode),
    line("Bailleurs", brief.bailleurs),
  ].join("\n");
}

function parseJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("La réponse n'est pas un plan exploitable.");
  }
}

export async function requestPlanification(brief: PlanificationBrief): Promise<GeneratedPlan> {
  const description = brief.description.trim();
  if (!isDescriptionReady(description)) {
    throw new Error("Complétez d'abord la description du projet.");
  }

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
        temperature: 0.2,
        max_tokens: 2500,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: buildUserMessage({ ...brief, description }) },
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
    throw new Error(json?.error?.message || "L'assistant n'a pas pu préparer le plan.");
  }

  const answer = json?.choices?.[0]?.message?.content ?? "";
  if (!answer.trim()) {
    throw new Error("Réponse vide de l'assistant.");
  }
  return sanitizePlan(parseJson(answer), description);
}
