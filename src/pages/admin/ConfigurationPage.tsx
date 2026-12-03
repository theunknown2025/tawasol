import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, KeyRound, Loader2, LogOut, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  clearOpenAiKey,
  fetchOpenAiKeyStatus,
  fetchOpenAiUsage,
  saveOpenAiKey,
  testOpenAiKey,
  type OpenAiKeyStatus,
  type OpenAiTestResult,
  type UsageReport,
} from "@/lib/openaiConfigApi";

const DAY_OPTIONS = [7, 30, 90] as const;

const SOURCE_LABELS: Record<string, string> = {
  assistant: "Assistant IA",
  description: "Rédaction",
  planification: "Planification",
  publication: "Analyse de publication",
  traduction: "Traduction de la landing",
  "test-cle": "Test de la clé",
  autre: "Autre",
};

const ENDPOINT_LABELS: Record<string, string> = {
  completions: "Chat",
  embeddings: "Embeddings",
  images: "Images",
  audio_speeches: "Audio (parole)",
  audio_transcriptions: "Audio (transcription)",
  moderations: "Modération",
};

function sourceLabel(source: string) {
  return SOURCE_LABELS[source] ?? source;
}

function tokens(value: number) {
  return new Intl.NumberFormat("fr-FR").format(value || 0);
}

function usd(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value || 0);
}

