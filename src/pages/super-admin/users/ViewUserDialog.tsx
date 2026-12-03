import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Profile } from "@/lib/supabase";
import { ROLE_LABELS } from "@/lib/supabase";

interface ViewUserDialogProps {
  user: Profile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  passwordResetPending?: boolean;
}

const formatDate = (s: string) => new Date(s).toLocaleDateString("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function ViewUserDialog({ user, open, onOpenChange, passwordResetPending }: ViewUserDialogProps) {
  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Détails de l'utilisateur</DialogTitle>
          <DialogDescription>Informations du compte</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          {passwordResetPending && (
            <div className="rounded-lg border border-yellow-300 bg-yellow-100 px-3 py-2 text-yellow-950">
              Demande de mot de passe oublié en attente.
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-muted-foreground">Nom complet</p>
            <p>{user.full_name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Email</p>
            <p>{user.email}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Téléphone</p>
            <p>{user.phone ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Adresse</p>
            <p className="break-words">{user.address ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Rôle</p>
            <p>{ROLE_LABELS[user.role]}</p>
          </div>
          {user.role === "super_admin" && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Configuration</p>
              <p>{user.configuration_access ? "Oui" : "Non"}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-muted-foreground">Créé le</p>
            <p>{formatDate(user.created_at)}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

