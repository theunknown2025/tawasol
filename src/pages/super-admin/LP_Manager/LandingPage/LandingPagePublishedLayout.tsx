import { Fragment } from "react";
import { ArticlesSection } from "./ArticlesSection";
import { BilanRemessSection } from "./BilanRemessSection";
import { BlogsSection } from "./BlogsSection";
import { AProposRemessSection } from "./AProposRemessSection";
import { EquipeRemessSection } from "./EquipeRemessSection";
import { EquipeSection } from "./EquipeSection";
import { NosMembresSection } from "./NosMembresSection";
import { NosPartenairesSection } from "./NosPartenairesSection";
import { GalerieSection } from "./GalerieSection";
import { NosEvenementsSection } from "./NosEvenementsSection";
import { ContacterNousSection } from "./ContacterNousSection";
import { FooterSection } from "./FooterSection";
import { HeaderSection } from "./HeaderSection";
import { HeroSection } from "./HeroSection";
import { LandingPageSectionOutlineTitle } from "./LandingPageSectionOutlineTitle";
import { LandingWaveSection } from "./LandingWaveSection";
import { MotDuPresidentSection } from "./MotDuPresidentSection";
import { BarometreLandingSection } from "./BarometreLandingSection";
import { BarometreDonneesLandingSection } from "./BarometreDonneesLandingSection";
import { OpportunitesLandingSection } from "./OpportunitesLandingSection";
import { ProjetsLandingSection } from "./ProjetsLandingSection";
import { LANDING_PAGE_SECTION_ANCHOR_ID } from "./landingPageSectionAnchors";
import type { LandingPageSectionLabel } from "./landingPageSectionLabels";
import {
  createDefaultSectionOrder,
  createDefaultSectionVisibility,
  isLandingSectionVisible,
  type LandingSectionVisibilityMap,
} from "@/lib/lpLandingSectionVisibility";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import type {
  AProposRemessContent,
  HeaderContent,
  HeroSectionContent,
  MotDuPresidentContent,
  RemessEnChiffresContent,
  EquipeRemessContent,
  EquipeContent,
  NosMembresContent,
  NosPartenairesContent,
  GalerieContent,
  ContacterNousContent,
  FooterContent,
} from "../types";

export type LandingPagePublishedLayoutProps = {
  header: HeaderContent;
  hero: HeroSectionContent;
  motDuPresident: MotDuPresidentContent;
  aProposRemess: AProposRemessContent;
  remessEnChiffres: RemessEnChiffresContent;
  equipeRemess: EquipeRemessContent;
  equipe: EquipeContent;
  nosMembres: NosMembresContent;
  nosPartenaires: NosPartenairesContent;
  galerie: GalerieContent;
  contacterNous: ContacterNousContent;
  footer: FooterContent;
  sectionVisibility?: LandingSectionVisibilityMap;
  /** Ordre des sections, le même que la barre de l’éditeur. */
  sectionOrder?: LandingPageSectionLabel[];
  /** Accueil public : en-tête fixe à la fenêtre pendant le défilement. */
  viewportFixedHeader?: boolean;
  /** Menu site (Accueil, Events, …) avec sous-menu Accueil vers les sections. */
  publicSiteChrome?: boolean;
};

/**
 * Rendu public de la landing : mêmes ancres et ordre que l’aperçu éditeur (sans cadres de section).
 * Logique séparée de `LandingPagePreviewOutline` pour garder le fichier éditeur léger.
 */
