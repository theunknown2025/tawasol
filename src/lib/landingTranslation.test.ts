import { describe, expect, it } from "vitest";
import {
  applyArabicTranslation,
  assessSection,
  collectTranslatableText,
  mergeTranslation,
  pendingEntries,
} from "./landingTranslation";

describe("landing translation text", () => {
  const hero = {
    slides: [
      {
        id: "s1",
        title: "Bienvenue",
        subtitle: "Le réseau",
        primaryCta: { label: "Commencer", href: "/auth" },
        background: { type: "solid", color: "#4f46e5" },
      },
    ],
    settings: { slideDurationSec: 5, showNavArrows: true },
  };

  it("collects visible copy and skips links, colors, and ids", () => {
    const entries = collectTranslatableText(hero);
    expect(entries.map((entry) => entry.path)).toEqual([
      "slides[0].title",
      "slides[0].subtitle",
      "slides[0].primaryCta.label",
    ]);
  });

  it("marks a section red until every sentence has a matching Arabic source", () => {
    expect(assessSection(hero, null).state).toBe("missing");
    const partial = mergeTranslation(hero, null, { "slides[0].title": "أهلا" });
    expect(assessSection(hero, partial).pending).toBe(2);
    const done = mergeTranslation(hero, partial, {
      "slides[0].subtitle": "الشبكة",
      "slides[0].primaryCta.label": "ابدأ",
    });
    expect(assessSection(hero, done).state).toBe("ready");
    const edited = {
      ...hero,
      slides: [{ ...hero.slides[0], title: "Bienvenue à tous" }],
    };
    expect(pendingEntries(edited, done).map((entry) => entry.path)).toEqual(["slides[0].title"]);
  });

  it("applies Arabic only when the French source is unchanged", () => {
    const stored = mergeTranslation(hero, null, {
      "slides[0].title": "أهلا",
      "slides[0].subtitle": "الشبكة",
      "slides[0].primaryCta.label": "ابدأ",
    });
    const applied = applyArabicTranslation(hero, stored);
    expect(applied.slides[0].title).toBe("أهلا");
    expect(applied.slides[0].primaryCta.href).toBe("/auth");
    const stale = applyArabicTranslation(
      { ...hero, slides: [{ ...hero.slides[0], title: "Nouveau titre" }] },
      stored,
    );
    expect(stale.slides[0].title).toBe("Nouveau titre");
    expect(stale.slides[0].subtitle).toBe("الشبكة");
  });
});
