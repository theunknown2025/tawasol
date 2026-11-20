import { useAuth } from "@/contexts/AuthContext";
import { ROLES } from "@/lib/supabase";
import AccountSettingsCard from "@/components/account/AccountSettingsCard";
import AdminProfilePage from "./AdminProfile/AdminProfilePage";

export default function ProfilPage() {
  const { profile } = useAuth();

  if (profile?.role === ROLES.ADMIN) {
    return <AdminProfilePage />;
  }

  return (
    <div className="p-8">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Profil</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted-foreground">
        {profile?.role === ROLES.SUPER_ADMIN
          ? "Le Super Admin voit ici son compte plateforme (rôle, nom, e-mail de connexion). La fiche organisation détaillée est réservée au rôle Admin : elle décrit une structure, pas le compte Super Admin."
          : "Les informations ci-dessous sont celles du compte connecté."}
      </p>
      <AccountSettingsCard />
    </div>
  );
}
