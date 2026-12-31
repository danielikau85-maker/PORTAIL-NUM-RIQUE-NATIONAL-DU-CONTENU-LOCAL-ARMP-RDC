import { and, eq, sql } from 'drizzle-orm';
import crypto from 'node:crypto';
import { db } from './index.ts';
import {
  roles,
  users,
  userRoles,
  provinces,
  sectors,
  mediaAssets,
  carouselSettings,
  procurementCatalog,
  contentImports,
} from './schema.ts';

let modernizedOnce = false;

const OFFICIAL_ARMP_PHOTOS = [
  {
    category: 'Activités institutionnelles',
    title: 'La Première Ministre Judith Suminwa Tuluka avec la Direction Générale de l’ARMP',
    caption: 'Clôture du mois dédié aux droits de la femme à Kinshasa en présence de S.E. Madame Judith Suminwa Tuluka, Première Ministre et Autorité de Tutelle, entourée du PCA, du DG Me Claude Kayembe Mbayi, du DGA et de l’Administrateur de l’ARMP.',
    imageUrl: '/assets/armp/armp_pm_suminwa_2026_04_1.png',
    sourceUrl: 'https://armp-rdc.cd/larmp-cloture-le-mois-dedie-aux-droits-de-la-femme-en-presence-de-son-autorite-de-tutelle/',
    photoDate: '2026-04-07',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: true,
    displayOrder: 1,
  },
  {
    category: 'Activités institutionnelles',
    title: 'Remise de portrait officiel à la Première Ministre, Autorité de Tutelle de l’ARMP',
    caption: 'Moment officiel lors de la cérémonie de clôture du mois des droits de la femme organisée par l’ARMP RDC au chapiteau La Marquise à la Gombe.',
    imageUrl: '/assets/armp/armp_pm_suminwa_2026_04_2.png',
    sourceUrl: 'https://armp-rdc.cd/larmp-cloture-le-mois-dedie-aux-droits-de-la-femme-en-presence-de-son-autorite-de-tutelle/',
    photoDate: '2026-04-07',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: true,
    displayOrder: 2,
  },
  {
    category: 'Activités institutionnelles',
    title: 'Le DG de l’ARMP reçu par le Vice-Premier Ministre, Ministre du Budget',
    caption: 'Échanges entre S.E. Adolphe Muzito, Vice-Premier Ministre, Ministre du Budget, et Me Claude Kayembe Mbayi, Directeur Général de l’ARMP, sur l’opérationnalisation du SIGMAP.',
    imageUrl: '/assets/armp/armp_vpm_budget_2026_04.jpg',
    sourceUrl: 'https://armp-rdc.cd/loperationnalisation-du-systeme-integre-de-gestion-des-marches-publics-au-menu-des-echanges-entre-le-vice-premier-ministre-ministre-du-budget-et-directeur-general-de-larmp/',
    photoDate: '2026-04-29',
    provinceCode: 'KIN',
    sectorCode: 'TIC',
    isCarousel: true,
    displayOrder: 3,
  },
  {
    category: 'Activités institutionnelles',
    title: 'Projet d’édit sur la commande publique d’intérêt provincial et des ETD',
    caption: 'L’ARMP coordonne les travaux d’élaboration du projet d’édit fixant les dispositions de la commande publique d’intérêt provincial et des entités territoriales décentralisées.',
    imageUrl: '/assets/armp/armp_edit_provincial_2026_11.jpg',
    sourceUrl: 'https://armp-rdc.cd/lautorite-de-regulation-des-marches-publics-coordonne-les-travaux-delaboration-du-projet-dedit-fixant-les-dispositions-de-la-commande-publique-dinteret-provincial-e/',
    photoDate: '2026-11-25',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: true,
    displayOrder: 4,
  },
  {
    category: 'Activités institutionnelles',
    title: 'Lancement du Centre de Service Partagé du SIGMAP au Centre Financier de Kinshasa',
    caption: 'Mise en œuvre du Centre de Service Partagé du Système Intégré de Gestion des Marchés Publics (SIGMAP) pour renforcer la conformité réglementaire et le suivi des délais.',
    imageUrl: '/assets/armp/armp_sigmap_cfk_2026_07.png',
    sourceUrl: 'https://armp-rdc.cd/lancement-des-activites-du-centre-de-service-partage-du-systeme-integre-de-gestion-des-marches-publics-au-centre-financier-de-kinshasa/',
    photoDate: '2026-07-09',
    provinceCode: 'KIN',
    sectorCode: 'TIC',
    isCarousel: true,
    displayOrder: 5,
  },
  {
    category: 'Activités institutionnelles',
    title: 'Le DG de l’ARMP et l’APROCM autour de la Revue des Marchés Publics',
    caption: 'Échanges entre le Directeur Général de l’ARMP, Me Claude Kayembe Mbayi, et son homologue de l’APROCM sur le programme « Debout Jeunes Congolais » (avec le portrait officiel du Chef de l’État Félix Tshisekedi).',
    imageUrl: '/assets/armp/armp_aprocm_2026_06.jpg',
    sourceUrl: 'https://armp-rdc.cd/le-directeur-general-de-larmp-echange-avec-son-homologue-de-lagence-pour-la-promotion-des-classes-moyennes-congolaises-aprocm/',
    photoDate: '2026-06-11',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: false,
    displayOrder: 6,
  },
  {
    category: 'Activités institutionnelles',
    title: '15e anniversaire de l’ARMP et de la Loi n° 10/010 sur les marchés publics',
    caption: 'Célébration officielle des 15 ans de la création de l’ARMP et de la promulgation de la Loi relative aux marchés publics en RDC.',
    imageUrl: '/assets/armp/armp_15ans_2025_06_2.png',
    sourceUrl: 'https://armp-rdc.cd/larmp-celebre-un-double-evenement-le-15eme-anniversaire-de-sa-creation-et-celui-de-la-loi-relative-aux-marches-publics/',
    photoDate: '2025-06-04',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: false,
    displayOrder: 7,
  },
  {
    category: 'Activités institutionnelles',
    title: 'Réunion ARMP – Banque mondiale sur l’évaluation MAPS II',
    caption: 'Échanges institutionnels entre l’ARMP RDC et les experts de la Banque mondiale sur la mise en œuvre des recommandations de l’évaluation MAPS II.',
    imageUrl: '/assets/armp/armp_banque_mondiale_2025_02.jpg',
    sourceUrl: 'https://armp-rdc.cd/reunion-entre-lautorite-de-regulation-des-marches-publics-et-les-experts-de-la-banque-mondiale-sur-la-mise-en-oeuvre-des-recommandations-de-levaluation-maps-ii/',
    photoDate: '2025-02-17',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: false,
    displayOrder: 8,
  },
  {
    category: 'Construction & Infrastructures',
    title: 'Participation de l’ARMP RDC à la 12e édition d’ExpoBeton à Kinshasa',
    caption: 'Présence institutionnelle et stand de sensibilisation de l’ARMP RDC auprès des acteurs du BTP, de l’énergie et des infrastructures lors d’ExpoBeton Kinshasa.',
    imageUrl: '/assets/armp/armp_expobeton_2026_10.png',
    sourceUrl: 'https://armp-rdc.cd/participation-de-lautorite-de-regulation-des-marches-publics-a-la-12eme-edition-de-expobeton-a-kinshasa/',
    photoDate: '2026-10-08',
    provinceCode: 'KIN',
    sectorCode: 'BTP',
    isCarousel: false,
    displayOrder: 9,
  },
  {
    category: 'Formation professionnelle',
    title: 'Renforcement des capacités du FOGEC en commande publique',
    caption: 'Le FOGEC renforce les compétences d’un deuxième groupe de son personnel dans les procédures de la commande publique avec l’accompagnement de l’ARMP.',
    imageUrl: '/assets/armp/armp_fogec_2026_12.png',
    sourceUrl: 'https://armp-rdc.cd/le-fogec-renforce-les-competences-dun-deuxieme-groupe-de-son-personnel-dans-les-procedures-de-la-commande-publique/',
    photoDate: '2026-12-21',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: false,
    displayOrder: 10,
  },
  {
    category: 'Formation professionnelle',
    title: 'Clôture de la formation à l’Unité de Gestion « UGP-MOD »',
    caption: 'Clôture de la session de renforcement des capacités à l’Unité de Gestion du Programme de Modernisation de la Douane (UGP-MOD).',
    imageUrl: '/assets/armp/armp_ugpmod_2026_12.png',
    sourceUrl: 'https://armp-rdc.cd/cloture-de-la-formation-a-lunite-de-gestion-du-programme-de-modernisation-de-la-douane-ugp-mod/',
    photoDate: '2026-12-03',
    provinceCode: 'KIN',
    sectorCode: 'LOG',
    isCarousel: false,
    displayOrder: 11,
  },
  {
    category: 'Formation professionnelle',
    title: 'Formation sur les procédures de la commande publique au Fonds Forestier National',
    caption: 'Clôture des travaux de formation sur les procédures de passation et d’exécution des marchés publics au bénéfice des cadres du FFN.',
    imageUrl: '/assets/armp/armp_ffn_2026_11.png',
    sourceUrl: 'https://armp-rdc.cd/cloture-de-la-formation-sur-les-procedures-de-la-commande-publique-au-fonds-forestier-national/',
    photoDate: '2026-11-09',
    provinceCode: 'KIN',
    sectorCode: 'AGR',
    isCarousel: false,
    displayOrder: 12,
  },
  {
    category: 'Formation professionnelle',
    title: 'Clôture de la formation sur la commande publique au FOLUCCO',
    caption: 'Remise de documents et clôture du séminaire de formation sur la commande publique au Fonds de Lutte Contre le Crime Organisé (FOLUCCO).',
    imageUrl: '/assets/armp/armp_folucco_2026_10.png',
    sourceUrl: 'https://armp-rdc.cd/cloture-de-la-formation-sur-la-commande-publique-au-fonds-de-lutte-contre-le-crime-organise-folucco/',
    photoDate: '2026-10-13',
    provinceCode: 'KIN',
    sectorCode: 'SER',
    isCarousel: false,
    displayOrder: 13,
  },
];

