import { useEffect, useState } from "react";
import { Pencil, Trash2, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Profile } from "@/lib/supabase";
import type { ChatConversation } from "@/lib/messagingApi";
import {
  deleteGroup,
  listConversationMemberIds,
  removeGroupMember,
  renameGroup,
} from "@/lib/messagingApi";

function labelOf(profile: Profile | undefined, userId: string) {
  return profile?.full_name?.trim() || profile?.email || userId;
}

export function GroupConversationActions({
  conversation,
  myId,
  isSuperAdmin,
  profileByUserId,
  onChanged,
  onDeleted,
}: {
  conversation: ChatConversation;
  myId: string;
  isSuperAdmin: boolean;
  profileByUserId: Map<string, Profile>;
  onChanged: () => Promise<void> | void;
  onDeleted: () => void;
}) {
  const canManage = isSuperAdmin || conversation.created_by === myId;
  const [renameOpen, setRenameOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [title, setTitle] = useState(conversation.title ?? "");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTitle(conversation.title ?? "");
  }, [conversation.id, conversation.title]);

  if (!canManage) return null;

  const loadMembers = async () => {
    const ids = await listConversationMemberIds(conversation.id);
    setMemberIds(ids);
    setMembersOpen(true);
  };

  const saveTitle = async () => {
    setBusy(true);
    try {
      await renameGroup(conversation.id, title);
      await onChanged();
      setRenameOpen(false);
      toast.success("Nom du groupe mis à jour");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Impossible de renommer le groupe");
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (userId: string) => {
    setBusy(true);
    try {
      await removeGroupMember(conversation.id, userId);
      setMemberIds((prev) => prev.filter((id) => id !== userId));
      await onChanged();
      toast.success("Membre retiré du groupe");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Impossible de retirer le membre");
    } finally {
      setBusy(false);
    }
  };

  const removeConversation = async () => {
    if (!confirm("Supprimer ce groupe et ses messages ?")) return;
    setBusy(true);
    try {
      await deleteGroup(conversation.id);
      toast.success("Groupe supprimé");
      onDeleted();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Impossible de supprimer le groupe");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setRenameOpen(true)}>
          <Pencil className="w-4 h-4 mr-1.5" />
          Renommer
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadMembers()}>
          <Users className="w-4 h-4 mr-1.5" />
          Membres
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => void removeConversation()} disabled={busy}>
          <Trash2 className="w-4 h-4 mr-1.5 text-destructive" />
          Supprimer
        </Button>
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renommer le groupe</DialogTitle>
            <DialogDescription>Le nouveau nom est visible par tous les membres.</DialogDescription>
          </DialogHeader>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
              Annuler
            </Button>
            <Button type="button" disabled={busy || !title.trim()} onClick={() => void saveTitle()}>
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={membersOpen} onOpenChange={setMembersOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Membres du groupe</DialogTitle>
            <DialogDescription>Retirez un membre. Le créateur et le Super Admin peuvent le faire.</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 max-h-72 overflow-y-auto">
            {memberIds.map((id) => {
              const profile = profileByUserId.get(id);
              return (
                <li key={id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium truncate">{labelOf(profile, id)}</span>
                    <span className="block text-xs text-muted-foreground truncate">{profile?.email}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void removeMember(id)}
                  >
                    <UserMinus className="w-4 h-4 mr-1" />
                    Retirer
                  </Button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
