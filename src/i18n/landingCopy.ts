export type LandingLocale = "fr" | "ar";

export const LANDING_LOCALE_STORAGE_KEY = "remess-landing-locale";

/** Public language switch. Shows the other language only. */
export const LANDING_ARABIC_ENABLED = true;

const fr = {
  language: "Langue",
  pageLoading: "Chargement de la page…",
  pageErrorTitle: "Erreur",
  pageErrorFallback: "Impossible de charger le contenu pour le moment.",
  retry: "Réessayer",
  retrying: "Nouvel essai…",
  updating: "Mise à jour…",
  loading: "Chargement…",
  loadingStats: "Chargement des indicateurs…",
  nav: {
    home: "Accueil",
    events: "Events",
    library: "Bibliothèque",
    map: "Cartographie",
    barometer: "Baromètre",
    opportunities: "Opportunités",
    projects: "Projets",
    site: "Navigation du site",
    sections: "Sections",
    homeSections: "Sections de l’accueil",
    showHomeSections: "Afficher les sections Accueil",
    hideHomeSections: "Masquer les sections Accueil",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    pageSections: "Sections de la page",
    memberSpace: "Espace Membre",
    memberSpaceNav: "Espace membre",
  },
  sectionTitles: {
    Header: "Header",
    Hero: "Accueil",
    "Mot du président": "Mot du président",
    "À propos du REMESS": "À propos du REMESS",
    "REMESS en chiffres": "REMESS en chiffres",
    Cartographie: "Cartographie",
    Baromètre: "Baromètre",
    "Conseil Administrative REMESS": "Conseil Administrative REMESS",
    Équipe: "Équipe",
    "Nos membres": "Nos membres",
    "Nos partenaires": "Nos partenaires",
    "Nos événements": "Nos événements",
    Opportunités: "Opportunités",
    Projets: "Projets",
    Galerie: "Galerie",
    Bibliothèque: "Bibliothèque",
    "Bilan REMESS": "Bilan REMESS",
    Blog: "Blog",
    "Contacter nous": "Contacter nous",
    Footer: "Footer",
  },
  sectionShort: {
    "REMESS en chiffres": "Chiffres",
    "À propos du REMESS": "À propos",
    "Conseil Administrative REMESS": "Conseil",
    Équipe: "Équipe",
    "Mot du président": "Mot du président",
    "Contacter nous": "Contact",
  },
  subtitles: {
    events: "Découvrir les événements organisés par nos membres",
    library: "Consulter une bibliothèque riche en ouvrages et publications.",
    bilan: "Nos réalisations et notre impact sur les territoires.",
  },
  cartography: {
    paragraphs: [
      "La cartographie REMESS rassemble sur une carte interactive du Royaume les coopératives de l’économie sociale et solidaire : agriculture, artisanat, pêche, élevage, tourisme rural et bien d’autres filières.",
      "Explorez le territoire par province, identifiez les acteurs près de chez vous, consultez leurs activités et mesurez en un coup d’œil la densité du réseau coopératif marocain.",
    ],
    stats: {
      cooperativesInscrites: "Coopératives inscrites",
      cooperativesPresidentFemme: "Présidente femme",
      secteursActivite: "Secteurs d’activités",
      provincesCouvertes: "Provinces couvertes",
    },
    unavailable: "Les chiffres de la cartographie ne sont pas disponibles pour le moment.",
    cta: "Découvrir la cartographie",
  },
  barometer: {
    paragraphs: [
      "Le baromètre REMESS rassemble les indicateurs clés du secteur coopératif marocain : densités territoriales, filières d’activité, profils des membres et évolution du chiffre d’affaires.",
      "Des données pour mieux comprendre, valoriser et accompagner les coopératives — un levier de développement durable pour des territoires plus inclusifs.",
    ],
    stats: {
      cooperatives: "Coopératives",
      members: "Membres",
      turnover: "CA estimé (MAD)",
      regions: "Régions couvertes",
    },
    cta: "Découvrir notre baromètre",
  },
  bilan: {
    paragraphs: [
      "Le bilan REMESS retrace nos réalisations et notre impact de 2021 à 2025 : un accompagnement croissant des coopératives résilientes au service d’un Maroc inclusif et durable.",
      "Des résultats concrets sur les territoires — filières agricoles, argan, plantes aromatiques, pêche, artisanat, élevage et écotourisme — avec une couverture nationale dans les 12 régions du Royaume.",
    ],
    stats: {
      cooperatives: "Coopératives accompagnées",
      beneficiaries: "Bénéficiaires directs",
      women: "Femmes bénéficiaires",
      regions: "Régions du Maroc",
    },
    cta: "Découvrir nos Bilans",
  },
  projects: {
    intro: "Nos actions sur le terrain et leurs réalisations.",
    unavailable: "Les chiffres des projets ne sont pas disponibles pour le moment.",
    count: "Projets",
    zones: "Zones d’intervention",
    achievements: "Réalisations",
    cta: "Découvrir nos projets",
  },
  opportunities: {
    title: "Nos opportunités",
    intro: "Découvrez les dernières offres publiées par le REMESS.",
    cta: "Découvrir tous nos opportunités",
  },
  library: {
    latest: "Les trois dernières ressources enregistrées dans la bibliothèque (visibles publiquement une fois publiées).",
    cta: "Voir la bibliothèque",
  },
  blog: {
    latest: "Les derniers articles publiés par l’équipe.",
    empty: "Aucun article de blog publié pour l’instant.",
    cta: "Tous les articles",
  },
  events: {
    loading: "Chargement des evenements...",
    empty: "Aucun evenement publie pour le moment.",
    descriptionSoon: "Description a venir",
    cta: "Naviguer les evenements",
  },
  gallery: {
    allPhotos: "Tous nos photos",
    catalogue: "Catalogue",
    emptySelection: "Aucune photo à afficher pour cette sélection.",
    emptyCatalogues: "Aucun catalogue photo pour l’instant. Configurez la galerie depuis l’éditeur LP.",
    categories: "Catégories de la galerie",
  },
  contact: {
    details: "Coordonnées",
    address: "Adresse",
    phone: "Téléphone",
    email: "E-mail",
    openMaps: "Ouvrir dans Google Maps",
    mapTitle: "Carte Google Maps",
    openLink: "Ouvrir le lien fourni",
  },
  footer: {
    logoAlt: "Logo footer",
    contactForm: "Voir le formulaire de contact",
    quickNav: "Navigation rapide",
    backToTop: "Haut de page",
  },
} as const;