async function syncOfficialArmpMedia(
  pByCode: Map<string, number>,
  sByCode: Map<string, number>,
): Promise<void> {
  // Remove legacy illustrative placeholder from ARMP_OFFICIEL collection
  await db
    .delete(mediaAssets)
    .where(
      and(
        eq(mediaAssets.collection, 'ARMP_OFFICIEL'),
        eq(mediaAssets.imageUrl, '/src/assets/images/hero_kinshasa_infrastructure_1798714625830.jpg'),
      ),
    );

  // Ensure illustrative CONTENU_LOCAL visuals stay out of the main official ARMP hero carousel
  await db
    .update(mediaAssets)
    .set({ isCarousel: false })
    .where(and(eq(mediaAssets.collection, 'CONTENU_LOCAL'), eq(mediaAssets.sourceType, 'ILLUSTRATIF')));

  // Upsert all verified official ARMP RDC photographs
  for (const photo of OFFICIAL_ARMP_PHOTOS) {
    const existing = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(eq(mediaAssets.imageUrl, photo.imageUrl))
      .limit(1);

    const payload = {
      collection: 'ARMP_OFFICIEL',
      sourceType: 'OFFICIEL_ARMP',
      category: photo.category,
      title: photo.title,
      caption: photo.caption,
      imageUrl: photo.imageUrl,
      sourceName: 'ARMP RDC (armp-rdc.cd)',
      sourceUrl: photo.sourceUrl,
      credit: '© ARMP RDC — Source officielle armp-rdc.cd',
      photoDate: photo.photoDate,
      provinceId: pByCode.get(photo.provinceCode) ?? null,
      sectorId: sByCode.get(photo.sectorCode) ?? null,
      isCarousel: photo.isCarousel,
      displayOrder: photo.displayOrder,
      isPublished: true,
    };

    if (existing[0]) {
      await db.update(mediaAssets).set(payload).where(eq(mediaAssets.id, existing[0].id));
    } else {
      await db.insert(mediaAssets).values(payload);
    }
  }
}

