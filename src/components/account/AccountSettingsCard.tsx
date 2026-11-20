import { useEffect, useState } from "react";
import { User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { ROLE_LABELS, ROLES, supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ROLE_HINT: Record<string, string> = {
  [ROLES.SUPER_ADMIN]:
    "Super Admin : compte plateforme. Il gère les utilisateurs, les outils et l'ensemble des espaces. Cette fiche affiche l'identité du compte de connexion (nom, e-mail, rôle).",
  [ROLES.ADMIN]:
    "Admin : compte d'organisation. L'identité ci-dessous (rôle, nom, e-mail de connexion) vient du compte utilisateur. Elle est distincte de l'e-mail de contact indiqué dans la fiche organisation.",
  [ROLES.MEMBER]:
    "Membre : compte utilisateur. Le rôle, le nom et l'e-mail de connexion ci-dessous sont ceux enregistrés pour ce compte.",
};

export default function AccountSettingsCard({ note }: { note?: string }) {
  const { user, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? "");
    setEmail(profile?.email ?? user?.email ?? "");
  }, [profile, user?.email]);

  if (!profile || !user) return null;

  const roleLabel = ROLE_LABELS[profile.role] ?? profile.role;

  const save = async () => {
    const nextEmail = email.trim().toLowerCase();
    if (!nextEmail.includes("@")) {
      toast.error("Adresse e-mail invalide");
      return;
    }
    setSaving(true);
    const { error } = await supabase.rpc("set_account_email", {
      p_user_id: user.id,
      p_email: nextEmail,
      p_full_name: fullName.trim() || nextEmail,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refreshProfile();
    toast.success("Compte mis à jour. La prochaine connexion utilise le nouvel e-mail.");
  };

  return (
    <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-2">
          <User className="text-primary" size={22} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground">Compte</h2>
          <p className="text-sm text-muted-foreground">
            {note ?? ROLE_HINT[profile.role]}
          </p>
        </div>
        <Badge variant="secondary" className="text-sm">
          {roleLabel}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="account-name">Nom</Label>
          <Input id="account-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="account-email">E-mail de connexion</Label>
          <Input
            id="account-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Rôle du compte : {roleLabel}. Modifier l&apos;e-mail met à jour la connexion : l&apos;ancienne
        adresse ne permet plus de se connecter.
      </p>
      <Button type="button" className="mt-4" onClick={() => void save()} disabled={saving}>
        {saving ? "Enregistrement…" : "Enregistrer le compte"}
      </Button>
    </div>
  );
}
