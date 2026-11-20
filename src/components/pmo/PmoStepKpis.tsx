import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FileUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createKpiReport,
  fetchKpiReports,
  openKpiReportDocument,
  totalsByKpi,
  type KpiReport,
} from "@/lib/kpiReportsApi";
import { kpiTarget, parseAmount, stepAvancementPercent } from "@/lib/pmoAvancement";
import type { ProjetKpi } from "@/types/projet";

type Draft = { value: string; commentaire: string; file: File | null };

function emptyDraft(): Draft {
  return { value: "", commentaire: "", file: null };
}

function formatAmount(value: number) {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

export function PmoStepKpis({
  planItemId,
  kpis,
  onAvancement,
}: {
  planItemId: string;
  kpis: ProjetKpi[];
  /** Saved history, and the same total plus the number currently typed. */
  onAvancement?: (value: { saved: number | null; display: number | null }) => void;
}) {
  const named = useMemo(
    () => kpis.filter((kpi) => kpi.id && kpi.nom.trim()),
    [kpis]
  );
  const [reports, setReports] = useState<KpiReport[]>([]);
  const [ready, setReady] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const onAvancementRef = useRef(onAvancement);
  onAvancementRef.current = onAvancement;

  const kpiIds = named.map((kpi) => kpi.id).filter(Boolean) as string[];
  const kpiIdsKey = kpiIds.join(",");

  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setReady(false);
    const ids = kpiIdsKey ? kpiIdsKey.split(",") : [];
    const next = await fetchKpiReports(ids);
    if (seq !== loadSeq.current) return;
    setReports(next);
    setReady(true);
  }, [kpiIdsKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => totalsByKpi(reports), [reports]);
  const displayTotals = useMemo(() => {
    const next = { ...totals };
    for (const kpi of named) {
      if (!kpi.id) continue;
      const extra = parseAmount(drafts[kpi.id]?.value);
      if (extra == null) continue;
      next[kpi.id] = (next[kpi.id] ?? 0) + extra;
    }
    return next;
  }, [totals, named, drafts]);
  const savedPercent = useMemo(
    () => stepAvancementPercent(named, totals),
    [named, totals]
  );
  const displayPercent = useMemo(
    () => stepAvancementPercent(named, displayTotals),
    [named, displayTotals]
  );

  useEffect(() => {
    if (!ready) return;
    onAvancementRef.current?.({ saved: savedPercent, display: displayPercent });
  }, [ready, savedPercent, displayPercent]);

  const patchDraft = (kpiId: string, patch: Partial<Draft>) => {
    setDrafts((prev) => ({
      ...prev,
      [kpiId]: { ...emptyDraft(), ...prev[kpiId], ...patch },
    }));
  };

  const submit = async (kpiId: string) => {
    const draft = drafts[kpiId] ?? emptyDraft();
    const value = Number(draft.value.replace(",", "."));
    if (!Number.isFinite(value)) {
      toast.error("Indiquez un nombre.");
      return;
    }
    setSavingId(kpiId);
    const { error } = await createKpiReport({
      kpiId,
      planItemId,
      value,
      commentaire: draft.commentaire,
      file: draft.file,
    });
    setSavingId(null);
    if (error) {
      toast.error(error);
      return;
    }
    setDrafts((prev) => ({ ...prev, [kpiId]: emptyDraft() }));
    toast.success("Résultat rapporté");
    await load();
  };

  if (named.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucun KPI sur cette étape.</p>;
  }

  return (
    <div className="space-y-2">
      <Label className="text-sm">KPI</Label>
      {named.map((kpi) => {
        const id = kpi.id as string;
        const draft = drafts[id] ?? emptyDraft();
        const history = reports.filter((report) => report.kpi_id === id);
        const target = kpiTarget(kpi);
        const achieved = displayTotals[id] ?? 0;
        const percent =
          target != null
            ? Math.round(Math.max(0, Math.min(100, (achieved / target) * 100)))
            : null;
        return (
          <div key={id} className="space-y-1.5 rounded-lg border border-border bg-background/70 px-3 py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <p className="text-sm font-semibold leading-5 text-foreground">{kpi.nom}</p>
              <p className="text-sm tabular-nums text-foreground">
                {target != null ? (
                  <>
                    <span className="text-muted-foreground">Résultat </span>
                    {formatAmount(achieved)} / {formatAmount(target)}
                    <span className="ml-2 font-medium">{percent}%</span>
                  </>
                ) : (
                  <>
                    <span className="text-muted-foreground">Total </span>
                    {formatAmount(totals[id] ?? 0)}
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id={`report-${id}`}
                aria-label="Nombre"
                inputMode="decimal"
                value={draft.value}
                placeholder="Nombre"
                className="h-8 w-28 text-sm"
                onChange={(event) => patchDraft(id, { value: event.target.value })}
              />
              <Input
                id={`note-${id}`}
                aria-label="Commentaire"
                value={draft.commentaire}
                placeholder="Commentaire"
                className="h-8 min-w-[10rem] flex-1 text-sm"
                onChange={(event) => patchDraft(id, { commentaire: event.target.value })}
              />
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 text-sm text-muted-foreground">
                <FileUp className="h-4 w-4 shrink-0" />
                <span className="max-w-[9rem] truncate">
                  {draft.file ? draft.file.name : "Document"}
                </span>
                <input
                  type="file"
                  className="sr-only"
                  onChange={(event) => patchDraft(id, { file: event.target.files?.[0] ?? null })}
                />
              </label>
              <Button
                type="button"
                size="sm"
                className="h-8"
                disabled={savingId === id}
                onClick={() => void submit(id)}
              >
                {savingId === id ? "Enregistrement…" : "Reporter"}
              </Button>
            </div>
            {history.length > 0 && (
              <ul className="max-h-16 space-y-0.5 overflow-y-auto text-sm leading-5 text-muted-foreground">
                {history.map((report) => (
                  <li key={report.id} className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium text-foreground">{formatAmount(report.value)}</span>
                    {report.commentaire.trim() && <span>{report.commentaire}</span>}
                    {report.storage_path && report.file_name && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        onClick={() => {
                          void openKpiReportDocument(report.storage_path as string).then((url) => {
                            if (url) window.open(url, "_blank", "noopener,noreferrer");
                          });
                        }}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {report.file_name}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