export async function ensureModernizationSeed(): Promise<void> {
  if (modernizedOnce) return;

  // 1. Ensure the 7+ RBAC roles requested exist idempotently
  const extraRoles = [
    {
      code: 'PROVINCIAL_ADMIN',
      label: 'Administrateur provincial',
      description: 'Gestion et suivi des dossiers et entreprises rattachés à sa province d’affectation',
    },
    {
      code: 'VALIDATION_AUTHORITY',
      label: 'Autorité de validation',
      description: 'Examen final, validation et prise de décisions motivées sur les dossiers instruits',
    },
    {
      code: 'AUDITOR',
      label: 'Auditeur (lecture seule)',
      description: 'Consultation des dossiers, décisions, contrôles et journaux d’audit sans droit de modification',
    },
  ];
  for (const r of extraRoles) {
    await db.insert(roles).values(r).onConflictDoNothing();
  }

  // 2. Carousel settings default row
  const [{ count: csCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(carouselSettings);
  if (csCount === 0) {
    await db.insert(carouselSettings).values({
      autoPlayEnabled: true,
      intervalSeconds: 6,
    });
  }

  const provRows = await db.select().from(provinces);
  const secRows = await db.select().from(sectors);
  const pByCode = new Map(provRows.map((p) => [p.code, p.id]));
  const sByCode = new Map(secRows.map((s) => [s.code, s.id]));

  // 3a. Sync real official ARMP RDC photographs into media_assets (always runs once per server start)
  await syncOfficialArmpMedia(pByCode, sByCode);

  // 3b. Seed illustrative CONTENU_LOCAL gallery assets only if none exist yet
  const [{ count: localMediaCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(mediaAssets)
    .where(eq(mediaAssets.collection, 'CONTENU_LOCAL'));

  if (localMediaCount === 0) {
    await db.insert(mediaAssets).values([
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Construction & Infrastructures',
        title: 'Ingénierie civile et maîtrise d’œuvre nationale',
        caption: 'Équipes d’ingénieurs congolais sur un chantier d’infrastructure publique (scène illustrative de démonstration).',
        imageUrl: '/src/assets/images/feature_congolese_engineering_1798714626826.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors entreprise réelle',
        photoDate: '2026-11-18',
        provinceId: pByCode.get('KOC') ?? null,
        sectorId: sByCode.get('BTP') ?? null,
        isCarousel: false,
        displayOrder: 10,
        isPublished: true,
      },
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Formation professionnelle',
        title: 'Transfert de compétences et ateliers techniques',
        caption: 'Session de formation pratique en maintenance industrielle et électricité (visuel illustratif).',
        imageUrl: '/src/assets/images/feature_industrial_training_1798714626710.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors événement officiel ARMP',
        photoDate: '2026-11-10',
        provinceId: pByCode.get('HKA') ?? null,
        sectorId: sByCode.get('ENE') ?? null,
        isCarousel: false,
        displayOrder: 11,
        isPublished: true,
      },
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Transport & Logistique',
        title: 'Fournisseurs locaux et matériaux de construction',
        caption: 'Plateforme d’approvisionnement en acier, bois traité et matériaux produits localement (illustration).',
        imageUrl: '/src/assets/images/feature_local_supply_logistics_1798714627127.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors fournisseur réel',
        photoDate: '2026-10-28',
        provinceId: pByCode.get('KOC') ?? null,
        sectorId: sByCode.get('LOG') ?? null,
        isCarousel: false,
        displayOrder: 12,
        isPublished: true,
      },
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Agriculture & Transformation',
        title: 'Transformation agro-industrielle locale',
        caption: 'Chaîne de contrôle qualité sur des produits agricoles locaux transformés en RDC (illustration).',
        imageUrl: '/src/assets/images/gallery_agro_processing_1798717881458.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors entreprise réelle',
        photoDate: '2026-12-05',
        provinceId: pByCode.get('KWL') ?? null,
        sectorId: sByCode.get('AGR') ?? null,
        isCarousel: false,
        displayOrder: 13,
        isPublished: true,
      },
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Entrepreneuriat féminin',
        title: 'Leadership féminin et PME congolaises',
        caption: 'Dirigeantes de bureaux d’études et PME locales analysant des prototypes de matériaux (illustration).',
        imageUrl: '/src/assets/images/gallery_women_entrepreneurship_1798717880693.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors entreprise réelle',
        photoDate: '2026-12-09',
        provinceId: pByCode.get('KIN') ?? null,
        sectorId: sByCode.get('SER') ?? null,
        isCarousel: false,
        displayOrder: 14,
        isPublished: true,
      },
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Jeunesse & Innovation',
        title: 'Jeunesse congolaise et ingénierie numérique',
        caption: 'Développeurs et techniciens télécoms collaborant sur des outils de diagnostic réseau (illustration).',
        imageUrl: '/src/assets/images/gallery_youth_tech_innovation_1798717881528.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors entreprise réelle',
        photoDate: '2026-12-12',
        provinceId: pByCode.get('NKV') ?? null,
        sectorId: sByCode.get('TIC') ?? null,
        isCarousel: false,
        displayOrder: 15,
        isPublished: true,
      },
      {
        collection: 'CONTENU_LOCAL',
        sourceType: 'ILLUSTRATIF',
        category: 'Énergie',
        title: 'Électrification solaire et compétences locales',
        caption: 'Techniciens nationaux inspectant une centrale photovoltaïque de proximité (illustration).',
        imageUrl: '/src/assets/images/gallery_energy_solar_grid_1798717881210.jpg',
        sourceName: 'Banque illustrative de préproduction',
        sourceUrl: '',
        credit: 'Visuel illustratif — hors entreprise réelle',
        photoDate: '2026-12-14',
        provinceId: pByCode.get('LUA') ?? null,
        sectorId: sByCode.get('ENE') ?? null,
        isCarousel: false,
        displayOrder: 16,
        isPublished: true,
      },
    ]);
  }

  // 4. Seed initial illustrative procurement catalog entries (documented statuses, null amounts when unpublished)
  const [{ count: catCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(procurementCatalog);
  if (catCount === 0) {
    await db.insert(procurementCatalog).values([
      {
        reference: 'EX-AAO-2026-KIN-014',
        title: 'Avis illustratif — Travaux d’assainissement et voirie secondaire',
        contractingAuthority: 'Entité Illustrative – Travaux & Infrastructures',
        awardeeName: '',
        marketType: 'TRAVAUX',
        documentedStatus: 'APPEL_OFFRES',
        provinceId: pByCode.get('KIN') ?? null,
        sectorId: sByCode.get('BTP') ?? null,
        publishedDate: '2026-11-22',
        publishedAmountUsd: null, // Not published at tender stage!
        summary: 'Exemple de structure d’avis d’appel d’offres. Montant non publié à ce stade.',
        officialSourceUrl: 'https://armp-rdc.cd/',
        isIllustrative: true,
        isPublished: true,
      },
      {
        reference: 'EX-ATT-2026-HKA-009',
        title: 'Attribution illustrative — Fourniture d’équipements électriques MT/BT',
        contractingAuthority: 'Entité Illustrative – Énergie & Réseaux',
        awardeeName: 'Katanga Services Électriques SA (Illustratif)',
        marketType: 'FOURNITURES',
        documentedStatus: 'ATTRIBUTION',
        provinceId: pByCode.get('HKA') ?? null,
        sectorId: sByCode.get('ENE') ?? null,
        publishedDate: '2026-10-30',
        publishedAmountUsd: '1450000.00',
        summary: 'Exemple d’avis d’attribution publiable avec indication du montant officiellement communiqué.',
        officialSourceUrl: 'https://armp-rdc.cd/',
        isIllustrative: true,
        isPublished: true,
      },
      {
        reference: 'EX-CTR-2026-KOC-003',
        title: 'Contrat signé illustratif — Services de transit et stockage portuaire',
        contractingAuthority: 'Entité Illustrative – Développement Provincial',
        awardeeName: 'Logistique Fleuve & Rail SARLU (Illustratif)',
        marketType: 'SERVICES',
        documentedStatus: 'CONTRAT_SIGNE',
        provinceId: pByCode.get('KOC') ?? null,
        sectorId: sByCode.get('LOG') ?? null,
        publishedDate: '2026-11-05',
        publishedAmountUsd: '1120000.00',
        summary: 'Exemple de contrat signé rattaché au suivi de contenu local.',
        officialSourceUrl: 'https://armp-rdc.cd/',
        isIllustrative: true,
        isPublished: true,
      },
      {
        reference: 'EX-PPP-2026-LUA-002',
        title: 'Projet PPP illustratif — Micro-réseau solaire hybride régional',
        contractingAuthority: 'Entité Illustrative – Énergie & Réseaux',
        awardeeName: '',
        marketType: 'PPP',
        documentedStatus: 'PPP',
        provinceId: pByCode.get('LUA') ?? null,
        sectorId: sByCode.get('ENE') ?? null,
        publishedDate: '2026-12-02',
        publishedAmountUsd: null,
        summary: 'Exemple de fiche projet PPP suivie pour les engagements de formation et d’emploi national.',
        officialSourceUrl: 'https://armp-rdc.cd/',
        isIllustrative: true,
        isPublished: true,
      },
      {
        reference: 'EX-RAP-2026-NAT-001',
        title: 'Rapport illustratif — Modèle de synthèse annuelle des marchés suivis',
        contractingAuthority: 'ARMP RDC (Gabarit de préproduction)',
        awardeeName: '',
        marketType: 'PRESTATIONS_INTELLECTUELLES',
        documentedStatus: 'RAPPORT',
        provinceId: pByCode.get('KIN') ?? null,
        sectorId: sByCode.get('SER') ?? null,
        publishedDate: '2026-12-15',
        publishedAmountUsd: null,
        summary: 'Emplacement réservé aux rapports officiels et audits dès publication autorisée.',
        officialSourceUrl: 'https://armp-rdc.cd/',
        isIllustrative: true,
        isPublished: true,
      },
    ]);
  }

  // 4b. Ensure additional illustrative PPP catalog entries exist (idempotent)
  const extraPppEntries = [
    {
      reference: 'EX-PPP-2026-KOC-005',
      title: 'Contrat PPP illustratif — Modernisation logistique et plateforme portuaire',
      contractingAuthority: 'Entité Illustrative – Infrastructures & Transport',
      awardeeName: 'Consortium Fleuve & Port (Illustratif)',
      marketType: 'PPP',
      documentedStatus: 'PPP',
      provinceId: pByCode.get('KOC') ?? null,
      sectorId: sByCode.get('LOG') ?? null,
      publishedDate: '2026-12-10',
      publishedAmountUsd: null,
      summary: 'Exemple de partenariat public-privé comportant des engagements de transfert de compétences et de sous-traitance nationale.',
      officialSourceUrl: 'https://armp-rdc.cd/',
      isIllustrative: true,
      isPublished: true,
    },
    {
      reference: 'EX-PPP-2026-KIN-008',
      title: 'Projet PPP illustratif — Réseau métropolitain de fibre optique et data center public',
      contractingAuthority: 'Entité Illustrative – Économie Numérique',
      awardeeName: '',
      marketType: 'PPP',
      documentedStatus: 'PPP',
      provinceId: pByCode.get('KIN') ?? null,
      sectorId: sByCode.get('TIC') ?? null,
      publishedDate: '2026-12-19',
      publishedAmountUsd: null,
      summary: 'Exemple de fiche projet PPP suivie pour l’emploi local des jeunes ingénieurs congolais et l’hébergement souverain.',
      officialSourceUrl: 'https://armp-rdc.cd/',
      isIllustrative: true,
      isPublished: true,
    },
  ];
  for (const ppp of extraPppEntries) {
    await db.insert(procurementCatalog).values(ppp).onConflictDoNothing();
  }

  // 4c. Ensure owner bootstrap account holds SUPER_ADMIN + ARMP_ADMIN immediately in DB if already registered
  const ownerEmails = Array.from(
    new Set([
      'danielikau85@gmail.com',
      ...(process.env['ARMP_BOOTSTRAP_ADMIN_EMAILS'] ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ]),
  );
  for (const email of ownerEmails) {
    const [ownerRow] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (!ownerRow) continue;
    for (const rCode of ['SUPER_ADMIN', 'ARMP_ADMIN']) {
      const [rRow] = await db.select({ id: roles.id }).from(roles).where(eq(roles.code, rCode)).limit(1);
      if (rRow) {
        await db.insert(userRoles).values({ userId: ownerRow.id, roleId: rRow.id }).onConflictDoNothing();
      }
    }
    await db.update(users).set({ isActive: true }).where(eq(users.id, ownerRow.id));
  }

  // 5. Seed one illustrative content import moderation entry
  const [{ count: impCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(contentImports);
  if (impCount === 0) {
    const dedupHash = crypto.createHash('sha256').update('armp-rdc.cd|exemple-ppm-2027').digest('hex');
    await db
      .insert(contentImports)
      .values({
        sourcePlatform: 'armp-rdc.cd',
        sourceUrl: 'https://armp-rdc.cd/',
        dedupHash,
        contentType: 'COMMUNIQUE',
        title: 'Exemple de file de curation — Publication officielle en attente de validation',
        summary: 'Illustration du circuit de modération humaine avant toute mise en ligne publique (importé → en vérification → validé → publié).',
        publishedDate: '2026-12-18',
        rawPayloadJson: JSON.stringify({ note: 'Donnée illustrative de démonstration du centre d’importation' }),
        status: 'EN_VERIFICATION',
        reviewNote: 'Vérifier la référence officielle et les droits avant publication.',
      })
      .onConflictDoNothing();
  }

  modernizedOnce = true;
}
