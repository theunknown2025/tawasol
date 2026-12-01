import { useLocation, useNavigate } from "react-router-dom";
import { Users, UserPlus, List } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreerUtilisateurTab } from "./users/CreerUtilisateurTab";
import { ListeUtilisateursTab } from "./users/ListeUtilisateursTab";
import { usePasswordResetRequests } from "@/hooks/usePasswordResetRequests";

export default function SuperAdminUsersPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { count } = usePasswordResetRequests();
  const tab = pathname.endsWith("/nouveau") ? "creer" : "liste";

  return (
    <div className="p-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-2 rounded-xl bg-amber-500/10">
          <Users className="text-amber-600" size={24} />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Gestion utilisateurs</h1>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          navigate(value === "creer" ? "/admin/users/nouveau" : "/admin/users");
        }}
      >
        <TabsList className="mb-6">
          <TabsTrigger value="creer" className="gap-2">
            <UserPlus size={18} />
            Nouveau utilisateur
          </TabsTrigger>
          <TabsTrigger value="liste" className="gap-2">
            <List size={18} />
            Liste utilisateur
            {count > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow-400 px-1 text-[11px] font-bold text-yellow-950">
                {count}
              </span>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="liste">
          <ListeUtilisateursTab />
        </TabsContent>
        <TabsContent value="creer">
          <CreerUtilisateurTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
