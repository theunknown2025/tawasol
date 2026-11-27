import { MapPinned, Users, UserRound, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import { BilanIllustration } from "./BilanIllustration";

type BilanRemessSectionProps = {
  hidePageTitle?: boolean;
};

type StatKey = "cooperatives" | "beneficiaries" | "women" | "regions";

type StatDef = {
  value: string;
  key: StatKey;
  Icon: LucideIcon;
  hoverTone: string;
};

/** Chiffres d’impact du bilan REMESS 2021–2025. */
const STATS: StatDef[] = [
  {
    value: "1 250",
    key: "cooperatives",
    Icon: Users,
    hoverTone: "group-hover:text-[#2f6b4f]",
  },
  {
    value: "28 000",
    key: "beneficiaries",
    Icon: Users,
    hoverTone: "group-hover:text-[#1e4a7a]",
  },
  {
    value: "68 %",
    key: "women",
    Icon: UserRound,
    hoverTone: "group-hover:text-[#c45c26]",
  },
  {
    value: "12",
    key: "regions",
    Icon: MapPinned,
    hoverTone: "group-hover:text-[#3d8b5a]",
  },
];

export function BilanRemessSection({ hidePageTitle = false }: BilanRemessSectionProps) {
  const { t } = useLandingLocale();
  return (
    <div
      className={cn(
        "mx-auto max-w-6xl px-4 lg:px-8",
        hidePageTitle ? "pb-8 pt-0 md:pb-10" : "py-10 md:py-14",
      )}
    >
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col gap-8">
          <CopyBlock hidePageTitle={hidePageTitle} />

          <ul className="flex w-full flex-row items-stretch justify-between gap-1 sm:gap-2">
            {STATS.map(({ value, key, Icon, hoverTone }) => (
              <li
                key={key}
                className="group carto-stat-item flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 px-0.5 py-2 text-center sm:gap-2 sm:px-1 sm:py-3"
              >
                <span
                  className={cn(
                    "inline-flex text-primary/85 transition-all duration-300 ease-out",
                    "group-hover:scale-110 group-hover:-rotate-6",
                    hoverTone,
                  )}
                >
                  <Icon className="h-5 w-5 sm:h-6 sm:w-6 md:h-7 md:w-7" aria-hidden />
                </span>
                <p
                  className={cn(
                    "text-lg font-bold tabular-nums text-foreground transition-colors duration-300 sm:text-xl md:text-2xl",
                    hoverTone,
                  )}
                >
                  {value}
                </p>
                <p className="text-[0.6rem] font-semibold leading-snug text-muted-foreground transition-colors duration-300 group-hover:text-foreground sm:text-[0.7rem] md:text-xs">
                    {t.bilan.stats[key]}
                </p>
              </li>
            ))}
          </ul>

          <div>
            <Button asChild size="lg" className="min-w-[200px] rounded-full px-8">
              <Link to="/bilan-remess">{t.bilan.cta}</Link>
            </Button>
          </div>
        </div>

        <BilanIllustration className="w-full" />
      </div>
    </div>
  );
}

function CopyBlock({ hidePageTitle }: { hidePageTitle: boolean }) {
  const { t } = useLandingLocale();
  return (
    <div className="space-y-3 text-start">
      {!hidePageTitle ? (
        <h2 className="text-balance text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          {t.sectionTitles["Bilan REMESS"]}
        </h2>
      ) : null}
      <div className="space-y-3 text-pretty text-base leading-relaxed text-muted-foreground md:text-[1.05rem]">
        {t.bilan.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </div>
  );
}
