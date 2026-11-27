export type TextEntry = {
  path: string;
  text: string;
};

export type TranslationPayload = {
  texts: Record<string, string>;
  sources: Record<string, string>;
};

export type SectionTranslationStatus = {
  total: number;
  pending: number;
  state: "empty" | "ready" | "missing";
};

export const LANDING_TRANSLATION_SECTIONS = [
  { id: "header", label: "Header", contentKey: "header" },
  { id: "hero", label: "Hero", contentKey: "hero" },
  { id: "mot-du-president", label: "Mot du président", contentKey: "motDuPresident" },
  { id: "a-propos-du-remess", label: "À propos du REMESS", contentKey: "aProposRemess" },
  { id: "remess-en-chiffres", label: "REMESS en chiffres", contentKey: "remessEnChiffres" },
  { id: "equipe-remess", label: "Conseil Administrative REMESS", contentKey: "equipeRemess" },
  { id: "equipe", label: "Équipe", contentKey: "equipe" },
  { id: "nos-membres", label: "Nos membres", contentKey: "nosMembres" },
  { id: "nos-partenaires", label: "Nos partenaires", contentKey: "nosPartenaires" },
  { id: "galerie", label: "Galerie", contentKey: "galerie" },
  { id: "contacter-nous", label: "Contacter nous", contentKey: "contacterNous" },
  { id: "footer", label: "Footer", contentKey: "footer" },
] as const;

export type LandingTranslationSectionId = (typeof LANDING_TRANSLATION_SECTIONS)[number]["id"];

const SKIP_KEY =
  /(?:^id$|url$|href$|email$|^phone$|^whatsapp$|latitude|longitude|^iconkey$|^key$|^type$|font$|direction$|kind$|behavior$|^color$|^from$|^to$|opacity|position[xy]$|^show[A-Z]|^slidedurationsec$|^numbervalue$|^percentage$|navinclude)/i;

function isSkippableString(value: string): boolean {
  const text = value.trim();
  if (!text) return true;
  if (/^https?:\/\//i.test(text) || /^data:/i.test(text)) return true;
  if (/^(mailto:|tel:)/i.test(text)) return true;
  if (text.startsWith("/") || text.startsWith("#")) return true;
  if (/^#[0-9a-f]{3,8}$/i.test(text)) return true;
  if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(text)) return true;
  if (/^[+#]?\d[\d\s().-]{6,}$/.test(text)) return true;
  return false;
}

function walk(value: unknown, path: string, out: TextEntry[]) {
  if (typeof value === "string") {
    if (!isSkippableString(value)) out.push({ path, text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, out));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (SKIP_KEY.test(key)) continue;
    walk(child, path ? `${path}.${key}` : key, out);
  }
}

export function collectTranslatableText(value: unknown): TextEntry[] {
  const out: TextEntry[] = [];
  walk(value, "", out);
  return out;
}

export function emptyTranslationPayload(): TranslationPayload {
  return { texts: {}, sources: {} };
}

function isStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string") out[key] = item;
  }
  return out;
}

export function normalizeTranslationPayload(value: unknown): TranslationPayload {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    texts: isStringRecord(record.texts),
    sources: isStringRecord(record.sources),
  };
}

export function fieldNeedsTranslation(entry: TextEntry, stored: TranslationPayload | null): boolean {
  if (!stored) return true;
  const arabic = stored.texts[entry.path]?.trim() ?? "";
  if (!arabic) return true;
  return stored.sources[entry.path] !== entry.text;
}

export function pendingEntries(content: unknown, stored: TranslationPayload | null): TextEntry[] {
  return collectTranslatableText(content).filter((entry) => fieldNeedsTranslation(entry, stored));
}

export function assessSection(
  content: unknown,
  stored: TranslationPayload | null,
): SectionTranslationStatus {
  const entries = collectTranslatableText(content);
  if (entries.length === 0) return { total: 0, pending: 0, state: "empty" };
  const pending = entries.filter((entry) => fieldNeedsTranslation(entry, stored)).length;
  return {
    total: entries.length,
    pending,
    state: pending === 0 ? "ready" : "missing",
  };
}

