import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ArrowLeft, Download, LayoutDashboard, Palette, Pencil, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProjetDashboards } from "@/hooks/useProjetDashboards";
import { useProjets } from "@/hooks/useProjets";
import {
  downloadKpiReportDocument,
  fetchKpiReports,
  totalsByKpi,
  type KpiReport,
} from "@/lib/kpiReportsApi";
import {
  DASHBOARD_COLS,
  DASHBOARD_GAP,
  DASHBOARD_ROW_HEIGHT,
  DEFAULT_WIDGET_H,
  DEFAULT_WIDGET_W,
  MIN_WIDGET_H,
  MIN_WIDGET_W,
  findSlot,
  rectsOverlap,
} from "@/lib/dashboardGrid";
import type {
  DashboardAudience,
  DashboardWidget,
  DashboardWidgetColors,
  ProjetDashboard,
} from "@/types/projetDashboard";
import { DEFAULT_WIDGET_COLORS } from "@/types/projetDashboard";
import {
  activityStatusLabel,
  formatZone,
  type ProjetKpi,
  type ProjetPlanItem,
  type ProjetWithPlan,
} from "@/types/projet";
import { cn } from "@/lib/utils";

const AUDIENCE_LABEL: Record<DashboardAudience, string> = {
  member: "Membre",
  admin: "Admin",
};

type KpiChoice = {
  id: string;
  nom: string;
  stepName: string;
  planItemId: string | null;
  kpi: ProjetKpi;
};

function indexSeed() {
  return Math.random().toString(16).slice(2);
}

function stepLabel(item: ProjetPlanItem, index: number) {
  const axe = item.axe && !item.axe.startsWith("__new_axe_") ? item.axe.trim() : "";
  const task = item.tache?.trim() ?? "";
  return [axe, task].filter(Boolean).join(" — ") || `Étape ${index + 1}`;
}

function kpiChoices(projet: ProjetWithPlan): KpiChoice[] {
  const choices: KpiChoice[] = [];
  projet.plan_items.forEach((item, index) => {
    const stepName = stepLabel(item, index);
    for (const kpi of item.kpis ?? []) {
      if (!kpi.id || !kpi.nom.trim()) continue;
      choices.push({
        id: kpi.id,
        nom: kpi.nom.trim(),
        stepName,
        planItemId: item.id ?? null,
        kpi,
      });
    }
  });
  const placed = new Set(choices.map((choice) => choice.id));
  for (const kpi of projet.kpis) {
    if (!kpi.id || !kpi.nom.trim() || placed.has(kpi.id)) continue;
    choices.push({
      id: kpi.id,
      nom: kpi.nom.trim(),
      stepName: "Sans étape",
      planItemId: null,
      kpi,
    });
  }
  return choices;
}

function liveKpi(projet: ProjetWithPlan | undefined, widget: DashboardWidget) {
  if (!projet) return null;
  for (const item of projet.plan_items) {
    const kpi = (item.kpis ?? []).find((row) => row.id === widget.kpi_id);
    if (kpi) return kpi;
  }
  return projet.kpis.find((row) => row.id === widget.kpi_id) ?? null;
}

