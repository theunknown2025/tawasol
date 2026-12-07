import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Mail, Pencil } from "lucide-react";
import { useUsers } from "@/hooks/useUsers";
import { usePasswordResetRequests } from "@/hooks/usePasswordResetRequests";
import { useAuth } from "@/contexts/AuthContext";
import { ROLE_LABELS, supabase, type Profile } from "@/lib/supabase";
import { PASSWORD_RESET_REDIRECT, sendPasswordResetEmail } from "@/lib/usersApi";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ViewUserDialog } from "./ViewUserDialog";
import { EditUserDialog } from "./EditUserDialog";
import { UserSuspendAction, UserSuspendConfirmRow } from "./UserSuspendAction";
import { UserDeleteAction, UserDeleteConfirmRow } from "./UserDeleteAction";

const formatDate = (s: string) => new Date(s).toLocaleDateString("fr-FR");
const COL_COUNT = 7;

type PendingAction = { type: "suspend" | "delete"; user: Profile };

export function ListeUtilisateursTab() {
  const { user: currentUser } = useAuth();
  const {
    profiles,
    loading,
    updateUser,
    suspendUser,
    suspendUserLoading,
    deleteUser,
    deleteUserLoading,
    setUserPassword,
  } = useUsers();
  const { pendingUserIds, count: resetRequestCount, resolve: resolveResetRequest } = usePasswordResetRequests();
  const [viewUser, setViewUser] = useState<Profile | null>(null);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [resetSendingId, setResetSendingId] = useState<string | null>(null);

  const actionBusy = suspendUserLoading || deleteUserLoading;

  const orderedProfiles = [...profiles].sort((a, b) => {
    const aPending = pendingUserIds.has(a.user_id) ? 0 : 1;
    const bPending = pendingUserIds.has(b.user_id) ? 0 : 1;
    return aPending - bPending;
  });

  const handleSaveUser = async (payload: {
    user_id: string;
    full_name: string;
    role: Profile["role"];
    phone: string | null;
    address: string | null;
    email: string;
    password?: string;
    configuration_access: boolean;
  }) => {
    if (payload.password) {
      await setUserPassword({ user_id: payload.user_id, password: payload.password });
      try {
        await resolveResetRequest(payload.user_id);
      } catch {
        /* La ligne peut rester jaune jusqu'au prochain rafraîchissement. */
      }
    }
    await updateUser({
      user_id: payload.user_id,
      full_name: payload.full_name,
      role: payload.role,
      phone: payload.phone,
      address: payload.address,
      email: payload.email,
      configuration_access: payload.configuration_access,
    });
    toast.success(payload.password ? "Compte et mot de passe mis à jour" : "Compte mis à jour");
  };

  const handleSendResetEmail = async (target: Profile) => {
    setResetSendingId(target.user_id);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Non connecté");
        return;
      }
      const { error } = await sendPasswordResetEmail(
        session.access_token,
        target.user_id,
        PASSWORD_RESET_REDIRECT
      );
      if (error) {
        toast.error(error);
        return;
      }
      try {
        await resolveResetRequest(target.user_id);
      } catch {
        /* Le lien est parti ; le surlignage peut rester jusqu'au rafraîchissement. */
      }
      toast.success("E-mail de réinitialisation envoyé");
    } finally {
      setResetSendingId(null);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!pending || pending.type !== "suspend") return;
    const target = pending.user;
    if (currentUser?.id === target.user_id && target.is_active !== false) {
      toast.error("Vous ne pouvez pas suspendre votre propre compte");
      setPending(null);
      return;
    }
    try {
      const nextActive = target.is_active === false;
      await suspendUser({ user_id: target.user_id, is_active: nextActive });
      toast.success(nextActive ? "Compte réactivé" : "Compte suspendu");
      setPending(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de la suspension");
    }
  };

  const handleConfirmDelete = async () => {
    if (!pending || pending.type !== "delete") return;
    const target = pending.user;
    if (currentUser?.id === target.user_id) {
      toast.error("Vous ne pouvez pas supprimer votre propre compte");
      setPending(null);
      return;
    }
    setDeleteError(null);
    try {
      await deleteUser(target.user_id);
      toast.success("Compte supprimé");
      setPending(null);
      setDeleteError(null);
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message.trim()
          : "Erreur lors de la suppression";
      setDeleteError(message);
      toast.error(message);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Liste utilisateur</CardTitle>
        <CardDescription>
          Les comptes en jaune ont demandé un mot de passe oublié.
          {resetRequestCount > 0
            ? ` ${resetRequestCount} demande${resetRequestCount > 1 ? "s" : ""} en attente.`
            : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-muted-foreground">Chargement...</p>
        ) : profiles.length === 0 ? (
          <p className="text-muted-foreground">Aucun utilisateur pour le moment.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Tél</TableHead>
                <TableHead>Adresse</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead>Créé le</TableHead>
                <TableHead className="w-[160px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderedProfiles.map((p) => {
                const isPendingRow = pending?.user.user_id === p.user_id;
                const isSuspended = p.is_active === false;
                const resetPending = pendingUserIds.has(p.user_id);

                if (isPendingRow && pending.type === "suspend") {
                  return (
                    <UserSuspendConfirmRow
                      key={p.user_id}
                      user={p}
                      colSpan={COL_COUNT}
                      loading={suspendUserLoading}
                      onConfirm={() => void handleConfirmSuspend()}
                      onCancel={() => setPending(null)}
                    />
                  );
                }

                if (isPendingRow && pending.type === "delete") {
                  return (
                    <UserDeleteConfirmRow
                      key={p.user_id}
                      user={p}
                      colSpan={COL_COUNT}
                      loading={deleteUserLoading}
                      error={deleteError}
                      onConfirm={() => void handleConfirmDelete()}
                      onCancel={() => {
                        setDeleteError(null);
                        setPending(null);
                      }}
                    />
                  );
                }

                return (
                  <TableRow
                    key={p.user_id}
                    className={cn(
                      isSuspended && "opacity-75",
                      resetPending && "bg-yellow-100 hover:bg-yellow-100"
                    )}
                  >
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{p.full_name ?? "—"}</span>
                        {resetPending && (
                          <Badge className="shrink-0 border-yellow-400 bg-yellow-300 text-yellow-950 hover:bg-yellow-300">
                            Mot de passe oublié
                          </Badge>
                        )}
                        {isSuspended && (
                          <Badge variant="destructive" className="shrink-0">
                            Suspendu
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{p.email}</TableCell>
                    <TableCell>{p.phone ?? "—"}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{p.address ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <span>{ROLE_LABELS[p.role]}</span>
                        {p.role === "super_admin" && p.configuration_access && (
                          <Badge variant="secondary">Configuration</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{formatDate(p.created_at)}</TableCell>
                    <TableCell className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Afficher"
                        disabled={!!pending || actionBusy}
                        onClick={() => setViewUser(p)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Envoyer l'e-mail de réinitialisation"
                        disabled={!!pending || actionBusy || resetSendingId === p.user_id}
                        onClick={() => void handleSendResetEmail(p)}
                      >
                        <Mail className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Modifier"
                        disabled={!!pending || actionBusy}
                        onClick={() => setEditUser(p)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <UserSuspendAction
                        user={p}
                        disabled={!!pending || actionBusy}
                        onRequest={() => setPending({ type: "suspend", user: p })}
                      />
                      <UserDeleteAction
                        disabled={!!pending || actionBusy}
                        onRequest={() => {
                          setDeleteError(null);
                          setPending({ type: "delete", user: p });
                        }}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <ViewUserDialog
        user={viewUser}
        open={!!viewUser}
        passwordResetPending={!!viewUser && pendingUserIds.has(viewUser.user_id)}
        onOpenChange={(open) => !open && setViewUser(null)}
      />

      <EditUserDialog
        user={editUser}
        open={!!editUser}
        onOpenChange={(open) => !open && setEditUser(null)}
        onSave={handleSaveUser}
      />
    </Card>
  );
}
