import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { PublicLocaleLayout } from "@/contexts/LandingLocaleContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import GoogleAnalytics from "./components/GoogleAnalytics";
import AppLayout from "./components/layout/AppLayout";
import LpManagerLayout from "./pages/super-admin/LP_Manager/LpManagerLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthPage from "./pages/auth/AuthPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import PlatformLiveSync from "./components/live/PlatformLiveSync";
import AdminPortailPage from "./pages/admin/AdminPortailPage";
import ConfigurationPage from "./pages/admin/ConfigurationPage";
import NotFound from "./pages/NotFound";
import { isSupabaseConfigured, ROLES } from "@/lib/supabase";
import MissingSupabaseConfigPage from "./pages/MissingSupabaseConfigPage";

// Admin pages (super_admin + admin)
import AdminDashboardPage from "./pages/admin/DashboardPage";
import AdminProfilPage from "./pages/admin/ProfilPage";
import AdminMurPage from "./pages/admin/MurPage";
import AdminGestionPersonnelPage from "./pages/admin/GestionPersonnelPage";
import AdminGestionProjetPage from "./pages/admin/GestionProjetPage";
import ProjetsPmoRoute from "./pages/admin/ProjetsPmoRoute";
import AdminPublicationsPage from "./pages/admin/PublicationsPage";
import AdminEvenementsPage from "./pages/admin/evenements";
import EditEvenementPage from "./pages/admin/evenements/EditEvenementPage";
import AdminMessageriePage from "./pages/admin/MessageriePage";
import WhatsappManagerPage from "./pages/admin/whatsapp-manager/WhatsappManagerPage";
import GreenApiMessagingPage from "./pages/admin/whatsapp-greenapi/GreenApiMessagingPage";
import AdminBlogsPage from "./pages/admin/blog/BlogsAdminPage";
import GestionFormPage from "./pages/admin/gestion-form";

// Super Admin only
import SuperAdminUsersPage from "./pages/super-admin/SuperAdminUsersPage";
import AssistantIAPage from "./pages/super-admin/AssistantIAPage";
import MediaManagerPage from "./pages/super-admin/MediaManagerPage";
import PMOPage from "./pages/super-admin/PMOPage";
import ProjetDashboardsPage from "./pages/super-admin/ProjetDashboardsPage";
import LpProfilePage from "./pages/super-admin/LP_Manager/LpProfilePage";
import LpLibraryPage from "./pages/super-admin/LP_Manager/LibraryManager/LpLibraryPage";
import LpBilanPage from "./pages/super-admin/LP_Manager/BilanManager/LpBilanPage";
import LpProjetsPage from "./pages/super-admin/LP_Manager/ProjetsManager/LpProjetsPage";
import LpDashboardPage from "./pages/super-admin/LP_Manager/LpDashboardPage";
import BarometrePage from "./pages/super-admin/LP_Manager/BarometrePage";
import BarometreEditCooperativePage from "./pages/super-admin/LP_Manager/Barometre/BarometreEditCooperativePage";
import CartographieInfoRequestsPage from "./pages/super-admin/LP_Manager/CartographieDemandes/CartographieInfoRequestsPage";
import BarometreStatsPage from "./pages/super-admin/LP_Manager/BarometreStats/BarometreStatsPage";
import LpEditorLayout from "./pages/super-admin/LP_Manager/LpEditorLayout";
import HeaderEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/HeaderEditorPage";
import HeroEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/HeroEditorPage";
import MotDuPresidentEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/MotDuPresidentEditorPage";
import AProposDuRemessEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/AProposDuRemessEditorPage";
import RemessEnChiffresEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/RemessEnChiffresEditorPage";
import EquipeRemessEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/EquipeRemessEditorPage";
import EquipeEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/EquipeEditorPage";
import NosMembresEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/NosMembresEditorPage";
import NosPartenairesEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/NosPartenairesEditorPage";
import NosEvenementsEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/NosEvenementsEditorPage";
import GalerieEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/GalerieEditorPage";
import ArticlesEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/ArticlesEditorPage";
import BilanRemessEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/BilanRemessEditorPage";
import ProjetsEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/ProjetsEditorPage";
import ContacterNousEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/ContacterNousEditorPage";
import FooterEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/FooterEditorPage";
import SectionVisibilityEditorPage from "./pages/super-admin/LP_Manager/LPManager/sections/SectionVisibilityEditorPage";
import TraducteurPage from "./pages/super-admin/LP_Manager/LPManager/sections/TraducteurPage";
import PublicLibraryPage from "./pages/public-library/PublicLibraryPage";
import PublicArticlePage from "./pages/public-library/PublicArticlePage";
import PublicBilanPage from "./pages/public-bilan/PublicBilanPage";
import PublicBilanDetailPage from "./pages/public-bilan/PublicBilanDetailPage";
import PublicLandingPage from "./pages/landing/PublicLandingPage";
import PublicEventRegistrationPage from "./pages/public/PublicEventRegistrationPage";
import PublicEventsPage from "./pages/public/PublicEventsPage";
import PublicBlogsPage from "./pages/public/PublicBlogsPage";
import PublicBlogPage from "./pages/public/PublicBlogPage";
import PublicBarometrePage from "./pages/public/PublicBarometrePage";
import PublicBarometreCooperativePage from "./pages/public/PublicBarometreCooperativePage";
import PublicBarometreComingSoonPage from "./pages/public/PublicBarometreComingSoonPage";
import PublicOpportunitiesPage from "./pages/public/PublicOpportunitiesPage";
import PublicOpportunityDetailPage from "./pages/public/PublicOpportunityDetailPage";
import PublicProjetsPage from "./pages/public/PublicProjetsPage";
import PublicProjetDetailPage from "./pages/public/PublicProjetDetailPage";
import OpDashboardPage from "./pages/super-admin/Opportunities_Manager/OpDashboardPage";
import NouvelleOpportunitePage from "./pages/super-admin/Opportunities_Manager/NouvelleOpportunitePage";
import SuiviCandidaturesPage from "./pages/super-admin/Opportunities_Manager/SuiviCandidaturesPage";

