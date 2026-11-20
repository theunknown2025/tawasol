import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      if (sessionData.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setInfo("Mot de passe mis à jour. Vous pouvez vous connecter.");
    window.setTimeout(() => navigate("/auth", { replace: true }), 1200);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-8">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Nouveau mot de passe</h1>
          <p className="mt-2 text-muted-foreground">
            Choisissez un mot de passe pour le compte associé au lien reçu par e-mail. Cette
            procédure vaut aussi pour le Super Admin.
          </p>
        </div>
        {!ready ? (
          <p className="text-sm text-muted-foreground">
            Ouverture du lien de réinitialisation… Si rien ne se passe, redemandez un lien depuis la
            page de connexion.
          </p>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-4">
            {error && <p className="text-sm text-destructive">{error}</p>}
            {info && <p className="text-sm text-emerald-600">{info}</p>}
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nouveau mot de passe"
              autoComplete="new-password"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card"
            />
            <input
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirmer le mot de passe"
              autoComplete="new-password"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
            >
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </form>
        )}
        <Link to="/auth" className="text-sm text-primary underline">
          Retour à la connexion
        </Link>
      </div>
    </div>
  );
}