export function LandingPagePublishedLayout({
  header,
  hero,
  motDuPresident,
  aProposRemess,
  remessEnChiffres,
  equipeRemess,
  equipe,
  nosMembres,
  nosPartenaires,
  galerie,
  contacterNous,
  footer,
  sectionVisibility = createDefaultSectionVisibility(),
  sectionOrder = createDefaultSectionOrder(),
  viewportFixedHeader = false,
  publicSiteChrome = false,
}: LandingPagePublishedLayoutProps) {
  const { locale, dir, t } = useLandingLocale();
  const visible = (label: Parameters<typeof isLandingSectionVisible>[1]) =>
    isLandingSectionVisible(sectionVisibility, label);
  const bodyOrder = sectionOrder.filter(
    (label) => label !== "Header" && label !== "Hero" && label !== "REMESS en chiffres",
  );

  const renderBodySection = (label: LandingPageSectionLabel) => {
    if (label === "Mot du président") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["Mot du président"]} variant="warm">
          <LandingPageSectionOutlineTitle label="Mot du président" />
          <MotDuPresidentSection content={motDuPresident} />
        </LandingWaveSection>
      );
    }
    if (label === "À propos du REMESS") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["À propos du REMESS"]} variant="white">
          <LandingPageSectionOutlineTitle label="À propos du REMESS" />
          <AProposRemessSection content={aProposRemess} />
        </LandingWaveSection>
      );
    }
    if (label === "Cartographie") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Cartographie} variant="warm">
          <LandingPageSectionOutlineTitle label="Cartographie" />
          <BarometreLandingSection hideMainTitle />
        </LandingWaveSection>
      );
    }
    if (label === "Baromètre") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Baromètre} variant="white">
          <LandingPageSectionOutlineTitle label="Baromètre" />
          <BarometreDonneesLandingSection hideMainTitle />
        </LandingWaveSection>
      );
    }
    if (label === "Conseil Administrative REMESS") {
      return (
        <LandingWaveSection
          id={LANDING_PAGE_SECTION_ANCHOR_ID["Conseil Administrative REMESS"]}
          variant="cream"
        >
          <LandingPageSectionOutlineTitle
            label="Conseil Administrative REMESS"
            className="py-4 md:py-5"
          />
          <EquipeRemessSection content={equipeRemess} />
        </LandingWaveSection>
      );
    }
    if (label === "Équipe") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Équipe} variant="white">
          <LandingPageSectionOutlineTitle label="Équipe" className="py-4 md:py-5" />
          <EquipeSection content={equipe} />
        </LandingWaveSection>
      );
    }
    if (label === "Nos membres") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["Nos membres"]} variant="cream">
          <LandingPageSectionOutlineTitle label="Nos membres" className="py-4 md:py-5" />
          <NosMembresSection content={nosMembres} />
        </LandingWaveSection>
      );
    }
    if (label === "Nos partenaires") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["Nos partenaires"]} variant="white">
          <LandingPageSectionOutlineTitle label="Nos partenaires" className="py-4 md:py-5" />
          <NosPartenairesSection content={nosPartenaires} />
        </LandingWaveSection>
      );
    }
    if (label === "Nos événements") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["Nos événements"]} variant="warm">
          <LandingPageSectionOutlineTitle label="Nos événements" subtitle={t.subtitles.events} />
          <NosEvenementsSection />
        </LandingWaveSection>
      );
    }
    if (label === "Opportunités") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Opportunités} variant="cream">
          <OpportunitesLandingSection />
        </LandingWaveSection>
      );
    }
    if (label === "Projets") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Projets} variant="warm">
          <LandingPageSectionOutlineTitle label="Projets" />
          <ProjetsLandingSection hideMainTitle />
        </LandingWaveSection>
      );
    }
    if (label === "Galerie") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Galerie} variant="white">
          <LandingPageSectionOutlineTitle label="Galerie" />
          <GalerieSection content={galerie} />
        </LandingWaveSection>
      );
    }
    if (label === "Bibliothèque") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Bibliothèque} variant="cream">
          <LandingPageSectionOutlineTitle label="Bibliothèque" subtitle={t.subtitles.library} />
          <ArticlesSection hidePageTitle />
        </LandingWaveSection>
      );
    }
    if (label === "Bilan REMESS") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["Bilan REMESS"]} variant="white">
          <LandingPageSectionOutlineTitle label="Bilan REMESS" subtitle={t.subtitles.bilan} />
          <BilanRemessSection hidePageTitle />
        </LandingWaveSection>
      );
    }
    if (label === "Blog") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Blog} variant="white">
          <LandingPageSectionOutlineTitle label="Blog" />
          <BlogsSection hidePageTitle />
        </LandingWaveSection>
      );
    }
    if (label === "Contacter nous") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID["Contacter nous"]} variant="accent">
          <LandingPageSectionOutlineTitle label="Contacter nous" />
          <ContacterNousSection content={contacterNous} />
        </LandingWaveSection>
      );
    }
    if (label === "Footer") {
      return (
        <LandingWaveSection id={LANDING_PAGE_SECTION_ANCHOR_ID.Footer} variant="deep">
          <FooterSection content={footer} contact={contacterNous} />
        </LandingWaveSection>
      );
    }
    return null;
  };

  return (
    <div
      lang={locale}
      dir={dir}
      className="remess-landing-theme min-h-screen w-full scroll-smooth bg-background text-foreground"
    >
      {visible("Header") ? (
        <div id={LANDING_PAGE_SECTION_ANCHOR_ID.Header}>
          <HeaderSection
            content={header}
            positionMode={viewportFixedHeader ? "viewport-fixed" : "sticky"}
            showPublicSiteNav={publicSiteChrome}
            suppressSectionNav={publicSiteChrome}
            sectionVisibility={sectionVisibility}
            sectionOrder={sectionOrder}
          />
        </div>
      ) : null}
      {visible("Hero") ? (
        <div
          id={LANDING_PAGE_SECTION_ANCHOR_ID.Hero}
          className="relative z-10 scroll-mt-[var(--page-header-height)] overflow-visible"
        >
          <HeroSection
            content={hero}
            chiffres={remessEnChiffres}
            showChiffres={visible("REMESS en chiffres")}
          />
        </div>
      ) : null}

      {bodyOrder.map((label) =>
        visible(label) ? <Fragment key={label}>{renderBodySection(label)}</Fragment> : null,
      )}
    </div>
  );
}
