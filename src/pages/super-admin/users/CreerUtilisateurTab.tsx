import { useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUsers } from "@/hooks/useUsers";
import { ROLE_LABELS, type UserRole } from "@/lib/supabase";
import { generatePassword } from "@/lib/generatePassword";
import { toast } from "sonner";
import { Copy, Download, FileSpreadsheet, KeyRound } from "lucide-react";
import {
  downloadCreatedCredentials,
  downloadUserImportTemplate,
  parseUserExcel,
  type UserImportRow,
} from "./userExcelImport";

const INITIAL_FORM = {
  full_name: "",
  email: "",
  phone: "",
  address: "",
  role: "" as "" | UserRole,
  password: "",
  confirmPassword: "",
  configurationAccess: false,
};

type IssuedAccount = {
  full_name: string;
  email: string;
  role: string;
  phone: string;
  password: string;
  ok: boolean;
  error?: string;
};

function friendlyCreateError(message: string): string {
  if (/already been registered|already exists|déjà utilisé/i.test(message)) {
    return "Un utilisateur avec cet email existe déjà";
  }
  return message;
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Mot de passe copié");
  } catch {
    toast.error("Impossible de copier le mot de passe");
  }
}

export function CreerUtilisateurTab() {
  const {
    createUser,
    createUserLoading,
    createUserError,
    refetch,
    checkUserEmailExists,
    importUsers,
    setConfigurationAccessByEmail,
  } = useUsers();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [revealPassword, setRevealPassword] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [issuedAccount, setIssuedAccount] = useState<IssuedAccount | null>(null);
  const [importPreview, setImportPreview] = useState<UserImportRow[] | null>(null);
  const [importFileName, setImportFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState("");
  const [importResults, setImportResults] = useState<IssuedAccount[] | null>(null);

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setRevealPassword(false);
  };

  const handleGenerate = () => {
    const password = generatePassword();
    setForm((current) => ({ ...current, password, confirmPassword: password }));
    setRevealPassword(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas");
      return;
    }
    if (form.password.length < 6) {
      toast.error("Le mot de passe doit contenir au moins 6 caractères");
      return;
    }
    if (!form.role) {
      toast.error("Sélectionnez un rôle");
      return;
    }

    setCheckingEmail(true);
    try {
      const exists = await checkUserEmailExists(form.email);
      if (exists) {
        toast.error("Un utilisateur avec cet email existe déjà");
        return;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Impossible de vérifier l'email");
      return;
    } finally {
      setCheckingEmail(false);
    }

    try {
      await createUser({
        email: form.email.trim(),
        password: form.password,
        full_name: form.full_name.trim(),
        role: form.role,
        phone: form.phone || undefined,
        address: form.address || undefined,
      });
      setIssuedAccount({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        role: ROLE_LABELS[form.role],
        phone: form.phone,
        password: form.password,
        ok: true,
      });
      if (form.role === "super_admin") {
        try {
          await setConfigurationAccessByEmail(form.email.trim(), form.configurationAccess);
        } catch (err) {
          toast.error(
            err instanceof Error
              ? `Compte créé, mais l'accès Configuration n'a pas été enregistré : ${err.message}`
              : "Compte créé, mais l'accès Configuration n'a pas été enregistré"
          );
        }
      }
      toast.success("Utilisateur créé et approuvé. Il peut se connecter immédiatement.");
      resetForm();
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? friendlyCreateError(err.message) : "Erreur lors de la création");
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setImportResults(null);
    try {
      const buffer = await file.arrayBuffer();
      const rows = parseUserExcel(buffer);
      setImportPreview(rows);
      setImportFileName(file.name);
    } catch (err) {
      setImportPreview(null);
      setImportFileName("");
      toast.error(err instanceof Error ? err.message : "Fichier Excel illisible");
    }
  };

  const handleImport = async () => {
    const valid = (importPreview ?? []).filter((row): row is UserImportRow & { role: UserRole } => !row.error && !!row.role);
    if (valid.length === 0) {
      toast.error("Aucune ligne valide à importer");
      return;
    }
    setImporting(true);
    setImportProgress(`Création 0 / ${valid.length}`);
    try {
      const results = await importUsers(
        valid.map((row) => ({
          full_name: row.full_name,
          email: row.email,
          role: row.role,
          phone: row.phone || undefined,
        }))
      );
      setImportProgress("");
      setImportResults(
        results.map((row) => ({
          ...row,
          role: ROLE_LABELS[row.role],
          error: row.error ? friendlyCreateError(row.error) : undefined,
        }))
      );
      const okCount = results.filter((row) => row.ok).length;
      toast.success(`${okCount} compte${okCount > 1 ? "s" : ""} créé${okCount > 1 ? "s" : ""} et approuvé${okCount > 1 ? "s" : ""}`);
      setImportPreview(null);
      setImportFileName("");
      if (fileRef.current) fileRef.current.value = "";
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'import");
    } finally {
      setImporting(false);
      setImportProgress("");
    }
  };

  const validCount = (importPreview ?? []).filter((row) => !row.error).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Nouveau utilisateur</CardTitle>
          <CardDescription>
            Le compte est approuvé dans l&apos;authentification : l&apos;utilisateur peut se connecter tout de suite, sans e-mail de confirmation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {issuedAccount && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-medium">Compte créé — communiquez ce mot de passe à {issuedAccount.full_name}</p>
              <p className="mt-1">{issuedAccount.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded bg-white px-2 py-1 font-mono">{issuedAccount.password}</code>
                <Button type="button" size="sm" variant="outline" onClick={() => void copyText(issuedAccount.password)}>
                  <Copy className="h-4 w-4" />
                  Copier
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="full_name">Nom complet</Label>
              <Input
                id="full_name"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                placeholder="Jean Dupont"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="jean@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Tél</Label>
              <Input
                id="phone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+212 6 12 34 56 78"
              />
            </div>
            <div className="space-y-2">
              <Label>Rôle</Label>
              <Select
                value={form.role}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    role: v as UserRole,
                    configurationAccess: v === "super_admin" ? f.configurationAccess : false,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un rôle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="super_admin">{ROLE_LABELS.super_admin}</SelectItem>
                  <SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
                  <SelectItem value="member">{ROLE_LABELS.member}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.role === "super_admin" && (
              <div className="space-y-2 sm:col-span-2">
                <Label>Configuration</Label>
                <Select
                  value={form.configurationAccess ? "oui" : "non"}
                  onValueChange={(value) =>
                    setForm((current) => ({ ...current, configurationAccess: value === "oui" }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="oui">Oui</SelectItem>
                    <SelectItem value="non">Non</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Oui ajoute le carré Configuration sur le portail, pour gérer la clé OpenAI.
                </p>
              </div>
            )}
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Adresse</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Adresse (facultatif)"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password">Mot de passe</Label>
                <Button type="button" variant="outline" size="sm" onClick={handleGenerate}>
                  <KeyRound className="h-4 w-4" />
                  Générer
                </Button>
              </div>
              <Input
                id="password"
                type={revealPassword ? "text" : "password"}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="••••••••"
                required
                minLength={6}
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
              <Input
                id="confirmPassword"
                type={revealPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                placeholder="••••••••"
                required
                autoComplete="new-password"
              />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={createUserLoading || checkingEmail}>
                {checkingEmail ? "Vérification email..." : createUserLoading ? "Création..." : "Ajouter l'utilisateur"}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Réinitialiser
              </Button>
            </div>
            {createUserError && (
              <p className="text-sm text-destructive sm:col-span-2">{friendlyCreateError(createUserError)}</p>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Importer une feuille Excel
          </CardTitle>
          <CardDescription>
            Colonnes : nom complet, email, rôle (super admin, admin, membre), tél. Un mot de passe est généré pour chaque compte, déjà approuvé.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={downloadUserImportTemplate}>
              <Download className="h-4 w-4" />
              Télécharger le modèle
            </Button>
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={importing}>
              Choisir un fichier
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            {importFileName && <span className="self-center text-sm text-muted-foreground">{importFileName}</span>}
          </div>

          {importPreview && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {validCount} ligne{validCount > 1 ? "s" : ""} valide{validCount > 1 ? "s" : ""} sur {importPreview.length}.
              </p>
              <div className="max-h-72 overflow-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="px-3 py-2 font-medium">Nom</th>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">Rôle</th>
                      <th className="px-3 py-2 font-medium">Tél</th>
                      <th className="px-3 py-2 font-medium">Contrôle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.map((row) => (
                      <tr key={`${row.line}-${row.email}`} className={row.error ? "bg-destructive/5" : undefined}>
                        <td className="px-3 py-2">{row.full_name || "—"}</td>
                        <td className="px-3 py-2">{row.email || "—"}</td>
                        <td className="px-3 py-2">{row.role ? ROLE_LABELS[row.role] : "—"}</td>
                        <td className="px-3 py-2">{row.phone || "—"}</td>
                        <td className="px-3 py-2 text-destructive">{row.error ?? "Prêt"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button type="button" onClick={() => void handleImport()} disabled={importing || validCount === 0}>
                {importing ? importProgress || "Import..." : `Créer ${validCount} compte${validCount > 1 ? "s" : ""}`}
              </Button>
            </div>
          )}

          {importResults && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">Mots de passe générés</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!importResults.some((row) => row.ok)}
                  onClick={() =>
                    downloadCreatedCredentials(
                      importResults.filter((row) => row.ok).map((row) => ({
                        full_name: row.full_name,
                        email: row.email,
                        role: row.role,
                        phone: row.phone,
                        password: row.password,
                      }))
                    )
                  }
                >
                  <Download className="h-4 w-4" />
                  Télécharger les mots de passe
                </Button>
              </div>
              <div className="max-h-80 overflow-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr>
                      <th className="px-3 py-2 font-medium">Nom</th>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">Mot de passe</th>
                      <th className="px-3 py-2 font-medium">Résultat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importResults.map((row) => (
                      <tr key={row.email} className={row.ok ? undefined : "bg-destructive/5"}>
                        <td className="px-3 py-2">{row.full_name}</td>
                        <td className="px-3 py-2">{row.email}</td>
                        <td className="px-3 py-2">
                          {row.ok ? (
                            <span className="inline-flex items-center gap-2">
                              <code className="font-mono">{row.password}</code>
                              <button type="button" title="Copier" onClick={() => void copyText(row.password)}>
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-2">{row.ok ? "Approuvé" : row.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
