import {
  Award,
  Compass,
  Globe2,
  Handshake,
  Heart,
  Leaf,
  Lightbulb,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  A_PROPOS_VALEUR_ICON_KEYS,
  isAProposValeurIconKey,
  REMESS_CHIFFRE_ICON_NONE,
  REMESS_CHIFFRES_STATS_MAX,
  type AProposValeurIconKey,
  type RemessEnChiffresContent,
} from "../types";
import { LANDING_PAGE_SECTION_ANCHOR_ID } from "./landingPageSectionAnchors";

const STAT_ICONS: Record<AProposValeurIconKey, LucideIcon> = {
  heart: Heart,
  shield: Shield,
  lightbulb: Lightbulb,
  users: Users,
  handshake: Handshake,
  target: Target,
  leaf: Leaf,
  award: Award,
  sparkles: Sparkles,
  globe2: Globe2,
  trendingUp: TrendingUp,
  compass: Compass,
};

type HeroChiffresOverlayProps = {
  content: RemessEnChiffresContent;
  className?: string;
};

/**
 * Cartes chiffres centrées sur le bas du hero.
 * Téléphone : grille 2 colonnes dans le flux, sous le visuel.
 * À partir de sm : ancrées au bord inférieur, décalées de 50 % vers le bas
 * pour chevaucher légèrement la section suivante.
 */
export function HeroChiffresOverlay({ content, className }: HeroChiffresOverlayProps) {
  const stats = content.stats.slice(0, REMESS_CHIFFRES_STATS_MAX);
  if (stats.length === 0) return null;

  return (
    <div
      id={LANDING_PAGE_SECTION_ANCHOR_ID["REMESS en chiffres"]}
      className={cn(
        "relative z-30 -mt-5 w-full px-3 pb-5",
        "sm:pointer-events-none sm:absolute sm:inset-x-0 sm:bottom-0 sm:z-30 sm:mt-0 sm:flex sm:translate-y-1/2 sm:justify-center sm:px-6 sm:pb-0",
        className,
      )}
    >
      <ul className="pointer-events-auto mx-auto grid w-full max-w-5xl grid-cols-2 items-stretch gap-2 min-[420px]:gap-2.5 sm:flex sm:flex-wrap sm:justify-center sm:gap-3">
        {stats.map((s) => {
          const showIcon = s.iconKey !== REMESS_CHIFFRE_ICON_NONE;
          const key = isAProposValeurIconKey(s.iconKey) ? s.iconKey : A_PROPOS_VALEUR_ICON_KEYS[0];
          const Icon = STAT_ICONS[key];
          return (
            <li
              key={s.id}
              className={cn(
                "min-w-0",
                showIcon
                  ? "sm:w-[9.5rem] lg:w-[8.75rem]"
                  : "sm:w-max sm:min-w-[8.75rem] sm:max-w-full",
              )}
            >
              <div
                className={cn(
                  "group flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border border-border/80 bg-card px-2 py-2.5 text-center shadow-lg min-[420px]:px-2.5 min-[420px]:py-3 sm:px-3 sm:py-3.5",
                  showIcon ? "justify-between" : "justify-center",
                  "transition-colors duration-200",
                  "hover:border-transparent hover:bg-[#8f3119] hover:text-white",
                )}
              >
                <div className="min-w-0 max-w-full space-y-1">
                  <p
                    className={cn(
                      "max-w-full whitespace-nowrap font-bold tabular-nums tracking-tight text-foreground transition-colors group-hover:text-white",
                      showIcon
                        ? "text-[clamp(1.05rem,5.2vw,1.5rem)] leading-none sm:text-xl"
                        : "text-[clamp(1.75rem,8vw,2.5rem)] leading-none sm:text-4xl lg:text-[2.5rem]",
                    )}
                  >
                    {s.numberValue.trim() || "—"}
                  </p>
                  <p className="line-clamp-3 break-words text-xs font-semibold leading-snug text-foreground transition-colors group-hover:text-white sm:line-clamp-2">
                    {s.title.trim() || "Titre"}
                  </p>
                </div>
                {showIcon ? (
                  <div className="rounded-lg bg-primary/10 p-1.5 transition-colors group-hover:bg-white/15">
                    <Icon
                      className="h-4 w-4 text-primary transition-colors group-hover:text-white"
                      aria-hidden
                      strokeWidth={1.75}
                    />
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