function formatWhen(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

function formatDay(value: string) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export default function ConfigurationPage() {
  const navigate = useNavigate();
  const { profile, refreshProfile, signOut } = useAuth();
  const [accessReady, setAccessReady] = useState(profile?.from_database === true);
  const [status, setStatus] = useState<OpenAiKeyStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [reveal, setReveal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<OpenAiTestResult | null>(null);
  const [days, setDays] = useState<(typeof DAY_OPTIONS)[number]>(30);
  const [usage, setUsage] = useState<UsageReport | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);

  useEffect(() => {
    if (profile?.from_database) {
      setAccessReady(true);
      return;
    }
    let cancelled = false;
    void refreshProfile().finally(() => {
      if (!cancelled) setAccessReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [profile?.from_database, refreshProfile]);

  const loadStatus = useCallback(async () => {
    try {
      setStatus(await fetchOpenAiKeyStatus());
      setStatusError(null);
    } catch (error) {
      setStatusError(error instanceof Error ? error.message : "Impossible de lire la clé.");
    }
  }, []);

  const loadUsage = useCallback(async (period: number) => {
    setUsageLoading(true);
    try {
      setUsage(await fetchOpenAiUsage(period));
      setUsageError(null);
    } catch (error) {
      setUsageError(error instanceof Error ? error.message : "Impossible de lire la consommation.");
    } finally {
      setUsageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessReady || profile?.configuration_access !== true) return;
    void loadStatus();
    void loadUsage(days);
  }, [accessReady, profile?.configuration_access, days, loadStatus, loadUsage]);

  if (!accessReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="animate-pulse text-muted-foreground">Chargement...</p>
      </div>
    );
  }

  if (profile?.configuration_access !== true) {
    return <Navigate to="/admin/portail" replace />;
  }

  const save = async () => {
    const next = apiKey.trim();
    if (!next) {
      toast.error("Collez une clé OpenAI avant d'enregistrer.");
      return;
    }
    setSaving(true);
    try {
      const nextStatus = await saveOpenAiKey(next);
      setStatus(nextStatus);
      setApiKey("");
      setReveal(false);
      setTestResult(null);
      toast.success("Clé enregistrée. Lancez le test pour confirmer qu'elle fonctionne.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
    } finally {
      setSaving(false);
    }
  };

  const clear = async () => {
    setClearing(true);
    try {
      setStatus(await clearOpenAiKey());
      setTestResult(null);
      toast.success("Clé retirée. L'assistant utilisera le secret du serveur s'il existe.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    } finally {
      setClearing(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const result = await testOpenAiKey();
      setTestResult(result);
      if (result.ok) toast.success("La clé OpenAI fonctionne.");
      else toast.error(result.message);
      void loadUsage(days);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test impossible");
    } finally {
      setTesting(false);
    }
  };

  const app = usage?.app;
  const org = usage?.openai;
  const maxDayTokens = Math.max(1, ...(app?.by_day.map((day) => Number(day.total_tokens ?? 0)) ?? [1]));

  return (
    <div className="min-h-screen bg-background">
      <header className="flex h-14 items-center justify-between border-b border-border px-6 md:px-10">
        <button
          type="button"
          onClick={() => navigate("/admin/portail")}
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Configuration
        </button>
        <button
          type="button"
          onClick={() => {
            void signOut().finally(() => navigate("/auth", { replace: true }));
          }}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
          Déconnexion
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Clé OpenAI</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            La clé est stockée côté serveur et n&apos;est plus affichée après l&apos;enregistrement. Elle sert aux
            assistants de Tawasol. Le test vérifie l&apos;accès aux modèles et un vrai appel de chat.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Clé API
            </CardTitle>
            <CardDescription>
              {status?.configured
                ? `Clé active, se termine par ${status.last4}. Mise à jour ${formatWhen(status.updated_at)}.`
                : "Aucune clé enregistrée pour l'instant."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {statusError && <p className="text-sm text-destructive">{statusError}</p>}
            <div className="space-y-2">
              <Label htmlFor="openai-key">{status?.configured ? "Remplacer la clé" : "Nouvelle clé"}</Label>
              <Input
                id="openai-key"
                type={reveal ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="sk-..."
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void save()} disabled={saving}>
                {saving ? "Enregistrement..." : "Enregistrer"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setReveal((value) => !value)}>
                {reveal ? "Masquer" : "Afficher"}
              </Button>
              <Button type="button" variant="outline" onClick={() => void test()} disabled={testing || !status?.configured}>
                {testing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Test...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Tester la clé
                  </>
                )}
              </Button>
              {status?.configured && (
                <Button type="button" variant="outline" onClick={() => void clear()} disabled={clearing}>
                  <Trash2 className="h-4 w-4" />
                  {clearing ? "Retrait..." : "Retirer la clé"}
                </Button>
              )}
            </div>

            {testResult && (
              <div
                className={
                  testResult.ok
                    ? "rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950"
                    : "rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"
                }
              >
                <p className="font-medium">{testResult.message}</p>
                <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-xs uppercase tracking-wide opacity-70">Latence</dt>
                    <dd>{testResult.latency_ms} ms</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide opacity-70">Modèles</dt>
                    <dd>
                      {testResult.models_count}
                      {testResult.has_gpt_4o_mini ? " · gpt-4o-mini disponible" : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide opacity-70">Chat</dt>
                    <dd>
                      HTTP {testResult.chat_status ?? "—"}
                      {testResult.chat_reply ? ` · « ${testResult.chat_reply} »` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide opacity-70">Jetons du test</dt>
                    <dd>
                      {testResult.chat_usage
                        ? `${tokens(testResult.chat_usage.prompt_tokens)} entrée · ${tokens(testResult.chat_usage.completion_tokens)} sortie`
                        : "—"}
                    </dd>
                  </div>
                </dl>
                {testResult.sample_models.length > 0 && (
                  <p className="mt-3 text-xs leading-relaxed opacity-80">
                    Exemples de modèles : {testResult.sample_models.join(", ")}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Consommation</h2>
              <p className="text-sm text-muted-foreground">
                Tawasol journalise chaque appel. Le détail OpenAI couvre toute la clé, y compris hors de cette
                plateforme, lorsque la clé a les droits administrateur.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {DAY_OPTIONS.map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="sm"
                  variant={days === option ? "default" : "outline"}
                  onClick={() => setDays(option)}
                >
                  {option} jours
                </Button>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => void loadUsage(days)} disabled={usageLoading}>
                <RefreshCw className={`h-4 w-4 ${usageLoading ? "animate-spin" : ""}`} />
                Actualiser
              </Button>
            </div>
          </div>

          {usageError && <p className="text-sm text-destructive">{usageError}</p>}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Appels Tawasol" value={tokens(app?.requests ?? 0)} hint={`${tokens(app?.failed ?? 0)} en échec`} />
            <Metric label="Jetons en entrée" value={tokens(app?.prompt_tokens ?? 0)} hint="Prompts envoyés" />
            <Metric label="Jetons en sortie" value={tokens(app?.completion_tokens ?? 0)} hint="Réponses reçues" />
            <Metric
              label="Coût estimé"
              value={usd(Number(app?.estimated_usd ?? 0))}
              hint="Barème public, pas la facture"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Appels par jour</CardTitle>
              <CardDescription>Volume enregistré par Tawasol sur la période.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(app?.by_day.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun appel sur cette période.</p>
              ) : (
                app?.by_day.map((day) => {
                  const width = Math.max(4, Math.round((Number(day.total_tokens ?? 0) / maxDayTokens) * 100));
                  return (
                    <div key={day.day} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm">
                      <span className="text-muted-foreground">{formatDay(day.day ?? "")}</span>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                      </div>
                      <span className="tabular-nums text-muted-foreground">
                        {tokens(Number(day.requests))} appels · {tokens(Number(day.total_tokens ?? 0))} jetons ·{" "}
                        {usd(Number(day.estimated_usd ?? 0))}
                      </span>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <UsageTable
              title="Par fonction"
              description="D'où partent les appels dans Tawasol."
              rows={app?.by_source ?? []}
              label={(row) => sourceLabel(row.source ?? "autre")}
            />
            <UsageTable
              title="Par modèle"
              description="Modèle réellement renvoyé par OpenAI."
              rows={app?.by_model ?? []}
              label={(row) => row.model ?? "inconnu"}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Derniers appels</CardTitle>
              <CardDescription>Les 80 appels les plus récents de la période. Le texte envoyé n&apos;est pas conservé.</CardDescription>
            </CardHeader>
            <CardContent>
              {(app?.recent.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">Aucun appel enregistré.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Fonction</TableHead>
                      <TableHead>Modèle</TableHead>
                      <TableHead>Compte</TableHead>
                      <TableHead className="text-right">Entrée</TableHead>
                      <TableHead className="text-right">Sortie</TableHead>
                      <TableHead>État</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {app?.recent.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>{formatWhen(event.created_at)}</TableCell>
                        <TableCell>{sourceLabel(event.source)}</TableCell>
                        <TableCell>{event.model}</TableCell>
                        <TableCell>{event.email ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{tokens(event.prompt_tokens)}</TableCell>
                        <TableCell className="text-right tabular-nums">{tokens(event.completion_tokens)}</TableCell>
                        <TableCell>
                          {event.ok ? (
                            <Badge variant="secondary">OK</Badge>
                          ) : (
                            <Badge variant="destructive">HTTP {event.http_status ?? "—"}</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compte OpenAI</CardTitle>
              <CardDescription>
                Facturation et usage renvoyés par l&apos;API d&apos;organisation. Une clé projet standard peut faire
                fonctionner le chat sans autoriser cette lecture.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {org?.message && <p className="text-sm text-muted-foreground">{org.message}</p>}
              {org?.available && (
                <>
                  <Metric label="Total facturé sur la période" value={usd(org.total_usd ?? 0)} hint="Montant OpenAI" />
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Par jour</h3>
                      {org.costs_by_day.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Aucune ligne de coût.</p>
                      ) : (
                        <ul className="space-y-1 text-sm">
                          {org.costs_by_day.map((row) => (
                            <li key={row.day} className="flex justify-between gap-3">
                              <span>{formatDay(row.day)}</span>
                              <span className="tabular-nums">{usd(row.usd)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm font-medium">Par ligne de facture</h3>
                      {org.costs_by_line.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Aucune ligne de facture.</p>
                      ) : (
                        <ul className="space-y-1 text-sm">
                          {org.costs_by_line.map((row) => (
                            <li key={row.line} className="flex justify-between gap-3">
                              <span>{row.line}</span>
                              <span className="tabular-nums">{usd(row.usd)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="mb-2 text-sm font-medium">Usage par API et modèle</h3>
                    {org.by_endpoint.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Aucun usage détaillé renvoyé.</p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>API</TableHead>
                            <TableHead>Modèle</TableHead>
                            <TableHead className="text-right">Requêtes</TableHead>
                            <TableHead className="text-right">Entrée</TableHead>
                            <TableHead className="text-right">Sortie</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {org.by_endpoint.map((row) => (
                            <TableRow key={`${row.endpoint}-${row.model}`}>
                              <TableCell>{ENDPOINT_LABELS[row.endpoint] ?? row.endpoint}</TableCell>
                              <TableCell>{row.model}</TableCell>
                              <TableCell className="text-right tabular-nums">{tokens(row.requests)}</TableCell>
                              <TableCell className="text-right tabular-nums">{tokens(row.input_tokens)}</TableCell>
                              <TableCell className="text-right tabular-nums">{tokens(row.output_tokens)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function UsageTable({
  title,
  description,
  rows,
  label,
}: {
  title: string;
  description: string;
  rows: UsageReport["app"]["by_source"];
  label: (row: UsageReport["app"]["by_source"][number]) => string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune donnée.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Libellé</TableHead>
                <TableHead className="text-right">Appels</TableHead>
                <TableHead className="text-right">Jetons</TableHead>
                <TableHead className="text-right">Estimé</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={label(row)}>
                  <TableCell>{label(row)}</TableCell>
                  <TableCell className="text-right tabular-nums">{tokens(Number(row.requests))}</TableCell>
                  <TableCell className="text-right tabular-nums">{tokens(Number(row.total_tokens ?? 0))}</TableCell>
                  <TableCell className="text-right tabular-nums">{usd(Number(row.estimated_usd ?? 0))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
