import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { fetchLandingEvenements } from "@/lib/eventsApi";
import { Button } from "@/components/ui/button";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";

export function NosEvenementsSection() {
  const { locale, t } = useLandingLocale();
  const { data: events = [], isLoading } = useQuery({
    queryKey: ["landing", "nos-evenements", "public"],
    queryFn: fetchLandingEvenements,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground lg:px-8">
        {t.events.loading}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground lg:px-8">
        {t.events.empty}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:px-8">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <Link
            key={event.id}
            to={event.publicSlug ? `/event/${event.publicSlug}` : "#"}
            className="group block overflow-hidden rounded-xl border border-border bg-card transition hover:shadow-md"
          >
            {event.bannerUrl ? (
              <img
                src={event.bannerUrl}
                alt={event.titre}
                className="h-44 w-full object-cover transition duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="flex h-44 items-center justify-center bg-muted">
                <CalendarDays className="text-muted-foreground" />
              </div>
            )}
            <div className="space-y-2 p-4">
              <h3 className="line-clamp-2 font-semibold">{event.titre}</h3>
              <p className="line-clamp-3 text-sm text-muted-foreground">
                {event.description || t.events.descriptionSoon}
              </p>
              <p className="text-xs text-muted-foreground">
                {event.createdAt.toLocaleDateString(locale === "ar" ? "ar-MA" : "fr-FR")}
              </p>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex justify-center">
        <Button asChild size="lg" className="min-w-[16rem] gap-2">
          <Link to="/events">{t.events.cta}</Link>
        </Button>
      </div>
    </div>
  );
}
