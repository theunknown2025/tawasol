import { describe, expect, it } from "vitest";
import { parseAmount, stepAvancementPercent } from "@/lib/pmoAvancement";

const kpi = (id: string, resultat: string, objectif = "") => ({
  id,
  resultat_escompte: resultat,
  objectif,
});

describe("stepAvancementPercent", () => {
  it("averages each KPI against its expected result", () => {
    const percent = stepAvancementPercent(
      [kpi("a", "20"), kpi("b", "10")],
      { a: 10, b: 5 }
    );
    expect(percent).toBe(50);
  });

  it("includes a new input on top of the history", () => {
    const percent = stepAvancementPercent([kpi("a", "20")], { a: 10 + 5 });
    expect(percent).toBe(75);
  });

  it("caps a KPI at 100 before averaging", () => {
    const percent = stepAvancementPercent(
      [kpi("a", "10"), kpi("b", "10")],
      { a: 30, b: 0 }
    );
    expect(percent).toBe(50);
  });

  it("ignores KPIs without a positive target", () => {
    const percent = stepAvancementPercent(
      [kpi("a", "sans chiffre", "4"), kpi("b", "")],
      { a: 2, b: 9 }
    );
    expect(percent).toBe(50);
  });

  it("returns null when nothing can be measured", () => {
    expect(stepAvancementPercent([kpi("a", "")], { a: 3 })).toBeNull();
  });
});

describe("parseAmount", () => {
  it("reads a decimal typed with a comma", () => {
    expect(parseAmount("1,5")).toBe(1.5);
  });

  it("ignores an empty field", () => {
    expect(parseAmount("  ")).toBeNull();
  });
});
