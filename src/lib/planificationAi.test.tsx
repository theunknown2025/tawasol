import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";
import {
  AiPlanificationAssist,
  PlanificationAiButton,
} from "@/components/admin/AiPlanificationAssist";
import {
  isDescriptionReady,
  isDescriptionSectionReady,
  type PlanificationBrief,
} from "@/lib/planificationAi";
import type { ProjetKpi, ProjetPlanItem } from "@/types/projet";

const DESCRIPTION =
  "Le projet organise des ateliers de formation pour les coopératives de Tanger et publie un guide pratique.";

function brief(description: string): PlanificationBrief {
  return {
    nom: "Coopératives",
    description,
    cadreLogique: "Objectif global hors description : ouvrir une plateforme numérique.",
    zone: "Maroc",
    budget: "",
    periode: "",
    bailleurs: "",
  };
}

function modelPlan() {
  return {
    actions: [
      {
        axe: "Formation",
        tache: "Organiser des ateliers de formation",
        livrable: "ateliers de formation",
        commentaire: "",
        indicateurs: "",
        sources_verification: "",
        date_debut: "2026-01-15",
        date_fin: null,
        kpis: [
          {
            nom: "Nombre d'ateliers de formation",
            description: "ateliers de formation réalisés",
            objectif: "",
            resultat_escompte: "",
            mesure: "",
            frequence: "",
          },
          {
            nom: "Taux de satisfaction des bénéficiaires",
            description: "enquête de satisfaction",
            objectif: "80 pour cent",
            resultat_escompte: "",
            mesure: "",
            frequence: "mensuel",
          },
        ],
      },
      {
        axe: "Communication",
        tache: "Lancer une campagne digitale internationale",
        livrable: "campagne digitale",
        commentaire: "",
        indicateurs: "",
        sources_verification: "",
        date_debut: null,
        date_fin: null,
        kpis: [],
      },
      {
        axe: "Guide",
        tache: "Publier un guide pratique",
        livrable: "guide pratique",
        commentaire: "",
        indicateurs: "",
        sources_verification: "",
        date_debut: null,
        date_fin: null,
        kpis: [],
      },
    ],
  };
}

function Harness({
  ready,
  description,
  onApply,
}: {
  ready: boolean;
  description: string;
  onApply: (actions: ProjetPlanItem[], kpis: ProjetKpi[]) => void;
}) {
  return (
    <AiPlanificationAssist brief={brief(description)} ready={ready} onApply={onApply}>
      {({ open, ready: isReady }) => (
        <PlanificationAiButton onClick={open} disabled={!isReady} />
      )}
    </AiPlanificationAssist>
  );
}

describe("génération du plan à partir de la description", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("n'est pas prête tant que la section Description est incomplète", () => {
    expect(isDescriptionReady("")).toBe(false);
    expect(isDescriptionReady("Atelier")).toBe(false);
    expect(isDescriptionReady(DESCRIPTION)).toBe(true);
    const filled = {
      description: DESCRIPTION,
      cadreLogique: "Résultat : guide pratique publié.",
      zonePerimetre: "maroc",
      zoneLibre: "Tanger",
    };
    expect(isDescriptionSectionReady(filled)).toBe(true);
    expect(isDescriptionSectionReady({ ...filled, cadreLogique: "" })).toBe(false);
    expect(isDescriptionSectionReady({ ...filled, zonePerimetre: "" })).toBe(false);
    expect(isDescriptionSectionReady({ ...filled, zoneLibre: "  " })).toBe(false);
  });

  it("laisse l'icône visible mais inactive tant que la description est incomplète", () => {
    const onApply = vi.fn();
    render(<Harness ready={false} description="Court" onApply={onApply} />);
    const button = screen.getByRole("button", { name: "Générer le plan d'action et les KPI" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("propose seulement les actions et KPI déjà dans la description", async () => {
    const applied: { actions: ProjetPlanItem[]; kpis: ProjetKpi[] }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify(modelPlan()) } }],
        }),
      }))
    );

    render(
      <Harness
        ready
        description={DESCRIPTION}
        onApply={(actions, kpis) => applied.push({ actions, kpis })}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Générer le plan d'action et les KPI" }));

    expect(await screen.findByText("Organiser des ateliers de formation")).toBeInTheDocument();
    expect(screen.getByText("Publier un guide pratique")).toBeInTheDocument();
    expect(screen.queryByText("Lancer une campagne digitale internationale")).not.toBeInTheDocument();
    expect(screen.queryByText(/satisfaction/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2026/)).not.toBeInTheDocument();

    const boxes = screen.getAllByRole("checkbox");
    fireEvent.click(boxes[boxes.length - 1]);
    fireEvent.click(screen.getByRole("button", { name: /Ajouter/ }));

    await waitFor(() => expect(applied).toHaveLength(1));
    expect(applied[0].actions.map((action) => action.tache)).toEqual([
      "Organiser des ateliers de formation",
    ]);
    expect(applied[0].actions[0].kpis?.map((kpi) => kpi.nom)).toEqual([
      "Nombre d'ateliers de formation",
    ]);
    expect(applied[0].actions[0].date_debut).toBeNull();
    expect(applied[0].kpis).toEqual([]);
  });
});