export function mergeTranslation(
  content: unknown,
  previous: TranslationPayload | null,
  translated: Record<string, string>,
): TranslationPayload {
  const entries = collectTranslatableText(content);
  const texts = { ...(previous?.texts ?? {}) };
  const sources = { ...(previous?.sources ?? {}) };
  for (const entry of entries) {
    const arabic = translated[entry.path]?.trim();
    if (!arabic) continue;
    texts[entry.path] = arabic;
    sources[entry.path] = entry.text;
  }
  const live = new Set(entries.map((entry) => entry.path));
  for (const path of Object.keys(texts)) {
    if (!live.has(path)) {
      delete texts[path];
      delete sources[path];
    }
  }
  for (const path of Object.keys(sources)) {
    if (!live.has(path)) delete sources[path];
  }
  return { texts, sources };
}

export function fingerprintEntries(entries: TextEntry[]): string {
  let hash = 2166136261;
  const serial = entries.map((entry) => `${entry.path}\u0001${entry.text}`).join("\u0002");
  for (let index = 0; index < serial.length; index += 1) {
    hash ^= serial.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function pathTokens(path: string): Array<string | number> {
  const tokens: Array<string | number> = [];
  const pattern = /([^[.\]]+)|\[(\d+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(path))) {
    if (match[1] !== undefined) tokens.push(match[1]);
    else tokens.push(Number(match[2]));
  }
  return tokens;
}

function getAtPath(value: unknown, path: string): unknown {
  let current = value;
  for (const token of pathTokens(path)) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as Record<string | number, unknown>)[token];
  }
  return current;
}

function setAtPath(value: unknown, path: string, next: string) {
  const tokens = pathTokens(path);
  if (tokens.length === 0) return;
  let current = value;
  for (let index = 0; index < tokens.length - 1; index += 1) {
    if (current == null || typeof current !== "object") return;
    current = (current as Record<string | number, unknown>)[tokens[index]];
  }
  if (current == null || typeof current !== "object") return;
  const leaf = tokens[tokens.length - 1];
  if (typeof (current as Record<string | number, unknown>)[leaf] !== "string") return;
  (current as Record<string | number, unknown>)[leaf] = next;
}

/** Replaces French strings whose saved source still matches. Stale Arabic stays unpublished. */
export function applyArabicTranslation<T>(content: T, stored: TranslationPayload | null): T {
  if (!stored) return content;
  const clone = structuredClone(content);
  for (const [path, arabic] of Object.entries(stored.texts)) {
    if (!arabic.trim()) continue;
    const current = getAtPath(clone, path);
    if (typeof current !== "string") continue;
    if (stored.sources[path] !== current) continue;
    setAtPath(clone, path, arabic);
  }
  return clone;
}

export function pendingLandingSectionIds(
  content: Record<string, unknown>,
  rows: { section: string; payload: TranslationPayload }[],
): Set<string> {
  const stored = new Map(rows.map((row) => [row.section, row.payload]));
  const pending = new Set<string>();
  for (const section of LANDING_TRANSLATION_SECTIONS) {
    if (assessSection(content[section.contentKey], stored.get(section.id) ?? null).state === "missing") {
      pending.add(section.id);
    }
  }
  return pending;
}

export function overlayResolvedLanding<T extends Record<string, unknown>>(
  content: T,
  rows: { section: string; payload: TranslationPayload }[],
): T {
  const bySection = new Map(rows.map((row) => [row.section, row.payload]));
  const next = { ...content };
  for (const section of LANDING_TRANSLATION_SECTIONS) {
    const stored = bySection.get(section.id);
    if (!stored) continue;
    next[section.contentKey] = applyArabicTranslation(content[section.contentKey], stored);
  }
  return next;
}
