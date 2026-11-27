import { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  BarChart2,
  BarChart3,
  Briefcase,
  CalendarDays,
  Eye,
  FolderKanban,
  Images,
  Languages,
  LayoutTemplate,
  Library,
  ClipboardList,
  Mail,
  Map,
  Newspaper,
  PanelBottom,
  PanelTop,
  Quote,
  Users,
  UsersRound,
  UserSquare2,
  Handshake,
  Info,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { pendingLandingSectionIds } from "@/lib/landingTranslation";
import { fetchLandingTranslations, LANDING_TRANSLATIONS_QUERY_KEY } from "@/lib/landingTranslationApi";
import { PINNED_LANDING_SECTION_LABELS } from "@/lib/lpLandingSectionVisibility";
import type { LandingPageSectionLabel } from "./LandingPage/landingPageSectionLabels";
import { useLpLandingContent } from "./LpLandingContentContext";

const EDITOR_BASE = "/admin/remess-landing/editor";

type SectionLink = { id: string; label: string; icon: LucideIcon; to: string };

const TOOL_ITEMS: SectionLink[] = [
  {
    id: "traducteur",
    label: "Traducteur",
    icon: Languages,
    to: `${EDITOR_BASE}/traducteur`,
  },
  {
    id: "visibility",
    label: "Visibilité",
    icon: Eye,
    to: `${EDITOR_BASE}/visibility`,
  },
];

const SECTION_LINKS: Record<LandingPageSectionLabel, SectionLink> = {
  Header: { id: "header", label: "Header", icon: PanelTop, to: `${EDITOR_BASE}/header` },
  Hero: { id: "hero", label: "Hero", icon: LayoutTemplate, to: `${EDITOR_BASE}/hero` },
  "Mot du président": {
    id: "mot-du-president",
    label: "Mot du président",
    icon: Quote,
    to: `${EDITOR_BASE}/mot-du-president`,
  },
  "À propos du REMESS": {
    id: "a-propos-du-remess",
    label: "À propos du REMESS",
    icon: Info,
    to: `${EDITOR_BASE}/a-propos-du-remess`,
  },
  "REMESS en chiffres": {
    id: "remess-en-chiffres",
    label: "REMESS en chiffres",
    icon: BarChart3,
    to: `${EDITOR_BASE}/remess-en-chiffres`,
  },
  Cartographie: { id: "cartographie", label: "Cartographie", icon: Map, to: "/admin/remess-landing/cartographie" },
  Baromètre: {
    id: "barometre",
    label: "Baromètre",
    icon: BarChart2,
    to: "/admin/remess-landing/barometre-donnees",
  },
  "Conseil Administrative REMESS": {
    id: "equipe-remess",
    label: "Conseil Administrative REMESS",
    icon: Users,
    to: `${EDITOR_BASE}/equipe-remess`,
  },
  Équipe: { id: "equipe", label: "Équipe", icon: UsersRound, to: `${EDITOR_BASE}/equipe` },
  "Nos membres": { id: "nos-membres", label: "Nos membres", icon: UserSquare2, to: `${EDITOR_BASE}/nos-membres` },
  "Nos partenaires": {
    id: "nos-partenaires",
    label: "Nos partenaires",
    icon: Handshake,
    to: `${EDITOR_BASE}/nos-partenaires`,
  },
  "Nos événements": {
    id: "nos-evenements",
    label: "Nos événements",
    icon: CalendarDays,
    to: `${EDITOR_BASE}/nos-evenements`,
  },
  Opportunités: {
    id: "opportunites",
    label: "Opportunités",
    icon: Briefcase,
    to: "/admin/opportunites/dashboard",
  },
  Projets: { id: "projets", label: "Projets", icon: FolderKanban, to: `${EDITOR_BASE}/projets` },
  Galerie: { id: "galerie", label: "Galerie", icon: Images, to: `${EDITOR_BASE}/galerie` },
  Bibliothèque: { id: "articles", label: "Bibliothèque", icon: Library, to: `${EDITOR_BASE}/articles` },
  "Bilan REMESS": {
    id: "bilan-remess",
    label: "Bilan REMESS",
    icon: ClipboardList,
    to: `${EDITOR_BASE}/bilan-remess`,
  },
  Blog: { id: "blog", label: "Blog", icon: Newspaper, to: "/admin/blogs" },
  "Contacter nous": { id: "contacter-nous", label: "Contacter nous", icon: Mail, to: `${EDITOR_BASE}/contacter-nous` },
  Footer: { id: "footer", label: "Footer", icon: PanelBottom, to: `${EDITOR_BASE}/footer` },
};

const PINNED_LABELS = new Set<string>(PINNED_LANDING_SECTION_LABELS);

function isPinnedLabel(label: LandingPageSectionLabel) {
  return PINNED_LABELS.has(label);
}

export default function LpEditorSectionsSidebar() {
  const landing = useLpLandingContent();
  const { sectionOrder, persistSectionOrder } = landing;
  const [moving, setMoving] = useState(false);
  const translations = useQuery({
    queryKey: LANDING_TRANSLATIONS_QUERY_KEY,
    queryFn: fetchLandingTranslations,
    enabled: landing.lpLandingReady,
    staleTime: 15_000,
  });
  const pendingIds = useMemo(
    () =>
      pendingLandingSectionIds(
        {
          header: landing.header,
          hero: landing.hero,
          motDuPresident: landing.motDuPresident,
          aProposRemess: landing.aProposRemess,
          remessEnChiffres: landing.remessEnChiffres,
          equipeRemess: landing.equipeRemess,
          equipe: landing.equipe,
          nosMembres: landing.nosMembres,
          nosPartenaires: landing.nosPartenaires,
          galerie: landing.galerie,
          contacterNous: landing.contacterNous,
          footer: landing.footer,
        },
        translations.data ?? [],
      ),
    [
      landing.header,
      landing.hero,
      landing.motDuPresident,
      landing.aProposRemess,
      landing.remessEnChiffres,
      landing.equipeRemess,
      landing.equipe,
      landing.nosMembres,
      landing.nosPartenaires,
      landing.galerie,
      landing.contacterNous,
      landing.footer,
      translations.data,
    ],
  );

  const moveSection = (label: LandingPageSectionLabel, direction: -1 | 1) => {
    if (moving || isPinnedLabel(label)) return;
    const index = sectionOrder.indexOf(label);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sectionOrder.length) return;
    if (isPinnedLabel(sectionOrder[target])) return;
    const next = sectionOrder.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setMoving(true);
    void persistSectionOrder(next).finally(() => setMoving(false));
  };

  const linkClass = (isActive: boolean) =>
    cn(
      "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
      isActive
        ? "bg-primary/12 text-primary shadow-sm ring-1 ring-primary/20"
        : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );

  return (
    <aside className="sticky top-0 z-20 flex h-screen w-64 shrink-0 flex-col border-r border-border bg-muted/20">
      <div className="border-b border-border px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Sections
        </p>
        <p className="text-sm font-medium text-foreground">Éditeur</p>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
        {TOOL_ITEMS.map((item) => {
          const untranslated = item.id === "traducteur" && pendingIds.size > 0;
          return (
            <NavLink
              key={item.id}
              to={item.to}
              className={({ isActive }) => linkClass(isActive)}
            >
              <item.icon size={18} className={cn("shrink-0", untranslated && "text-red-600")} />
              <span className={cn("min-w-0 flex-1 leading-snug", untranslated && "text-red-600")}>
                {item.label}
              </span>
            </NavLink>
          );
        })}
        {sectionOrder.map((label, index) => {
          const item = SECTION_LINKS[label];
          const pinned = isPinnedLabel(label);
          const previousPinned = index > 0 && isPinnedLabel(sectionOrder[index - 1]);
          const untranslated = pendingIds.has(item.id);
          return (
            <div key={label} className="flex items-center gap-0.5">
              <NavLink to={item.to} className={({ isActive }) => linkClass(isActive)}>
                <item.icon size={18} className={cn("shrink-0", untranslated && "text-red-600")} />
                <span className={cn("min-w-0 flex-1 leading-snug", untranslated && "text-red-600")}>
                  {item.label}
                </span>
              </NavLink>
              {pinned ? null : (
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                    disabled={moving || previousPinned}
                    aria-label={`Monter ${item.label}`}
                    title="Monter"
                    onClick={() => moveSection(label, -1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                    disabled={moving || index === sectionOrder.length - 1}
                    aria-label={`Descendre ${item.label}`}
                    title="Descendre"
                    onClick={() => moveSection(label, 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
