import { useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  requestPlanification,
  type GeneratedAction,
  type GeneratedKpi,
  type GeneratedPlan,
  type PlanificationBrief,
} from "@/lib/planificationAi";
import type { ProjetKpi, ProjetPlanItem } from "@/types/projet";

type Props = {
  brief: PlanificationBrief;
  ready: boolean;
  onApply: (actions: ProjetPlanItem[], looseKpis: ProjetKpi[]) => void;
  children: (api: { open: () => void; ready: boolean }) => ReactNode;
};

const EMPTY_PLAN_ITEM: ProjetPlanItem = {
  axe: "",
  tache: "",
  responsable_id: null,
  contributeur_ids: [],
  date_debut: null,
  date_fin: null,
  livrable: "",
  commentaire: "",
  statut: "non_entamee",
  taux_avancement: 0,
  indicateurs: "",
  sources_verification: "",
  documents: [],
  pending_files: [],
  kpis: [],
};

function toKpi(kpi: GeneratedKpi): ProjetKpi {
  return {
    nom: kpi.nom,
    description: kpi.description,
    objectif: kpi.objectif,
    resultat_escompte: kpi.resultat_escompte,
    mesure: kpi.mesure,
    frequence: kpi.frequence,
  };
}

function toPlanItem(action: GeneratedAction): ProjetPlanItem {
  return {
    ...EMPTY_PLAN_ITEM,
    axe: action.axe,
    tache: action.tache,
    livrable: action.livrable,
    commentaire: action.commentaire,
    indicateurs: action.indicateurs,
    sources_verification: action.sources_verification,
    date_debut: action.date_debut,
    date_fin: action.date_fin,
    contributeur_ids: [],
    documents: [],
    pending_files: [],
    kpis: action.kpis.map(toKpi),
  };
}

function clusterByAxe(items: ProjetPlanItem[]): ProjetPlanItem[] {
  const order: string[] = [];
  const groups = new Map<string, ProjetPlanItem[]>();
  for (const item of items) {
    const key = item.axe.trim();
    if (!groups.has(key)) {
      order.push(key);
      groups.set(key, []);
    }
    groups.get(key)!.push(item);
  }
  return order.flatMap((key) => groups.get(key) ?? []);
}

function checkedState(flags: boolean[]): boolean | "indeterminate" {
  if (flags.length === 0) return false;
  const selected = flags.filter(Boolean).length;
  if (selected === 0) return false;
  if (selected === flags.length) return true;
  return "indeterminate";
}

function detailLine(parts: string[]): string {
  return parts.map((part) => part.trim()).filter(Boolean).join(" · ");
}

function applyLabel(actions: number, kpis: number): string {
  const parts: string[] = [];
  if (actions > 0) parts.push(`${actions} action${actions > 1 ? "s" : ""}`);
  if (kpis > 0) parts.push(`${kpis} KPI${kpis > 1 ? "s" : ""}`);
  return `Ajouter ${parts.join(" et ")}`;
}

const ACTIVE_TITLE = "Générer le plan d'action et les KPI à partir de la description";
const INACTIVE_TITLE =
  "Complétez la description, le cadre logique et la zone pour activer la génération.";

export function PlanificationAiButton({
  onClick,
  disabled = false,
  title,
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  const hint = title ?? (disabled ? INACTIVE_TITLE : ACTIVE_TITLE);
  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={disabled}
      className="h-8 w-8 text-violet-600 hover:bg-violet-500/10 hover:text-violet-700 disabled:text-muted-foreground"
      aria-label="Générer le plan d'action et les KPI"
      title={hint}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disabled) return;
        onClick();
      }}
    >
      <Sparkles className="h-4 w-4" />
    </Button>
  );

  if (!disabled) return button;
  return (
    <span className="inline-flex cursor-not-allowed" title={hint}>
      {button}
    </span>
  );
}

