import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Languages, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  assessSection,
  LANDING_TRANSLATION_SECTIONS,
  type LandingTranslationSectionId,
  type TranslationPayload,
} from "@/lib/landingTranslation";
import {
  fetchLandingTranslations,
  LANDING_TRANSLATIONS_QUERY_KEY,
  translateLandingSection,
} from "@/lib/landingTranslationApi";
import { cn } from "@/lib/utils";
import { useLpLandingContent } from "../../LpLandingContentContext";

function sectionContent(
  id: LandingTranslationSectionId,
  content: ReturnType<typeof useLpLandingContent>,
): unknown {
  switch (id) {
    case "header":
      return content.header;
    case "hero":
      return content.hero;
    case "mot-du-president":
      return content.motDuPresident;
    case "a-propos-du-remess":
      return content.aProposRemess;
    case "remess-en-chiffres":
      return content.remessEnChiffres;
    case "equipe-remess":
      return content.equipeRemess;
    case "equipe":
      return content.equipe;
    case "nos-membres":
      return content.nosMembres;
    case "nos-partenaires":
      return content.nosPartenaires;
    case "galerie":
      return content.galerie;
    case "contacter-nous":
      return content.contacterNous;
    case "footer":
      return content.footer;
    default:
      return null;
  }
}

export default function TraducteurPage() {
  const content = useLpLandingContent();
  const queryClient = useQueryClient();
  const [runningId, setRunningId] = useState<LandingTranslationSectionId | "all" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const translations = useQuery({
    queryKey: LANDING_TRANSLATIONS_QUERY_KEY,
    queryFn: fetchLandingTranslations,
    enabled: content.lpLandingReady,
  });

  const storedBySection = useMemo(() => {
    const map = new Map<string, TranslationPayload>();
    for (const row of translations.data ?? []) map.set(row.section, row.payload);
    return map;
  }, [translations.data]);

  const rows = LANDING_TRANSLATION_SECTIONS.map((section) => {
    const status = assessSection(sectionContent(section.id, content), storedBySection.get(section.id) ?? null);
    return { ...section, status };
  });
  const pendingCount = rows.reduce((sum, row) => sum + row.status.pending, 0);

  const translateOne = async (id: LandingTranslationSectionId) => {
    if (content.lpLandingLoadError) {
      setError(content.lpLandingLoadError);
      return;
    }
    setError(null);
    setRunningId(id);
    try {
      const sectionContentValue = sectionContent(id, content);
      await translateLandingSection(id, sectionContentValue, storedBySection.get(id) ?? null);
      await queryClient.invalidateQueries({ queryKey: LANDING_TRANSLATIONS_QUERY_KEY });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La traduction a échoué.");
    } finally {
      setRunningId(null);
    }
  };

  const translateMissing = async () => {
    if (content.lpLandingLoadError) {
      setError(content.lpLandingLoadError);
      return;
    }
    setError(null);
    setRunningId("all");
    try {
      for (const row of rows) {
        if (row.status.pending === 0) continue;
        setRunningId(row.id);
        await translateLandingSection(
          row.id,
          sectionContent(row.id, content),
          storedBySection.get(row.id) ?? null,
        );
      }
      await queryClient.invalidateQueries({ queryKey: LANDING_TRANSLATIONS_QUERY_KEY });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "La traduction a échoué.");
      await queryClient.invalidateQueries({ queryKey: LANDING_TRANSLATIONS_QUERY_KEY });
    } finally {
      setRunningId(null);
    }
  };

  const busy = runningId !== null;

  return (
    <div className="min-h-full bg-background p-6 md:p-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-2">
            <Languages className="h-6 w-6 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">Traducteur</h1>
            <p className="text-sm text-muted-foreground">
              Traduit le texte de chaque section en arabe et l’enregistre à part. Une section en rouge a
              encore du texte manquant, ou le français a changé depuis la dernière traduction.
            </p>
          </div>
        </div>
        <Button
          type="button"
          disabled={
            busy ||
            pendingCount === 0 ||
            !content.lpLandingReady ||
            Boolean(content.lpLandingLoadError) ||
            translations.isError
          }
          onClick={() => void translateMissing()}
        >
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Traduire ce qui manque
        </Button>
      </div>

      {error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {translations.isError ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Impossible de lire les traductions enregistrées. Rechargez la page après la mise à jour de la base.
        </p>
      ) : null}

      {!content.lpLandingReady || translations.isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Chargement des sections…
        </div>
      ) : (
        <ul className="max-w-3xl divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {rows.map((row) => {
            const missing = row.status.state === "missing";
            const running = runningId === row.id || runningId === "all";
            return (
              <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={cn("font-medium", missing && "text-red-600")}>{row.label}</p>
                  <p className={cn("text-xs", missing ? "text-red-600/80" : "text-muted-foreground")}>
                    {row.status.state === "empty"
                      ? "Aucun texte à traduire"
                      : row.status.state === "ready"
                        ? "À jour"
                        : `${row.status.pending} texte${row.status.pending > 1 ? "s" : ""} non traduit${row.status.pending > 1 ? "s" : ""}`}
                  </p>
                </div>
                {missing ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || Boolean(content.lpLandingLoadError)}
                    onClick={() => void translateOne(row.id)}
                  >
                    {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Traduire
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
