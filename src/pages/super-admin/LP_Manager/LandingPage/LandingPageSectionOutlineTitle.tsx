import {
  BarChart2,
  BarChart3,
  Briefcase,
  CalendarDays,
  FolderKanban,
  Handshake,
  Images,
  Info,
  Mail,
  MapPinned,
  Library,
  ClipboardList,
  NotebookPen,
  PanelBottom,
  Quote,
  type LucideIcon,
  UserSquare2,
  Users,
  UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import type { LandingPageSectionLabel } from "./landingPageSectionLabels";

/** Sections qui affichent un titre « cadre » au-dessus du bloc (comme l’aperçu éditeur). */
export type LandingPageOutlineTitleLabel = Exclude<LandingPageSectionLabel, "Hero" | "Header">;

const SECTION_TITLE_ICONS: Record<LandingPageOutlineTitleLabel, LucideIcon> = {
  "Mot du président": Quote,
  "À propos du REMESS": Info,
  "REMESS en chiffres": BarChart3,
  Cartographie: MapPinned,
  Baromètre: BarChart2,
  "Conseil Administrative REMESS": Users,
  Équipe: UsersRound,
  "Nos membres": UserSquare2,
  "Nos partenaires": Handshake,
  "Nos événements": CalendarDays,
  Opportunités: Briefcase,
  Projets: FolderKanban,
  Galerie: Images,
  Bibliothèque: Library,
  "Bilan REMESS": ClipboardList,
  Blog: NotebookPen,
  "Contacter nous": Mail,
  Footer: PanelBottom,
};

/**
 * Titre de section (aperçu & page publique) : centré, icône + libellé, cohérent avec l’éditeur.
 */
export function LandingPageSectionOutlineTitle({
  label,
  className,
  subtitle,
}: {
  label: LandingPageOutlineTitleLabel;
  /** Ex. espacement réduit pour une section avec sous-titre + carrousel serrés */
  className?: string;
  /** Texte sous le titre (ex. section Événements) */
  subtitle?: string;
}) {
  const { t } = useLandingLocale();
  const Icon = SECTION_TITLE_ICONS[label];
  const subtitleText = subtitle?.trim();
  const title = t.sectionTitles[label];
  return (
    <>
      <h2
        className={cn(
          "group relative flex cursor-default select-none items-center justify-center gap-3 px-4 text-center text-xl font-semibold tracking-tight text-muted-foreground transition-colors duration-200 hover:text-foreground md:gap-3.5 md:text-2xl lg:text-3xl",
          subtitleText ? "pb-3 pt-10 md:pb-4 md:pt-12" : "py-10 md:py-12",
          className,
        )}
      >
        <Icon
          className="h-7 w-7 shrink-0 opacity-90 transition-all duration-200 group-hover:scale-110 group-hover:text-primary md:h-8 md:w-8 lg:h-9 lg:w-9"
          aria-hidden
        />
        <span className="border-b-[3px] border-transparent pb-1 transition-all duration-200 group-hover:border-primary group-hover:text-foreground">
          {title}
        </span>
      </h2>
      {subtitleText ? (
        <p className="mx-auto max-w-3xl px-4 pb-8 text-center text-pretty text-sm leading-snug text-muted-foreground md:pb-10 md:text-base md:leading-relaxed">
          {subtitleText}
        </p>
      ) : null}
    </>
  );
}
