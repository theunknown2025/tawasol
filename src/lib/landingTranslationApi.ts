import { requestOpenAIChat } from "@/lib/openaiChat";
import { supabase } from "@/lib/supabase";
import {
  collectTranslatableText,
  fingerprintEntries,
  mergeTranslation,
  normalizeTranslationPayload,
  pendingEntries,
  type LandingTranslationSectionId,
  type TextEntry,
  type TranslationPayload,
} from "@/lib/landingTranslation";
import {
  upsertLpLandingAProposRemess,
  upsertLpLandingContacterNous,
  upsertLpLandingEquipe,
  upsertLpLandingEquipeRemess,
  upsertLpLandingFooter,
  upsertLpLandingGalerie,
  upsertLpLandingHeader,
  upsertLpLandingHero,
  upsertLpLandingMotDuPresident,
  upsertLpLandingNosMembres,
  upsertLpLandingNosPartenaires,
  upsertLpLandingRemessEnChiffres,
} from "@/lib/lpLandingSectionsDb";
import type {
  AProposRemessContent,
  ContacterNousContent,
  EquipeContent,
  EquipeRemessContent,
  FooterContent,
  GalerieContent,
  HeaderContent,
  HeroSectionContent,
  MotDuPresidentContent,
  NosMembresContent,
  NosPartenairesContent,
  RemessEnChiffresContent,
} from "@/pages/super-admin/LP_Manager/types";

export const LANDING_TRANSLATIONS_QUERY_KEY = ["lp-landing-translations"] as const;

const BATCH_SIZE = 20;

export type LandingTranslationRow = {
  section: string;
  payload: TranslationPayload;
  sourceHash: string;
  updatedAt: string | null;
};

type TranslationRowRecord = {
  section: string;
  payload: unknown;
  source_hash: string | null;
  updated_at: string | null;
};

function cleanModelText(raw: string): string {
  return raw.trim().replace(/^```[\w-]*\s*/, "").replace(/\s*```$/, "").trim();
}

export function parseArabicTranslationObject(raw: string): Record<string, string> {
  const cleaned = cleanModelText(raw);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < start) {
    throw new Error("Réponse illisible de l'assistant.");
  }
  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Réponse illisible de l'assistant.");
  }
  const record = parsed as Record<string, unknown>;
  const nested = record.translations ?? record.texts;
  const source =
    nested && typeof nested === "object" && !Array.isArray(nested)
      ? (nested as Record<string, unknown>)
      : record;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string" && value.trim()) out[key] = value.trim();
  }
  return out;
}

async function requestArabicTranslations(entries: TextEntry[]): Promise<Record<string, string>> {
  const input = Object.fromEntries(entries.map((entry) => [entry.path, entry.text]));
  const json = await requestOpenAIChat({
    usage_source: "traduction",
    temperature: 0.2,
    max_tokens: 4000,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: [
          "Tu traduis le contenu public du site REMESS, du français vers l'arabe standard.",
          "Tu reçois un objet JSON dont les clés sont des chemins et les valeurs le texte français.",
          "Réponds uniquement avec un objet JSON des mêmes clés et des traductions arabes.",
          "Conserve les noms propres, le sigle REMESS, les dates et les chiffres.",
          "N'ajoute aucune clé et aucun commentaire.",
        ].join(" "),
      },
      { role: "user", content: JSON.stringify(input) },
    ],
  });
  const answer = json.choices?.[0]?.message?.content ?? "";
  if (!answer.trim()) throw new Error("Réponse vide de l'assistant.");
  const translated = parseArabicTranslationObject(answer);
  const accepted: Record<string, string> = {};
  for (const entry of entries) {
    const arabic = translated[entry.path]?.trim();
    if (arabic) accepted[entry.path] = arabic;
  }
  return accepted;
}

function mapRow(row: TranslationRowRecord): LandingTranslationRow {
  return {
    section: row.section,
    payload: normalizeTranslationPayload(row.payload),
    sourceHash: row.source_hash ?? "",
    updatedAt: row.updated_at,
  };
}

export async function fetchLandingTranslations(): Promise<LandingTranslationRow[]> {
  const { data, error } = await supabase
    .from("lp_landing_translations")
    .select("section, payload, source_hash, updated_at")
    .eq("locale", "ar");
  if (error) throw error;
  return ((data ?? []) as TranslationRowRecord[]).map(mapRow);
}

export async function fetchLandingTranslation(
  section: LandingTranslationSectionId,
): Promise<LandingTranslationRow | null> {
  const { data, error } = await supabase
    .from("lp_landing_translations")
    .select("section, payload, source_hash, updated_at")
    .eq("section", section)
    .eq("locale", "ar")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return mapRow(data as TranslationRowRecord);
}

async function saveLandingTranslation(
  section: LandingTranslationSectionId,
  payload: TranslationPayload,
  sourceHash: string,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase.from("lp_landing_translations").upsert(
    {
      section,
      locale: "ar",
      payload,
      source_hash: sourceHash,
      updated_by: user?.id ?? null,
    },
    { onConflict: "section,locale" },
  );
  if (error) throw error;
}

async function persistFrenchSection(
  section: LandingTranslationSectionId,
  content: unknown,
): Promise<void> {
  switch (section) {
    case "header":
      return upsertLpLandingHeader(content as HeaderContent);
    case "hero":
      return upsertLpLandingHero(content as HeroSectionContent);
    case "mot-du-president":
      return upsertLpLandingMotDuPresident(content as MotDuPresidentContent);
    case "a-propos-du-remess":
      return upsertLpLandingAProposRemess(content as AProposRemessContent);
    case "remess-en-chiffres":
      return upsertLpLandingRemessEnChiffres(content as RemessEnChiffresContent);
    case "equipe-remess":
      return upsertLpLandingEquipeRemess(content as EquipeRemessContent);
    case "equipe":
      return upsertLpLandingEquipe(content as EquipeContent);
    case "nos-membres":
      return upsertLpLandingNosMembres(content as NosMembresContent);
    case "nos-partenaires":
      return upsertLpLandingNosPartenaires(content as NosPartenairesContent);
    case "galerie":
      return upsertLpLandingGalerie(content as GalerieContent);
    case "contacter-nous":
      return upsertLpLandingContacterNous(content as ContacterNousContent);
    case "footer":
      return upsertLpLandingFooter(content as FooterContent);
    default:
      return;
  }
}

/** Saves the French section, translates only missing or outdated sentences, and keeps reviewed Arabic. */
export async function translateLandingSection(
  section: LandingTranslationSectionId,
  content: unknown,
  previous: TranslationPayload | null,
): Promise<TranslationPayload> {
  await persistFrenchSection(section, content);
  let payload = previous ?? { texts: {}, sources: {} };
  let pending = pendingEntries(content, payload);
  while (pending.length > 0) {
    const batch = pending.slice(0, BATCH_SIZE);
    const translated = await requestArabicTranslations(batch);
    if (batch.every((entry) => !translated[entry.path])) {
      throw new Error("L'assistant n'a renvoyé aucune traduction pour cette section.");
    }
    const before = pending.length;
    payload = mergeTranslation(content, payload, translated);
    pending = pendingEntries(content, payload);
    if (pending.length >= before) {
      throw new Error("Certaines phrases n'ont pas pu être traduites. Réessayez cette section.");
    }
  }
  await saveLandingTranslation(section, payload, fingerprintEntries(collectTranslatableText(content)));
  return payload;
}