type DeepString<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? readonly DeepString<U>[]
    : { readonly [K in keyof T]: DeepString<T[K]> };

const ar: DeepString<typeof fr> = {
  language: "اللغة",
  pageLoading: "جارٍ تحميل الصفحة…",
  pageErrorTitle: "خطأ",
  pageErrorFallback: "تعذر تحميل المحتوى في الوقت الحالي.",
  retry: "إعادة المحاولة",
  retrying: "جارٍ إعادة المحاولة…",
  updating: "جارٍ التحديث…",
  loading: "جارٍ التحميل…",
  loadingStats: "جارٍ تحميل المؤشرات…",
  nav: {
    home: "الرئيسية",
    events: "الفعاليات",
    library: "المكتبة",
    map: "الخريطة",
    barometer: "البارومتر",
    opportunities: "الفرص",
    projects: "المشاريع",
    site: "تصفح الموقع",
    sections: "الأقسام",
    homeSections: "أقسام الصفحة الرئيسية",
    showHomeSections: "إظهار أقسام الرئيسية",
    hideHomeSections: "إخفاء أقسام الرئيسية",
    openMenu: "فتح القائمة",
    closeMenu: "إغلاق القائمة",
    pageSections: "أقسام الصفحة",
    memberSpace: "فضاء الأعضاء",
    memberSpaceNav: "فضاء الأعضاء",
  },
  sectionTitles: {
    Header: "الترويسة",
    Hero: "الرئيسية",
    "Mot du président": "كلمة الرئيس",
    "À propos du REMESS": "عن ريميس",
    "REMESS en chiffres": "ريميس بالأرقام",
    Cartographie: "الخريطة",
    Baromètre: "البارومتر",
    "Conseil Administrative REMESS": "المجلس الإداري لريميس",
    Équipe: "الفريق",
    "Nos membres": "أعضاؤنا",
    "Nos partenaires": "شركاؤنا",
    "Nos événements": "فعالياتنا",
    Opportunités: "الفرص",
    Projets: "المشاريع",
    Galerie: "معرض الصور",
    Bibliothèque: "المكتبة",
    "Bilan REMESS": "حصيلة ريميس",
    Blog: "المدونة",
    "Contacter nous": "اتصل بنا",
    Footer: "التذييل",
  },
  sectionShort: {
    "REMESS en chiffres": "الأرقام",
    "À propos du REMESS": "من نحن",
    "Conseil Administrative REMESS": "المجلس",
    Équipe: "الفريق",
    "Mot du président": "كلمة الرئيس",
    "Contacter nous": "اتصل بنا",
  },
  subtitles: {
    events: "اكتشفوا الفعاليات التي ينظمها أعضاؤنا",
    library: "تصفحوا مكتبة غنية بالكتب والمنشورات.",
    bilan: "إنجازاتنا وأثرنا في المجالات الترابية.",
  },
  cartography: {
    paragraphs: [
      "تجمع خريطة ريميس على خريطة تفاعلية للمملكة تعاونيات الاقتصاد الاجتماعي والتضامني: الفلاحة، الصناعة التقليدية، الصيد، تربية الماشية، السياحة القروية وقطاعات أخرى.",
      "استكشفوا المجال حسب الإقليم، تعرّفوا على الفاعلين القريبين منكم، اطلعوا على أنشطتهم وقياسوا بنظرة واحدة كثافة الشبكة التعاونية المغربية.",
    ],
    stats: {
      cooperativesInscrites: "التعاونيات المسجلة",
      cooperativesPresidentFemme: "رئيسة امرأة",
      secteursActivite: "قطاعات النشاط",
      provincesCouvertes: "الأقاليم المغطاة",
    },
    unavailable: "أرقام الخريطة غير متاحة في الوقت الحالي.",
    cta: "اكتشف الخريطة",
  },
  barometer: {
    paragraphs: [
      "يجمع بارومتر ريميس المؤشرات الأساسية للقطاع التعاوني المغربي: الكثافة الترابية، سلاسل النشاط، ملامح الأعضاء وتطور رقم المعاملات.",
      "بيانات لفهم التعاونيات وتثمينها ومواكبتها بشكل أفضل — رافعة تنمية مستدامة لمجالات أكثر إدماجاً.",
    ],
    stats: {
      cooperatives: "التعاونيات",
      members: "الأعضاء",
      turnover: "رقم المعاملات التقديري (درهم)",
      regions: "الجهات المغطاة",
    },
    cta: "اكتشف البارومتر",
  },
  bilan: {
    paragraphs: [
      "ترصد حصيلة ريميس إنجازاتنا وأثرنا من 2021 إلى 2025: مواكبة متزايدة للتعاونيات القادرة على الصمود في خدمة مغرب دامج ومستدام.",
      "نتائج ملموسة في المجالات الترابية — سلاسل فلاحية، الأركان، النباتات العطرية، الصيد، الصناعة التقليدية، تربية الماشية والسياحة البيئية — بتغطية وطنية في جهات المملكة الاثنتي عشرة.",
    ],
    stats: {
      cooperatives: "تعاونيات مواكَبة",
      beneficiaries: "مستفيدون مباشرون",
      women: "نساء مستفيدات",
      regions: "جهات المغرب",
    },
    cta: "اكتشف حصيلاتنا",
  },
  projects: {
    intro: "أعمالنا الميدانية وإنجازاتها.",
    unavailable: "أرقام المشاريع غير متاحة في الوقت الحالي.",
    count: "المشاريع",
    zones: "مجالات التدخل",
    achievements: "الإنجازات",
    cta: "اكتشف مشاريعنا",
  },
  opportunities: {
    title: "فرصنا",
    intro: "اكتشفوا أحدث العروض التي ينشرها ريميس.",
    cta: "اكتشف كل فرصنا",
  },
  library: {
    latest: "آخر ثلاثة موارد مسجلة في المكتبة (تظهر للعموم بعد نشرها).",
    cta: "عرض المكتبة",
  },
  blog: {
    latest: "آخر المقالات التي نشرها الفريق.",
    empty: "لا توجد مقالات منشورة في الوقت الحالي.",
    cta: "كل المقالات",
  },
  events: {
    loading: "جارٍ تحميل الفعاليات...",
    empty: "لا توجد فعاليات منشورة في الوقت الحالي.",
    descriptionSoon: "الوصف قريباً",
    cta: "تصفح الفعاليات",
  },
  gallery: {
    allPhotos: "كل الصور",
    catalogue: "ألبوم",
    emptySelection: "لا توجد صور لهذا الاختيار.",
    emptyCatalogues: "لا يوجد ألبوم صور في الوقت الحالي.",
    categories: "تصنيفات المعرض",
  },
  contact: {
    details: "معلومات الاتصال",
    address: "العنوان",
    phone: "الهاتف",
    email: "البريد الإلكتروني",
    openMaps: "فتح في خرائط جوجل",
    mapTitle: "خريطة جوجل",
    openLink: "فتح الرابط",
  },
  footer: {
    logoAlt: "شعار التذييل",
    contactForm: "عرض استمارة الاتصال",
    quickNav: "تصفح سريع",
    backToTop: "أعلى الصفحة",
  },
};

export type LandingCopy = DeepString<typeof fr>;

export const landingCopy: Record<LandingLocale, LandingCopy> = { fr, ar };

export function isLandingLocale(value: string | null): value is LandingLocale {
  return value === "fr" || value === "ar";
}