function firstNumber(value: string) {
  const match = value.replace(/\s/g, "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}

function formatAmount(value: number) {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

/** Bar fill is the reported total against the expected result. */
function kpiResultProgress(kpi: ProjetKpi | null, total: number) {
  const expected = firstNumber(kpi?.resultat_escompte?.trim() ?? "");
  const objectif = firstNumber(kpi?.objectif?.trim() ?? "");
  const target =
    expected != null && expected > 0 ? expected : objectif != null && objectif > 0 ? objectif : null;
  const percent = target ? Math.max(0, Math.min(100, (total / target) * 100)) : 0;
  const label = target ? `${formatAmount(total)} / ${formatAmount(target)}` : formatAmount(total);
  return { percent, label };
}

const COLOR_FIELDS: { key: keyof DashboardWidgetColors; label: string }[] = [
  { key: "card", label: "Carte" },
  { key: "border", label: "Bordure" },
  { key: "barTrack", label: "Barre" },
  { key: "bar", label: "Progression" },
  { key: "text", label: "Textes" },
];

const DOT_GRID_STYLE = {
  backgroundColor: "#ffffff",
  backgroundImage: "radial-gradient(circle, rgba(30, 41, 59, 0.25) 1.5px, transparent 1.6px)",
  backgroundSize: "6.5px 6.5px",
};

function visibleAxe(axe: string | undefined) {
  if (!axe || axe.startsWith("__new_axe_")) return "";
  return axe.trim();
}

function formatRange(start: string | null, end: string | null) {
  if (!start || !end) return "—";
  return `${format(new Date(start), "dd/MM/yyyy", { locale: fr })} — ${format(new Date(end), "dd/MM/yyyy", { locale: fr })}`;
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-sm text-foreground">{value.trim() || "—"}</p>
    </div>
  );
}

function KpiReadTable({ kpis }: { kpis: ProjetKpi[] }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Objectif</TableHead>
            <TableHead>Résultat escompté</TableHead>
            <TableHead>Mesure</TableHead>
            <TableHead>Fréquence</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {kpis.map((kpi, index) => (
            <TableRow key={kpi.id ?? index}>
              <TableCell>{kpi.nom || "—"}</TableCell>
              <TableCell>{kpi.description || "—"}</TableCell>
              <TableCell>{kpi.objectif || "—"}</TableCell>
              <TableCell>{kpi.resultat_escompte || "—"}</TableCell>
              <TableCell>{kpi.mesure || "—"}</TableCell>
              <TableCell>{kpi.frequence || "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ProjectInfoAccordion({ projet }: { projet: ProjetWithPlan }) {
  const planRows = projet.plan_items.filter(
    (item) =>
      visibleAxe(item.axe) ||
      item.tache.trim() ||
      item.responsable_name ||
      (item.contributeur_names?.length ?? 0) > 0 ||
      item.livrable.trim() ||
      item.commentaire.trim()
  );
  const stepIds = new Set(projet.plan_items.map((item) => item.id).filter(Boolean));
  const looseKpis = projet.kpis.filter(
    (kpi) => !kpi.plan_item_id || !stepIds.has(kpi.plan_item_id)
  );

  return (
    <Accordion
      type="single"
      collapsible
      defaultValue="description"
      className="shrink-0 rounded-xl border border-border bg-card px-4"
    >
      <AccordionItem value="description" className="border-b-0">
        <AccordionTrigger className="py-3 hover:no-underline">Description</AccordionTrigger>
        <AccordionContent className="max-h-[min(22rem,45vh)] overflow-y-auto">
          <Accordion type="multiple" className="space-y-2">
            <AccordionItem value="description" className="rounded-lg border px-3">
              <AccordionTrigger className="py-3 text-sm hover:no-underline">
                Description
              </AccordionTrigger>
              <AccordionContent className="space-y-4">
                <p className="whitespace-pre-wrap text-sm text-foreground">
                  {projet.description?.trim() || "Aucune description."}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoLine label="Cadre logique" value={projet.cadre_logique ?? ""} />
                  <InfoLine label="Zone d'intervention" value={formatZone(projet)} />
                  <InfoLine
                    label="Budget"
                    value={projet.budget != null ? projet.budget.toLocaleString("fr-MA") : ""}
                  />
                  <InfoLine label="Durée" value={formatRange(projet.date_debut, projet.date_fin)} />
                  <InfoLine
                    label="Bailleurs de fonds"
                    value={projet.bailleurs_de_fonds?.filter(Boolean).join(", ") ?? ""}
                  />
                  <InfoLine label="Chargé(e) de projet" value={projet.charge_projet_name ?? ""} />
                  <InfoLine
                    label="Responsable financier"
                    value={projet.responsable_financier_name ?? ""}
                  />
                  <InfoLine
                    label="Chargé(e) de communication"
                    value={projet.charge_communication_name ?? ""}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="plan" className="rounded-lg border px-3">
              <AccordionTrigger className="py-3 text-sm hover:no-underline">
                Plan d&apos;action
              </AccordionTrigger>
              <AccordionContent>
                {planRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune ligne de plan.</p>
                ) : (
                  <div className="overflow-x-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Axe</TableHead>
                          <TableHead>Tâche</TableHead>
                          <TableHead>Responsable</TableHead>
                          <TableHead>Contributeur</TableHead>
                          <TableHead>Durée</TableHead>
                          <TableHead>Livrable</TableHead>
                          <TableHead>Statut</TableHead>
                          <TableHead>Avancement</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {planRows.map((item, index) => (
                          <TableRow key={item.id ?? index}>
                            <TableCell>{visibleAxe(item.axe) || "—"}</TableCell>
                            <TableCell>{item.tache || "—"}</TableCell>
                            <TableCell>{item.responsable_name || "—"}</TableCell>
                            <TableCell>
                              {item.contributeur_names?.length
                                ? item.contributeur_names.join(", ")
                                : "—"}
                            </TableCell>
                            <TableCell>{formatRange(item.date_debut, item.date_fin)}</TableCell>
                            <TableCell>{item.livrable || "—"}</TableCell>
                            <TableCell>{activityStatusLabel(item.statut)}</TableCell>
                            <TableCell>
                              {Math.min(100, Math.max(0, Math.round(item.taux_avancement ?? 0)))} %
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="kpis" className="rounded-lg border px-3">
              <AccordionTrigger className="py-3 text-sm hover:no-underline">KPIs</AccordionTrigger>
              <AccordionContent className="space-y-3">
                {projet.plan_items.every((item) => (item.kpis ?? []).length === 0) &&
                looseKpis.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun KPI.</p>
                ) : (
                  <>
                    {projet.plan_items.map((item, index) => {
                      const kpis = item.kpis ?? [];
                      if (kpis.length === 0) return null;
                      return (
                        <div key={item.id ?? index} className="space-y-2">
                          <p className="text-sm font-medium">{stepLabel(item, index)}</p>
                          <KpiReadTable kpis={kpis} />
                        </div>
                      );
                    })}
                    {looseKpis.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">KPI sans étape</p>
                        <KpiReadTable kpis={looseKpis} />
                      </div>
                    )}
                  </>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function SavedDashboardView({
  dashboard,
  projet,
  reportTotals,
  documentsByKpi,
  onBack,
  onEdit,
}: {
  dashboard: ProjetDashboard;
  projet: ProjetWithPlan | null;
  reportTotals: Record<string, number>;
  documentsByKpi: Record<string, { id: string; storagePath: string; fileName: string }[]>;
  onBack: () => void;
  onEdit: () => void;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [colWidth, setColWidth] = useState(0);
  const choices = useMemo(() => (projet ? kpiChoices(projet) : []), [projet]);
  const choiceById = useMemo(() => new Map(choices.map((choice) => [choice.id, choice])), [choices]);
  const widgets = dashboard.widgets;

  useEffect(() => {
    const node = gridRef.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth;
      const next = (width - DASHBOARD_GAP * (DASHBOARD_COLS - 1)) / DASHBOARD_COLS;
      setColWidth(next > 0 ? next : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [widgets.length]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border px-6 py-4">
        <Button type="button" variant="outline" size="sm" className="gap-2" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-foreground">{dashboard.nom}</h2>
          <p className="text-xs text-muted-foreground">
            {AUDIENCE_LABEL[dashboard.audience]} / {projet?.nom ?? "Projet supprimé"}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" className="gap-2" onClick={onEdit}>
          <Pencil className="h-4 w-4" />
          Modifier
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="flex flex-col gap-4">
          {projet ? (
            <ProjectInfoAccordion projet={projet} />
          ) : (
            <p className="text-sm text-muted-foreground">Le projet de ce dashboard n&apos;est plus disponible.</p>
          )}
        {widgets.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ce dashboard ne contient aucun KPI.</p>
        ) : (
          <div
            ref={gridRef}
            className="relative w-full rounded-xl border border-border p-4"
            style={{
              ...DOT_GRID_STYLE,
              minHeight: `${Math.max(
                384,
                Math.max(8, ...widgets.map((widget) => widget.y + widget.h)) *
                  (DASHBOARD_ROW_HEIGHT + DASHBOARD_GAP)
              )}px`,
            }}
          >
            {widgets.map((widget) => {
              const choice = choiceById.get(widget.kpi_id);
              const kpi = choice?.kpi ?? liveKpi(projet ?? undefined, widget);
              const progress = kpiResultProgress(kpi, reportTotals[widget.kpi_id] ?? 0);
              const colors = widget.colors ?? DEFAULT_WIDGET_COLORS;
              const documents = documentsByKpi[widget.kpi_id] ?? [];
              const width =
                colWidth > 0 ? widget.w * colWidth + (widget.w - 1) * DASHBOARD_GAP : undefined;
              const height = widget.h * DASHBOARD_ROW_HEIGHT + (widget.h - 1) * DASHBOARD_GAP;
              return (
                <article
                  key={widget.id}
                  className="absolute flex flex-col overflow-hidden rounded-xl border p-3 shadow-sm"
                  style={{
                    left:
                      colWidth > 0
                        ? widget.x * (colWidth + DASHBOARD_GAP)
                        : `${(widget.x / DASHBOARD_COLS) * 100}%`,
                    top: widget.y * (DASHBOARD_ROW_HEIGHT + DASHBOARD_GAP),
                    width: width ?? `${(widget.w / DASHBOARD_COLS) * 100}%`,
                    height,
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                >
                  <div className="mb-2 min-w-0">
                    <p className="truncate text-xs font-medium opacity-80">
                      {choice?.stepName || widget.step_name || "Étape"}
                    </p>
                    <h3 className="truncate text-sm font-semibold">
                      {choice?.nom || widget.kpi_nom || "KPI"}
                    </h3>
                  </div>
                  {documents.length > 0 && (
                    <ul className="mb-2 min-h-0 flex-1 space-y-1 overflow-y-auto">
                      {documents.map((document) => (
                        <li key={document.id}>
                          <button
                            type="button"
                            className="flex w-full items-center gap-1.5 text-left text-xs underline-offset-2 hover:underline"
                            title={`Télécharger ${document.fileName}`}
                            onClick={() => {
                              void downloadKpiReportDocument(
                                document.storagePath,
                                document.fileName
                              ).then((error) => {
                                if (error) toast.error(error);
                              });
                            }}
                          >
                            <Download className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{document.fileName}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-auto space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="opacity-80">Résultat</span>
                      <span className="truncate font-medium">{progress.label}</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: colors.barTrack }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${progress.percent}%`, backgroundColor: colors.bar }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

type GridGesture = {
  kind: "move" | "resize";
  id: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
};

export default function ProjetDashboardsPage() {
  const { projets, loading: projetsLoading } = useProjets();
  const {
    dashboards,
    loading: dashboardsLoading,
    error: dashboardsError,
    saveDashboard,
    deleteDashboard,
  } = useProjetDashboards();

  const [tab, setTab] = useState("mes");
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nom, setNom] = useState("");
  const [audience, setAudience] = useState<DashboardAudience | null>(null);
  const [projetId, setProjetId] = useState<string | null>(null);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [selectKey, setSelectKey] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [colWidth, setColWidth] = useState(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [kpiReports, setKpiReports] = useState<KpiReport[]>([]);

  const projet = projets.find((item) => item.id === projetId) ?? null;
  const viewing = viewingId ? dashboards.find((item) => item.id === viewingId) ?? null : null;
  const reportsProjet =
    tab === "mes" && viewing
      ? projets.find((item) => item.id === viewing.projet_id) ?? null
      : projet;
  const choices = useMemo(() => (projet ? kpiChoices(projet) : []), [projet]);
  const choiceById = useMemo(() => new Map(choices.map((choice) => [choice.id, choice])), [choices]);
  const gridRef = useRef<HTMLDivElement>(null);
  const widgetsRef = useRef(widgets);
  const colWidthRef = useRef(colWidth);
  const gestureRef = useRef<GridGesture | null>(null);
  widgetsRef.current = widgets;
  colWidthRef.current = colWidth;

  const showGrid = Boolean(projet) && widgets.length > 0;
  const reportTotals = useMemo(() => totalsByKpi(kpiReports), [kpiReports]);
  const documentsByKpi = useMemo(() => {
    const map: Record<string, { id: string; storagePath: string; fileName: string }[]> = {};
    for (const report of kpiReports) {
      if (!report.storage_path || !report.file_name) continue;
      if (!map[report.kpi_id]) map[report.kpi_id] = [];
      map[report.kpi_id].push({
        id: report.id,
        storagePath: report.storage_path,
        fileName: report.file_name,
      });
    }
    return map;
  }, [kpiReports]);

  useEffect(() => {
    if (viewingId && !dashboardsLoading && !dashboards.some((item) => item.id === viewingId)) {
      setViewingId(null);
    }
  }, [viewingId, dashboards, dashboardsLoading]);

  useEffect(() => {
    if (!reportsProjet) {
      setKpiReports([]);
      return;
    }
    const ids = new Set<string>();
    for (const item of reportsProjet.plan_items) {
      for (const kpi of item.kpis ?? []) if (kpi.id) ids.add(kpi.id);
    }
    for (const kpi of reportsProjet.kpis) if (kpi.id) ids.add(kpi.id);
    let cancelled = false;
    void fetchKpiReports([...ids]).then((reports) => {
      if (!cancelled) setKpiReports(reports);
    });
    return () => {
      cancelled = true;
    };
  }, [reportsProjet]);

  useEffect(() => {
    const node = gridRef.current;
    if (!node || !showGrid) return;
    const measure = () => {
      const width = node.clientWidth;
      const next = (width - DASHBOARD_GAP * (DASHBOARD_COLS - 1)) / DASHBOARD_COLS;
      setColWidth(next > 0 ? next : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [showGrid]);

  const resetBuilder = () => {
    setEditingId(null);
    setNom("");
    setAudience(null);
    setProjetId(null);
    setWidgets([]);
    setFormError(null);
    setSelectKey((key) => key + 1);
  };

  const startEdit = (dashboard: ProjetDashboard) => {
    setViewingId(null);
    setEditingId(dashboard.id);
    setNom(dashboard.nom);
    setAudience(dashboard.audience);
    setProjetId(dashboard.projet_id);
    setWidgets(dashboard.widgets.map((widget) => ({ ...widget })));
    setFormError(null);
    setTab("nouveau");
  };

  const chooseAudience = (next: DashboardAudience) => {
    if (audience === next) return;
    if (widgets.length > 0 && !confirm("Changer d'espace retire les KPI déjà placés. Continuer ?")) {
      return;
    }
    setAudience(next);
    setProjetId(null);
    setWidgets([]);
  };

  const chooseProjet = (id: string) => {
    if (projetId === id) return;
    if (widgets.length > 0 && !confirm("Changer de projet retire les KPI déjà placés. Continuer ?")) {
      return;
    }
    setProjetId(id);
    setWidgets([]);
  };

  const addWidget = (kpiId: string) => {
    const choice = choiceById.get(kpiId);
    if (!choice) return;
    if (widgets.some((widget) => widget.kpi_id === kpiId)) {
      toast.error("Ce KPI est déjà dans la grille.");
      setSelectKey((key) => key + 1);
      return;
    }
    setWidgets((prev) => {
      const slot = findSlot(prev, DEFAULT_WIDGET_W, DEFAULT_WIDGET_H);
      return [
        ...prev,
        {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `widget-${Date.now()}-${indexSeed()}`,
          kpi_id: choice.id,
          plan_item_id: choice.planItemId,
          step_name: choice.stepName,
          kpi_nom: choice.nom,
          colors: { ...DEFAULT_WIDGET_COLORS },
          x: slot.x,
          y: slot.y,
          w: DEFAULT_WIDGET_W,
          h: DEFAULT_WIDGET_H,
        },
      ];
    });
    setSelectKey((key) => key + 1);
  };

  const cellDelta = (gesture: GridGesture, clientX: number, clientY: number) => {
    const stepX = colWidthRef.current + DASHBOARD_GAP;
    const stepY = DASHBOARD_ROW_HEIGHT + DASHBOARD_GAP;
    return {
      cols: stepX > 0 ? Math.round((clientX - gesture.startClientX) / stepX) : 0,
      rows: Math.round((clientY - gesture.startClientY) / stepY),
    };
  };

  const onWidgetPointerDown = (event: PointerEvent<HTMLElement>, widget: DashboardWidget) => {
    if ((event.target as HTMLElement).closest("[data-no-drag]")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = {
      kind: "move",
      id: widget.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origX: widget.x,
      origY: widget.y,
      origW: widget.w,
      origH: widget.h,
    };
    setActiveId(widget.id);
  };

  const onResizePointerDown = (event: PointerEvent<HTMLElement>, widget: DashboardWidget) => {
    event.stopPropagation();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = {
      kind: "resize",
      id: widget.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origX: widget.x,
      origY: widget.y,
      origW: widget.w,
      origH: widget.h,
    };
    setActiveId(widget.id);
  };

  const onGridPointerMove = (event: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const { cols, rows } = cellDelta(gesture, event.clientX, event.clientY);
    setWidgets((prev) =>
      prev.map((widget) => {
        if (widget.id !== gesture.id) return widget;
        if (gesture.kind === "move") {
          const x = Math.min(DASHBOARD_COLS - widget.w, Math.max(0, gesture.origX + cols));
          const y = Math.max(0, gesture.origY + rows);
          if (x === widget.x && y === widget.y) return widget;
          return { ...widget, x, y };
        }
        const w = Math.min(
          DASHBOARD_COLS - widget.x,
          Math.max(MIN_WIDGET_W, gesture.origW + cols)
        );
        const h = Math.max(MIN_WIDGET_H, gesture.origH + rows);
        if (w === widget.w && h === widget.h) return widget;
        const next = { ...widget, w, h };
        const others = prev.filter((item) => item.id !== widget.id);
        if (others.some((item) => rectsOverlap(next, item))) return widget;
        return next;
      })
    );
  };

  const onGridPointerUp = (event: PointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (gesture.kind === "move") {
      setWidgets((prev) => {
        const current = prev.find((widget) => widget.id === gesture.id);
        const others = prev.filter((widget) => widget.id !== gesture.id);
        if (!current || others.some((widget) => rectsOverlap(current, widget))) {
          return prev.map((widget) =>
            widget.id === gesture.id ? { ...widget, x: gesture.origX, y: gesture.origY } : widget
          );
        }
        return prev;
      });
    }
    gestureRef.current = null;
    setActiveId(null);
  };

  const handleSave = async () => {
    if (!nom.trim()) {
      setFormError("Le nom du dashboard est requis.");
      return;
    }
    if (!audience || !projetId) {
      setFormError("Choisissez un espace et un projet.");
      return;
    }
    if (widgets.length === 0) {
      setFormError("Ajoutez au moins un KPI dans la grille.");
      return;
    }
    setFormError(null);
    setSaving(true);
    const { error } = await saveDashboard(
      { nom, audience, projet_id: projetId, widgets },
      editingId ?? undefined
    );
    setSaving(false);
    if (error) {
      setFormError(error);
      return;
    }
    toast.success(editingId ? "Dashboard mis à jour" : "Dashboard enregistré");
    resetBuilder();
    setTab("mes");
  };

  const handleDelete = async (dashboard: ProjetDashboard) => {
    if (!confirm(`Supprimer le dashboard « ${dashboard.nom} » ?`)) return;
    const { error } = await deleteDashboard(dashboard.id);
    if (error) {
      toast.error(error);
      return;
    }
    if (editingId === dashboard.id) resetBuilder();
    toast.success("Dashboard supprimé");
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <div className="shrink-0 border-b border-border px-6 py-4">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2">
            <LayoutDashboard className="text-primary" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Tableaux de bord des KPI de projet.
            </p>
          </div>
        </div>
        <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
          <TabsList>
            <TabsTrigger value="mes">Mes Dashboards</TabsTrigger>
            <TabsTrigger value="nouveau">Nouveau Dashboards</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="min-h-0 flex-1">
        {tab === "mes" ? (
          viewing ? (
            <SavedDashboardView
              dashboard={viewing}
              projet={reportsProjet}
              reportTotals={reportTotals}
              documentsByKpi={documentsByKpi}
              onBack={() => setViewingId(null)}
              onEdit={() => startEdit(viewing)}
            />
          ) : (
          <div className="h-full overflow-y-auto p-6">
            {dashboardsLoading ? (
              <p className="text-sm text-muted-foreground">Chargement…</p>
            ) : dashboardsError ? (
              <p className="text-sm text-destructive">{dashboardsError}</p>
            ) : dashboards.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun dashboard.</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {dashboards.map((dashboard) => {
                  const projectName =
                    projets.find((item) => item.id === dashboard.projet_id)?.nom ?? "Projet supprimé";
                  return (
                    <li
                      key={dashboard.id}
                      className="cursor-pointer rounded-xl border border-border bg-card transition-colors hover:border-primary"
                      onClick={() => setViewingId(dashboard.id)}
                    >
                      <div className="flex items-start gap-3 p-4">
                        <button
                          type="button"
                          className="min-w-0 flex-1 cursor-pointer self-stretch text-left"
                          onClick={() => setViewingId(dashboard.id)}
                        >
                          <p className="truncate font-semibold text-foreground">{dashboard.nom}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {AUDIENCE_LABEL[dashboard.audience]} / {projectName}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {dashboard.widgets.length} KPI
                            {dashboard.updated_at
                              ? ` · ${format(new Date(dashboard.updated_at), "dd/MM/yyyy", { locale: fr })}`
                              : ""}
                          </p>
                        </button>
                        <div
                          className="flex shrink-0 gap-1"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Modifier"
                            onClick={() => startEdit(dashboard)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Supprimer"
                            onClick={() => void handleDelete(dashboard)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          )
        ) : (
          <div className="flex h-full min-h-0 flex-col">
            <div className="shrink-0 space-y-4 border-b border-border px-6 py-4">
              <nav className="flex flex-wrap items-center gap-2 text-sm">
                <button
                  type="button"
                  className={cn(
                    "font-medium",
                    audience ? "text-primary hover:underline" : "text-foreground"
                  )}
                  onClick={() => {
                    if (!audience) return;
                    if (
                      widgets.length > 0 &&
                      !confirm("Revenir au choix Membre / Admin retire les KPI déjà placés. Continuer ?")
                    ) {
                      return;
                    }
                    setAudience(null);
                    setProjetId(null);
                    setWidgets([]);
                  }}
                >
                  Membre / Admin
                </button>
                {audience && (
                  <>
                    <span className="text-muted-foreground">/</span>
                    <button
                      type="button"
                      className={cn(
                        "font-medium",
                        projet ? "text-primary hover:underline" : "text-foreground"
                      )}
                      onClick={() => {
                        if (!projetId) return;
                        if (
                          widgets.length > 0 &&
                          !confirm("Changer de projet retire les KPI déjà placés. Continuer ?")
                        ) {
                          return;
                        }
                        setProjetId(null);
                        setWidgets([]);
                      }}
                    >
                      {AUDIENCE_LABEL[audience]}
                    </button>
                  </>
                )}
                {projet && (
                  <>
                    <span className="text-muted-foreground">/</span>
                    <span className="font-medium text-foreground">{projet.nom}</span>
                  </>
                )}
              </nav>

              {projet && (
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)_auto] lg:items-end">
                  <div className="space-y-1.5">
                    <Label htmlFor="dashboard-nom">Nom du dashboard</Label>
                    <Input
                      id="dashboard-nom"
                      value={nom}
                      onChange={(event) => setNom(event.target.value)}
                      placeholder="Nom du dashboard"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>KPI</Label>
                    <Select key={selectKey} onValueChange={addWidget} disabled={choices.length === 0}>
                      <SelectTrigger>
                        <SelectValue
                          placeholder={
                            choices.length === 0 ? "Aucun KPI dans ce projet" : "Choisir un KPI"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {choices.map((choice) => {
                          const sharedName =
                            choices.filter((item) => item.nom === choice.nom).length > 1;
                          return (
                            <SelectItem key={choice.id} value={choice.id}>
                              {sharedName ? `${choice.nom} — ${choice.stepName}` : choice.nom}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" onClick={() => void handleSave()} disabled={saving}>
                      {saving
                        ? "Enregistrement…"
                        : editingId
                          ? "Enregistrer les modifications"
                          : "Enregistrer"}
                    </Button>
                    {editingId && (
                      <Button type="button" variant="outline" onClick={resetBuilder} disabled={saving}>
                        Annuler
                      </Button>
                    )}
                  </div>
                </div>
              )}
              {formError && <p className="text-sm text-destructive">{formError}</p>}
            </div>

            <div
              className={cn(
                "min-h-0 flex-1 p-6",
                projet ? "overflow-hidden" : "overflow-y-auto"
              )}
            >
              {!audience ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {(["member", "admin"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => chooseAudience(value)}
                      className="rounded-xl border border-border bg-card p-6 text-left transition-colors hover:border-primary hover:bg-primary/5"
                    >
                      <p className="text-lg font-semibold text-foreground">{AUDIENCE_LABEL[value]}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Ouvrir les projets de l&apos;espace {AUDIENCE_LABEL[value]}.
                      </p>
                    </button>
                  ))}
                </div>
              ) : !projet ? (
                projetsLoading ? (
                  <p className="text-sm text-muted-foreground">Chargement des projets…</p>
                ) : projets.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun projet.</p>
                ) : (
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-foreground">Projet</h2>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {projets.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => chooseProjet(item.id)}
                          className="rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
                        >
                          <p className="font-semibold text-foreground">{item.nom}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.plan_items.length} étape{item.plan_items.length === 1 ? "" : "s"}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              ) : (
                <div className="flex h-full min-h-0 flex-col gap-4">
                  <ProjectInfoAccordion projet={projet} />
                  <div
                    className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-border p-4"
                    style={DOT_GRID_STYLE}
                  >
                  {widgets.length === 0 ? (
                    <div className="flex h-full min-h-[16rem] items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
                      <p className="max-w-sm text-sm text-muted-foreground">
                        Sélectionnez un KPI. Glissez la carte pour la déplacer, et le coin pour
                        changer sa largeur et sa hauteur.
                      </p>
                    </div>
                  ) : (
                    <div
                      ref={gridRef}
                      className="relative w-full"
                      style={{
                        minHeight: `max(100%, ${Math.max(
                          8,
                          ...widgets.map((widget) => widget.y + widget.h)
                        ) *
                          (DASHBOARD_ROW_HEIGHT + DASHBOARD_GAP)}px)`,
                      }}
                      onPointerMove={onGridPointerMove}
                      onPointerUp={onGridPointerUp}
                      onPointerCancel={onGridPointerUp}
                    >
                      {widgets.map((widget) => {
                        const choice = choiceById.get(widget.kpi_id);
                        const kpi = choice?.kpi ?? liveKpi(projet, widget);
                        const stepName = choice?.stepName ?? widget.step_name;
                        const kpiName = choice?.nom ?? widget.kpi_nom;
                        const progress = kpiResultProgress(kpi, reportTotals[widget.kpi_id] ?? 0);
                        const documents = documentsByKpi[widget.kpi_id] ?? [];
                        const colors = widget.colors ?? DEFAULT_WIDGET_COLORS;
                        const blocked =
                          activeId === widget.id &&
                          widgets.some(
                            (other) => other.id !== widget.id && rectsOverlap(widget, other)
                          );
                        const width =
                          colWidth > 0
                            ? widget.w * colWidth + (widget.w - 1) * DASHBOARD_GAP
                            : undefined;
                        const height =
                          widget.h * DASHBOARD_ROW_HEIGHT + (widget.h - 1) * DASHBOARD_GAP;
                        return (
                          <article
                            key={widget.id}
                            onPointerDown={(event) => onWidgetPointerDown(event, widget)}
                            onPointerMove={onGridPointerMove}
                            onPointerUp={onGridPointerUp}
                            onPointerCancel={onGridPointerUp}
                            className={cn(
                              "absolute flex cursor-grab touch-none flex-col overflow-hidden rounded-xl border p-3 shadow-sm active:cursor-grabbing",
                              activeId === widget.id && "z-10",
                              blocked && "ring-2 ring-destructive"
                            )}
                            style={{
                              left:
                                colWidth > 0
                                  ? widget.x * (colWidth + DASHBOARD_GAP)
                                  : `${(widget.x / DASHBOARD_COLS) * 100}%`,
                              top: widget.y * (DASHBOARD_ROW_HEIGHT + DASHBOARD_GAP),
                              width: width ?? `${(widget.w / DASHBOARD_COLS) * 100}%`,
                              height,
                              backgroundColor: colors.card,
                              borderColor: colors.border,
                              color: colors.text,
                            }}
                          >
                            <div className="mb-2 flex items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium opacity-80">
                                  {stepName || "Étape"}
                                </p>
                                <h3 className="truncate text-sm font-semibold">{kpiName || "KPI"}</h3>
                              </div>
                              <Popover>
                                <PopoverTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    data-no-drag
                                    className="h-7 w-7 shrink-0"
                                    title="Couleurs"
                                    style={{ color: colors.text }}
                                    onPointerDown={(event) => event.stopPropagation()}
                                  >
                                    <Palette className="h-4 w-4" />
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent
                                  className="w-56 space-y-2"
                                  align="end"
                                  onPointerDown={(event) => event.stopPropagation()}
                                >
                                  {COLOR_FIELDS.map((field) => (
                                    <label
                                      key={field.key}
                                      className="flex items-center justify-between gap-3 text-xs"
                                    >
                                      {field.label}
                                      <input
                                        type="color"
                                        value={colors[field.key]}
                                        className="h-7 w-10 cursor-pointer border-0 bg-transparent p-0"
                                        onChange={(event) => {
                                          const value = event.target.value;
                                          setWidgets((prev) =>
                                            prev.map((item) =>
                                              item.id === widget.id
                                                ? {
                                                    ...item,
                                                    colors: { ...item.colors, [field.key]: value },
                                                  }
                                                : item
                                            )
                                          );
                                        }}
                                      />
                                    </label>
                                  ))}
                                </PopoverContent>
                              </Popover>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                data-no-drag
                                className="h-7 w-7 shrink-0"
                                title="Retirer"
                                style={{ color: colors.text }}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={() =>
                                  setWidgets((prev) => prev.filter((item) => item.id !== widget.id))
                                }
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                            {documents.length > 0 && (
                              <ul className="mb-2 min-h-0 flex-1 space-y-1 overflow-y-auto">
                                {documents.map((document) => (
                                  <li key={document.id}>
                                    <button
                                      type="button"
                                      data-no-drag
                                      className="flex w-full items-center gap-1.5 text-left text-xs underline-offset-2 hover:underline"
                                      title={`Télécharger ${document.fileName}`}
                                      onPointerDown={(event) => event.stopPropagation()}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        void downloadKpiReportDocument(
                                          document.storagePath,
                                          document.fileName
                                        ).then((error) => {
                                          if (error) toast.error(error);
                                        });
                                      }}
                                    >
                                      <Download className="h-3.5 w-3.5 shrink-0" />
                                      <span className="truncate">{document.fileName}</span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <div className="mt-auto space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="opacity-80">Résultat</span>
                                <span className="truncate font-medium">{progress.label}</span>
                              </div>
                              <div
                                className="h-2 w-full overflow-hidden rounded-full"
                                style={{ backgroundColor: colors.barTrack }}
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${progress.percent}%`,
                                    backgroundColor: colors.bar,
                                  }}
                                />
                              </div>
                            </div>
                            <button
                              type="button"
                              data-no-drag
                              aria-label="Redimensionner"
                              title="Redimensionner"
                              className="absolute bottom-1 right-1 h-4 w-4 cursor-se-resize rounded-sm border-b-2 border-r-2 border-muted-foreground/70"
                              onPointerDown={(event) => onResizePointerDown(event, widget)}
                              onPointerMove={onGridPointerMove}
                              onPointerUp={onGridPointerUp}
                              onPointerCancel={onGridPointerUp}
                            />
                          </article>
                        );
                      })}
                    </div>
                  )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