export function AiPlanificationAssist({ brief, ready, onApply, children }: Props) {
  const requestId = useRef(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<GeneratedPlan | null>(null);
  const [actionOn, setActionOn] = useState<boolean[]>([]);
  const [kpiOn, setKpiOn] = useState<boolean[][]>([]);
  const signature = JSON.stringify(brief);

  useEffect(() => {
    requestId.current += 1;
    setProposal(null);
    setError(null);
    setLoading(false);
    setActionOn([]);
    setKpiOn([]);
  }, [signature]);

  const selectAll = (plan: GeneratedPlan) => {
    setActionOn(plan.actions.map(() => true));
    setKpiOn(plan.actions.map((action) => action.kpis.map(() => true)));
  };

  const start = () => {
    const id = ++requestId.current;
    setProposal(null);
    setError(null);
    setActionOn([]);
    setKpiOn([]);
    setLoading(true);
    void requestPlanification(brief)
      .then((plan) => {
        if (id !== requestId.current) return;
        setProposal(plan);
        selectAll(plan);
      })
      .catch((reason: unknown) => {
        if (id !== requestId.current) return;
        setError(reason instanceof Error ? reason.message : "Erreur de l'assistant");
      })
      .finally(() => {
        if (id !== requestId.current) return;
        setLoading(false);
      });
  };

  const openDialog = () => {
    if (!ready) return;
    setOpen(true);
    if (!proposal && !loading) start();
  };

  const close = () => {
    requestId.current += 1;
    setOpen(false);
    setLoading(false);
  };

  const kpiFlags = proposal ? proposal.actions.flatMap((action, index) => kpiOn[index] ?? action.kpis.map(() => false)) : [];
  const chosenActions = actionOn.filter(Boolean).length;
  const chosenKpis = kpiFlags.filter(Boolean).length;
  const canApply = !loading && (chosenActions > 0 || chosenKpis > 0);

  const setEveryAction = (checked: boolean) => {
    setActionOn((proposal?.actions ?? []).map(() => checked));
  };

  const setEveryKpi = (checked: boolean) => {
    setKpiOn((proposal?.actions ?? []).map((action) => action.kpis.map(() => checked)));
  };

  const apply = () => {
    if (!proposal) return;
    const applied: ProjetPlanItem[] = [];
    const loose: ProjetKpi[] = [];

    proposal.actions.forEach((action, index) => {
      const flags = kpiOn[index] ?? action.kpis.map(() => false);
      const chosen = action.kpis.filter((_, kpiIndex) => flags[kpiIndex]);
      if (actionOn[index]) {
        applied.push(toPlanItem({ ...action, kpis: chosen }));
      } else {
        loose.push(...chosen.map(toKpi));
      }
    });

    if (applied.length === 0 && loose.length === 0) return;
    onApply(clusterByAxe(applied), loose);
    setProposal(null);
    setActionOn([]);
    setKpiOn([]);
    close();
  };

  return (
    <>
      {children({ open: openDialog, ready })}

      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Plan d&apos;action et KPI</DialogTitle>
            <DialogDescription>
              Proposition limitée aux éléments de la description. Cochez toutes les actions et
              tous les KPI, ou seulement ceux à ajouter.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Lecture de la description…
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : proposal && proposal.actions.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              La description ne contient pas d&apos;éléments assez concrets pour un plan, sans
              ajouter ce qui n&apos;y figure pas.
            </p>
          ) : proposal ? (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={checkedState(actionOn)}
                    onCheckedChange={(checked) => setEveryAction(checked === true)}
                  />
                  Toutes les actions
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={checkedState(kpiFlags)}
                    disabled={kpiFlags.length === 0}
                    onCheckedChange={(checked) => setEveryKpi(checked === true)}
                  />
                  Tous les KPI
                </label>
              </div>

              <div className="space-y-3">
                {proposal.actions.map((action, index) => {
                  const meta = detailLine([
                    action.axe ? `Axe : ${action.axe}` : "",
                    action.livrable ? `Livrable : ${action.livrable}` : "",
                    action.date_debut || action.date_fin
                      ? `Durée : ${action.date_debut ?? "…"} → ${action.date_fin ?? "…"}`
                      : "",
                  ]);
                  return (
                    <div key={`${action.tache}-${index}`} className="rounded-lg border p-3">
                      <label className="flex items-start gap-2">
                        <Checkbox
                          className="mt-0.5"
                          checked={Boolean(actionOn[index])}
                          onCheckedChange={(checked) =>
                            setActionOn((prev) => {
                              const next = [...prev];
                              next[index] = checked === true;
                              return next;
                            })
                          }
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{action.tache}</span>
                          {meta ? (
                            <span className="mt-1 block text-xs text-muted-foreground">{meta}</span>
                          ) : null}
                          {action.commentaire ? (
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {action.commentaire}
                            </span>
                          ) : null}
                        </span>
                      </label>

                      <div className="mt-3 space-y-2 border-l pl-3">
                        <p className="text-xs font-medium text-muted-foreground">KPI</p>
                        {action.kpis.length === 0 ? (
                          <p className="text-xs text-muted-foreground">Aucun KPI pour cette action.</p>
                        ) : (
                          action.kpis.map((kpi, kpiIndex) => {
                            const kpiMeta = detailLine([
                              kpi.objectif ? `Objectif : ${kpi.objectif}` : "",
                              kpi.resultat_escompte ? `Résultat : ${kpi.resultat_escompte}` : "",
                              kpi.mesure ? `Mesure : ${kpi.mesure}` : "",
                              kpi.frequence ? `Fréquence : ${kpi.frequence}` : "",
                            ]);
                            return (
                              <label key={`${kpi.nom}-${kpiIndex}`} className="flex items-start gap-2">
                                <Checkbox
                                  className="mt-0.5"
                                  checked={Boolean(kpiOn[index]?.[kpiIndex])}
                                  onCheckedChange={(checked) =>
                                    setKpiOn((prev) => {
                                      const next = prev.map((row) => [...row]);
                                      const row = next[index] ? [...next[index]] : [];
                                      row[kpiIndex] = checked === true;
                                      next[index] = row;
                                      return next;
                                    })
                                  }
                                />
                                <span className="min-w-0">
                                  <span className="block text-sm">{kpi.nom || kpi.description}</span>
                                  {kpi.nom && kpi.description ? (
                                    <span className="mt-0.5 block text-xs text-muted-foreground">
                                      {kpi.description}
                                    </span>
                                  ) : null}
                                  {kpiMeta ? (
                                    <span className="mt-0.5 block text-xs text-muted-foreground">
                                      {kpiMeta}
                                    </span>
                                  ) : null}
                                </span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              Fermer
            </Button>
            <Button type="button" variant="outline" onClick={start} disabled={loading || !ready}>
              Régénérer
            </Button>
            <Button type="button" onClick={apply} disabled={!canApply}>
              {canApply ? applyLabel(chosenActions, chosenKpis) : "Ajouter la sélection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
