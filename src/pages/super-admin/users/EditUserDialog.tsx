import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import type { Profile, UserRole } from "@/lib/supabase";
import { ROLE_LABELS, VALID_ROLES } from "@/lib/supabase";

interface EditUserDialogProps {
  user: Profile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (payload: {
    user_id: string;
    full_name: string;
    role: UserRole;
    phone: string | null;
    address: string | null;
    email: string;
    password?: string;
    configuration_access: boolean;
  }) => Promise<unknown>;
}

export function EditUserDialog({ user, open, onOpenChange, onSave }: EditUserDialogProps) {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<UserRole | "">("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [configurationAccess, setConfigurationAccess] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (user) {
      setFullName(user.full_name ?? "");
      setEmail(user.email ?? "");
      setRole(user.role);
      setPhone(user.phone ?? "");
      setAddress(user.address ?? "");
      setPassword("");
      setConfirmPassword("");
      setConfigurationAccess(user.configuration_access === true);
      setError(null);
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !role) return;
    const nextPassword = password.trim();
    if (nextPassword || confirmPassword.trim()) {
      if (nextPassword.length < 6) {
        setError("Le mot de passe doit contenir au moins 6 caractères");
        return;
      }
      if (nextPassword !== confirmPassword.trim()) {
        setError("Les mots de passe ne correspondent pas");
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        user_id: user.user_id,
        full_name: fullName || email || user.email,
        email: email.trim(),
        role,
        phone: phone || null,
        address: address || null,
        password: nextPassword || undefined,
        configuration_access: role === "super_admin" && configurationAccess,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la mise à jour");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Modifier l'utilisateur</DialogTitle>
          <DialogDescription>Mettre à jour les informations du compte.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit_full_name">Nom complet</Label>
            <Input
              id="edit_full_name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nom complet"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit_email">E-mail de connexion</Label>
            <Input
              id="edit_email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">
              Valable pour tous les rôles, y compris Super Admin. L&apos;ancienne adresse ne permet
              plus de se connecter.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit_phone">Téléphone</Label>
            <Input
              id="edit_phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+33 6 12 34 56 78"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit_address">Adresse</Label>
            <Input
              id="edit_address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Adresse complète"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit_password">Nouveau mot de passe</Label>
            <Input
              id="edit_password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Laisser vide pour ne pas changer"
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit_confirm_password">Confirmer le mot de passe</Label>
            <Input
              id="edit_confirm_password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirmer le nouveau mot de passe"
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-2">
            <Label>Rôle</Label>
            <Select
              value={role}
              onValueChange={(v) => setRole(v as UserRole)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un rôle" />
              </SelectTrigger>
              <SelectContent>
                {VALID_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {role === "super_admin" && (
            <div className="space-y-2">
              <Label>Configuration</Label>
              <Select
                value={configurationAccess ? "oui" : "non"}
                onValueChange={(value) => setConfigurationAccess(value === "oui")}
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
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={saving || !role}>
              {saving ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

