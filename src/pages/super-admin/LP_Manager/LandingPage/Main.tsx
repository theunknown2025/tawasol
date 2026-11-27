import {
  DEFAULT_A_PROPOS_REMESS_CONTENT,
  DEFAULT_EQUIPE_REMESS_CONTENT,
  DEFAULT_EQUIPE_CONTENT,
  DEFAULT_NOS_MEMBRES_CONTENT,
  DEFAULT_NOS_PARTENAIRES_CONTENT,
  DEFAULT_GALERIE_CONTENT,
  DEFAULT_CONTACTER_NOUS_CONTENT,
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_HEADER_CONTENT,
  DEFAULT_HERO_CONTENT,
  DEFAULT_MOT_DU_PRESIDENT_CONTENT,
  DEFAULT_REMESS_EN_CHIFFRES_CONTENT,
  type AProposRemessContent,
  type EquipeRemessContent,
  type EquipeContent,
  type NosMembresContent,
  type NosPartenairesContent,
  type GalerieContent,
  type ContacterNousContent,
  type FooterContent,
  type HeaderContent,
  type HeroSectionContent,
  type MotDuPresidentContent,
  type RemessEnChiffresContent,
} from "../types";
import type { LandingPageSectionLabel } from "./landingPageSectionLabels";
import {
  createDefaultSectionOrder,
  createDefaultSectionVisibility,
  type LandingSectionVisibilityMap,
} from "@/lib/lpLandingSectionVisibility";
import { LandingPagePreviewOutline } from "./LandingPagePreviewOutline";
import { LandingPagePublishedLayout } from "./LandingPagePublishedLayout";

type MainProps = {
  header?: HeaderContent;
  hero?: HeroSectionContent;
  motDuPresident?: MotDuPresidentContent;
  aProposRemess?: AProposRemessContent;
  remessEnChiffres?: RemessEnChiffresContent;
  equipeRemess?: EquipeRemessContent;
  equipe?: EquipeContent;
  nosMembres?: NosMembresContent;
  nosPartenaires?: NosPartenairesContent;
  galerie?: GalerieContent;
  contacterNous?: ContacterNousContent;
  footer?: FooterContent;
  sectionVisibility?: LandingSectionVisibilityMap;
  sectionOrder?: LandingPageSectionLabel[];
  /** Aperçu LP : une zone par section avec son titre (hero = carrousel réel). */
  showSectionOutline?: boolean;
};

export default function Main({
  header = DEFAULT_HEADER_CONTENT,
  hero = DEFAULT_HERO_CONTENT,
  motDuPresident = DEFAULT_MOT_DU_PRESIDENT_CONTENT,
  aProposRemess = DEFAULT_A_PROPOS_REMESS_CONTENT,
  remessEnChiffres = DEFAULT_REMESS_EN_CHIFFRES_CONTENT,
  equipeRemess = DEFAULT_EQUIPE_REMESS_CONTENT,
  equipe = DEFAULT_EQUIPE_CONTENT,
  nosMembres = DEFAULT_NOS_MEMBRES_CONTENT,
  nosPartenaires = DEFAULT_NOS_PARTENAIRES_CONTENT,
  galerie = DEFAULT_GALERIE_CONTENT,
  contacterNous = DEFAULT_CONTACTER_NOUS_CONTENT,
  footer = DEFAULT_FOOTER_CONTENT,
  sectionVisibility = createDefaultSectionVisibility(),
  sectionOrder = createDefaultSectionOrder(),
  showSectionOutline,
}: MainProps) {
  if (showSectionOutline) {
    return (
      <LandingPagePreviewOutline
        header={header}
        hero={hero}
        motDuPresident={motDuPresident}
        aProposRemess={aProposRemess}
        remessEnChiffres={remessEnChiffres}
        equipeRemess={equipeRemess}
        equipe={equipe}
        nosMembres={nosMembres}
        nosPartenaires={nosPartenaires}
        galerie={galerie}
        contacterNous={contacterNous}
        footer={footer}
        sectionVisibility={sectionVisibility}
        sectionOrder={sectionOrder}
      />
    );
  }

  return (
    <LandingPagePublishedLayout
      header={header}
      hero={hero}
      motDuPresident={motDuPresident}
      aProposRemess={aProposRemess}
      remessEnChiffres={remessEnChiffres}
      equipeRemess={equipeRemess}
      equipe={equipe}
      nosMembres={nosMembres}
      nosPartenaires={nosPartenaires}
      galerie={galerie}
      contacterNous={contacterNous}
      footer={footer}
      sectionVisibility={sectionVisibility}
      sectionOrder={sectionOrder}
    />
  );
}