// Member pages
import MemberDashboardPage from "./pages/admin/member/MemberDashboardPage";
import MemberProfilPage from "./pages/admin/member/MemberProfilPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  },
});

function LegacyAdminBarometreEditRedirect() {
  const { id } = useParams<{ id: string }>();
  if (!id) return <Navigate to="/admin/remess-landing/cartographie" replace />;
  return <Navigate to={`/admin/remess-landing/cartographie/edit/${id}`} replace />;
}

/** Entrée /admin ou /super-admin : portail réservé au super admin */
function AdminEntryRedirect() {
  const { profile } = useAuth();
  if (profile?.role === ROLES.SUPER_ADMIN) {
    return <Navigate to="/admin/portail" replace />;
  }
  return <Navigate to="/admin/dashboard" replace />;
}

const App = () => {
  if (!isSupabaseConfigured) {
    return <MissingSupabaseConfigPage />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PlatformLiveSync />
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true,
            }}
          >
            <GoogleAnalytics />
            <Routes>
            <Route element={<PublicLocaleLayout />}>
            <Route path="/" element={<PublicLandingPage />} />
            <Route path="/events" element={<PublicEventsPage />} />
            <Route path="/event/:slug" element={<PublicEventRegistrationPage />} />
            <Route path="/bibliotheque" element={<PublicLibraryPage />} />
            <Route path="/articles" element={<Navigate to="/bibliotheque" replace />} />
            <Route path="/bilan-remess" element={<PublicBilanPage />} />
            <Route path="/bilan-remess/:id" element={<PublicBilanDetailPage />} />
            <Route path="/article/:id" element={<PublicArticlePage />} />
            <Route path="/blogs" element={<PublicBlogsPage />} />
            <Route path="/blog/:slug" element={<PublicBlogPage />} />
            <Route path="/cartographie" element={<PublicBarometrePage />} />
            <Route path="/cartographie/cooperative/:id" element={<PublicBarometreCooperativePage />} />
            <Route path="/barometre" element={<PublicBarometreComingSoonPage />} />
            <Route path="/opportunites" element={<PublicOpportunitiesPage />} />
            <Route path="/opportunite/:slug" element={<PublicOpportunityDetailPage />} />
            <Route path="/projets" element={<PublicProjetsPage />} />
            <Route path="/projet/:slug" element={<PublicProjetDetailPage />} />
            </Route>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/auth/reinitialiser" element={<ResetPasswordPage />} />
            <Route
              path="/admin/portail"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                  <AdminPortailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/configuration"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                  <ConfigurationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/remess-landing"
              element={
                <ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}>
                  <LpManagerLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="profile" element={<LpProfilePage />} />
              <Route path="library" element={<LpLibraryPage />} />
              <Route path="bilan" element={<LpBilanPage />} />
              <Route path="projets" element={<LpProjetsPage />} />
              <Route path="dashboard" element={<LpDashboardPage />} />
              <Route path="cartographie/demandes" element={<CartographieInfoRequestsPage />} />
              <Route path="cartographie/edit/:id" element={<BarometreEditCooperativePage />} />
              <Route path="cartographie" element={<BarometrePage />} />
              <Route path="barometre-donnees" element={<BarometreStatsPage />} />
              <Route path="barometre" element={<Navigate to="/admin/remess-landing/cartographie" replace />} />
              <Route path="barometre/edit/:id" element={<LegacyAdminBarometreEditRedirect />} />
              <Route path="editor" element={<LpEditorLayout />}>
                <Route index element={<Navigate to="visibility" replace />} />
                <Route path="traducteur" element={<TraducteurPage />} />
                <Route path="visibility" element={<SectionVisibilityEditorPage />} />
                <Route path="header" element={<HeaderEditorPage />} />
                <Route path="hero" element={<HeroEditorPage />} />
                <Route path="mot-du-president" element={<MotDuPresidentEditorPage />} />
                <Route path="a-propos-du-remess" element={<AProposDuRemessEditorPage />} />
                <Route path="remess-en-chiffres" element={<RemessEnChiffresEditorPage />} />
                <Route path="equipe-remess" element={<EquipeRemessEditorPage />} />
                <Route path="equipe" element={<EquipeEditorPage />} />
                <Route path="nos-membres" element={<NosMembresEditorPage />} />
                <Route path="nos-partenaires" element={<NosPartenairesEditorPage />} />
                <Route path="nos-evenements" element={<NosEvenementsEditorPage />} />
                <Route path="galerie" element={<GalerieEditorPage />} />
                <Route path="articles" element={<ArticlesEditorPage />} />
                <Route path="bilan-remess" element={<BilanRemessEditorPage />} />
                <Route path="projets" element={<ProjetsEditorPage />} />
                <Route path="contacter-nous" element={<ContacterNousEditorPage />} />
                <Route path="footer" element={<FooterEditorPage />} />
              </Route>
            </Route>
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/admin" element={<AdminEntryRedirect />} />
              <Route path="/super-admin" element={<AdminEntryRedirect />} />
              <Route path="/member" element={<Navigate to="/member/dashboard" replace />} />
              {/* Admin routes: super_admin + admin */}
              <Route path="/admin/profil" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminProfilPage /></ProtectedRoute>} />
              <Route path="/admin/mur" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminMurPage /></ProtectedRoute>} />
              <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/projets/dashboard" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><ProjetDashboardsPage /></ProtectedRoute>} />
              <Route path="/admin/projets/gestion-personnel" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminGestionPersonnelPage /></ProtectedRoute>} />
              <Route path="/admin/projets/gestion-projet" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminGestionProjetPage /></ProtectedRoute>} />
              <Route path="/admin/projets/pmo" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><ProjetsPmoRoute /></ProtectedRoute>} />
              <Route path="/admin/publications" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminPublicationsPage /></ProtectedRoute>} />
              <Route path="/admin/evenements" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminEvenementsPage /></ProtectedRoute>} />
              <Route path="/admin/evenements/edit/:id" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><EditEvenementPage /></ProtectedRoute>} />
              <Route path="/admin/messagerie" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminMessageriePage /></ProtectedRoute>} />
              <Route path="/admin/whatsapp-manager" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><WhatsappManagerPage /></ProtectedRoute>} />
              <Route path="/admin/whatsapp-messaging" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><GreenApiMessagingPage /></ProtectedRoute>} />
              <Route path="/admin/blogs" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><AdminBlogsPage /></ProtectedRoute>} />
              <Route path="/admin/gestion-form" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}><GestionFormPage /></ProtectedRoute>} />
              {/* Super Admin only */}
              <Route path="/admin/users/nouveau" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><SuperAdminUsersPage /></ProtectedRoute>} />
              <Route path="/admin/users" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><SuperAdminUsersPage /></ProtectedRoute>} />
              <Route path="/admin/membres" element={<Navigate to="/admin/users" replace />} />
              <Route path="/admin/assistant-ia" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><AssistantIAPage /></ProtectedRoute>} />
              <Route path="/admin/media-manager" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><MediaManagerPage /></ProtectedRoute>} />
              <Route path="/admin/pmo" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><PMOPage /></ProtectedRoute>} />
              <Route path="/admin/opportunites" element={<Navigate to="/admin/opportunites/dashboard" replace />} />
              <Route path="/admin/opportunites/dashboard" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><OpDashboardPage /></ProtectedRoute>} />
              <Route path="/admin/opportunites/nouvelle" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><NouvelleOpportunitePage /></ProtectedRoute>} />
              <Route path="/admin/opportunites/suivi" element={<ProtectedRoute allowedRoles={[ROLES.SUPER_ADMIN]}><SuiviCandidaturesPage /></ProtectedRoute>} />
              {/* Member routes */}
              <Route path="/member/dashboard" element={<ProtectedRoute allowedRoles={[ROLES.MEMBER]}><MemberDashboardPage /></ProtectedRoute>} />
              <Route path="/member/mur" element={<ProtectedRoute allowedRoles={[ROLES.MEMBER]}><AdminMurPage /></ProtectedRoute>} />
              <Route path="/member/profil" element={<ProtectedRoute allowedRoles={[ROLES.MEMBER]}><MemberProfilPage /></ProtectedRoute>} />
            </Route>
            <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
