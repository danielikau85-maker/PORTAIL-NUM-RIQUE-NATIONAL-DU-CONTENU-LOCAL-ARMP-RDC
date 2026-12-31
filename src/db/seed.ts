import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  provinces,
  sectors,
  roles,
  permissions,
  rolePermissions,
  organizations,
  companies,
  institutions,
  contracts,
  localContentCases,
  localContentDeclarations,
  localContentCommitments,
  suppliers,
  subcontractors,
  trainingPrograms,
  trackingEvents,
  regulatoryRules,
  opportunities,
  portalPublications,
} from './schema.ts';

const DRC_PROVINCES = [
  { code: 'KIN', name: 'Kinshasa', regionGroup: 'Ouest' },
  { code: 'KOC', name: 'Kongo Central', regionGroup: 'Ouest' },
  { code: 'KWG', name: 'Kwango', regionGroup: 'Ouest' },
  { code: 'KWL', name: 'Kwilu', regionGroup: 'Ouest' },
  { code: 'MND', name: 'Mai-Ndombe', regionGroup: 'Ouest' },
  { code: 'KAS', name: 'Kasaï', regionGroup: 'Centre' },
  { code: 'KSC', name: 'Kasaï Central', regionGroup: 'Centre' },
  { code: 'KSO', name: 'Kasaï Oriental', regionGroup: 'Centre' },
  { code: 'LOM', name: 'Lomami', regionGroup: 'Centre' },
  { code: 'SNK', name: 'Sankuru', regionGroup: 'Centre' },
  { code: 'HKA', name: 'Haut-Katanga', regionGroup: 'Sud-Est' },
  { code: 'LUA', name: 'Lualaba', regionGroup: 'Sud-Est' },
  { code: 'HLO', name: 'Haut-Lomami', regionGroup: 'Sud-Est' },
  { code: 'TAN', name: 'Tanganyika', regionGroup: 'Sud-Est' },
  { code: 'ITU', name: 'Ituri', regionGroup: 'Est' },
  { code: 'NKV', name: 'Nord-Kivu', regionGroup: 'Est' },
  { code: 'SKV', name: 'Sud-Kivu', regionGroup: 'Est' },
  { code: 'MNM', name: 'Maniema', regionGroup: 'Est' },
  { code: 'TSH', name: 'Tshopo', regionGroup: 'Nord-Est' },
  { code: 'BUE', name: 'Bas-Uele', regionGroup: 'Nord-Est' },
  { code: 'HUE', name: 'Haut-Uele', regionGroup: 'Nord-Est' },
  { code: 'MON', name: 'Mongala', regionGroup: 'Nord-Ouest' },
  { code: 'NUB', name: 'Nord-Ubangi', regionGroup: 'Nord-Ouest' },
  { code: 'SUB', name: 'Sud-Ubangi', regionGroup: 'Nord-Ouest' },
  { code: 'EQU', name: 'Équateur', regionGroup: 'Nord-Ouest' },
  { code: 'TSP', name: 'Tshuapa', regionGroup: 'Nord-Ouest' },
];

const SECTORS = [
  { code: 'BTP', name: 'Bâtiment et Travaux Publics', description: 'Routes, ponts, bâtiments publics et assainissement' },
  { code: 'ENE', name: 'Énergie et Eau', description: 'Électrification, solaire, hydroélectricité et adduction d’eau' },
  { code: 'TIC', name: 'Numérique et Télécommunications', description: 'Infrastructures TIC, logiciels, cybersécurité et réseaux' },
  { code: 'LOG', name: 'Transport et Logistique', description: 'Fret national, entreposage, ports et transit' },
  { code: 'SAN', name: 'Santé et Équipements Médicaux', description: 'Fournitures médicales, laboratoires et hôpitaux' },
  { code: 'AGR', name: 'Agro-industrie et Fournitures', description: 'Production locale, restauration collective et transformation' },
  { code: 'IND', name: 'Industrie et Matériaux Locaux', description: 'Ciment, acier, bois traité, menuiserie et équipements' },
  { code: 'SER', name: 'Services et Ingénierie', description: 'Études, conseil, maintenance, sécurité et formation' },
];

const ROLE_DEFS = [
  { code: 'PUBLIC_USER', label: 'Usager public', description: 'Consultation du portail public et dépôt de demandes d’assistance' },
  { code: 'COMPANY_USER', label: 'Entreprise enregistrée', description: 'Gestion du profil entreprise, justificatifs et suivi de ses dossiers' },
  { code: 'INSTITUTION_USER', label: 'Institution publique', description: 'Ouverture des dossiers de contenu local et dépôt des déclarations par contrat' },
  { code: 'INSTRUCTOR_AGENT', label: 'Agent instructeur', description: 'Examen des dossiers affectés, observations et demandes de complément' },
  { code: 'CONTROLLER_AGENT', label: 'Agent contrôleur', description: 'Vérification documentaire et sur site, rédaction des rapports de contrôle' },
  { code: 'DECISION_AUTHORITY', label: 'Autorité de décision', description: 'Prise de décisions motivées et délivrance des certifications sous réserve juridique' },
  { code: 'ARMP_ADMIN', label: 'Administrateur ARMP', description: 'Supervision nationale, gestion des comptes, référentiels, affectations et audit' },
  { code: 'SUPER_ADMIN', label: 'Super Administrateur', description: 'Administration système complète et gouvernance des paramètres' },
];

const PERMISSION_DEFS = [
  { code: 'companies.read_own', label: 'Consulter son entreprise', module: 'ENTREPRISES' },
  { code: 'companies.write_own', label: 'Mettre à jour son entreprise', module: 'ENTREPRISES' },
  { code: 'companies.verify', label: 'Vérifier les entreprises', module: 'ENTREPRISES' },
  { code: 'institutions.manage_own', label: 'Gérer son institution', module: 'INSTITUTIONS' },
  { code: 'cases.open', label: 'Ouvrir un dossier de contenu local', module: 'DOSSIERS' },
  { code: 'cases.declare', label: 'Soumettre une déclaration par contrat', module: 'DOSSIERS' },
  { code: 'cases.assign', label: 'Affecter les dossiers aux agents', module: 'WORKFLOW' },
  { code: 'cases.instruct', label: 'Instruire et demander des compléments', module: 'CONTROLE' },
  { code: 'cases.inspect', label: 'Réaliser un contrôle / rapport', module: 'CONTROLE' },
  { code: 'cases.decide', label: 'Rendre une décision habilitée', module: 'DECISIONS' },
  { code: 'certifications.issue', label: 'Émettre une certification ARMP', module: 'DECISIONS' },
  { code: 'admin.users', label: 'Gérer utilisateurs et rôles', module: 'ADMIN' },
  { code: 'admin.rules', label: 'Paramétrer les règles réglementaires', module: 'ADMIN' },
  { code: 'audit.read', label: 'Consulter le journal d’audit', module: 'SECURITE' },
];

const ROLE_PERM_MAP: Record<string, string[]> = {
  PUBLIC_USER: [],
  COMPANY_USER: ['companies.read_own', 'companies.write_own'],
  INSTITUTION_USER: ['institutions.manage_own', 'cases.open', 'cases.declare'],
  INSTRUCTOR_AGENT: ['cases.instruct', 'companies.verify'],
  CONTROLLER_AGENT: ['cases.instruct', 'cases.inspect', 'companies.verify'],
  DECISION_AUTHORITY: ['cases.instruct', 'cases.inspect', 'cases.decide', 'certifications.issue', 'audit.read'],
  ARMP_ADMIN: PERMISSION_DEFS.map((p) => p.code),
  SUPER_ADMIN: PERMISSION_DEFS.map((p) => p.code),
};

const REGULATORY_RULES = [
  {
    code: 'RULE-EMPLOI-SEUIL',
    title: 'Seuils d’emploi national par secteur',
    referenceLaw: 'Loi n° 26/018 du 30 juin 2026',
    category: 'QUOTA',
    valueText: 'Non figé dans l’application — en attente des textes d’application',
    isLegalValidated: false,
    validationNote: 'À valider juridiquement avant application opposable. Aucun quota non confirmé n’est codé en dur.',
  },
  {
    code: 'RULE-SOUSTRAIT-ARSP',
    title: 'Articulation des compétences ARMP / ARSP',
    referenceLaw: 'Loi sur le contenu local & textes sectoriels',
    category: 'COMPETENCE',
    valueText: 'ARMP compétente pour la commande publique (marchés publics & PPP)',
    isLegalValidated: false,
    validationNote: 'Frontière de compétences et protocoles d’interopérabilité à confirmer par note juridique conjointe.',
  },
  {
    code: 'RULE-FREQ-DECLARATION',
    title: 'Fréquence et déclarant principal',
    referenceLaw: 'Choix de cadrage du portail ARMP RDC',
    category: 'DELAI',
    valueText: 'Par contrat — déclarant principal : institution publique contractante',
    isLegalValidated: true,
    validationNote: 'Règle fonctionnelle validée pour le périmètre du portail.',
  },
  {
    code: 'RULE-CERTIF-ARMP',
    title: 'Délivrance de la certification contenu local',
    referenceLaw: 'Loi n° 26/018 du 30 juin 2026',
    category: 'CERTIFICATION',
    valueText: 'Aucune certification automatique — instruction humaine requise',
    isLegalValidated: false,
    validationNote: 'Autorité signataire et effets juridiques exacts de la certification soumis à validation juridique.',
  },
  {
    code: 'RULE-DELAIS-INSTRUCTION',
    title: 'Délais de traitement et de complément',
    referenceLaw: 'Textes d’application (à publier)',
    category: 'DELAI',
    valueText: 'Paramétrable — aucun délai légal impératif présumé',
    isLegalValidated: false,
    validationNote: 'À configurer dès adoption des arrêtés et circulaires d’application.',
  },
  {
    code: 'RULE-ARCHIVAGE-DUREE',
    title: 'Conservation et archivage légal des dossiers',
    referenceLaw: 'Code du numérique & règles d’archives publiques',
    category: 'ARCHIVAGE',
    valueText: 'Conservation logique horodatée — durée réglementaire paramétrable',
    isLegalValidated: false,
    validationNote: 'Durée d’archivage définitif et politique de purge à approuver par la Direction Juridique.',
  },
];

const PUBLICATIONS = [
  {
    kind: 'TEXTE_REGLEMENTAIRE',
    title: 'Présentation générale de la Loi n° 26/018 du 30 juin 2026 relative au contenu local',
    summary: 'Cadre légal national visant la valorisation des entreprises congolaises, de l’emploi national et du transfert de compétences.',
    content: 'Ce portail est conçu pour opérationnaliser le suivi du contenu local dans la commande publique conformément à la Loi n° 26/018 du 30 juin 2026. Les textes consolidés et arrêtés d’application officiels seront publiés dès transmission authentifiée par le Journal Officiel et les services juridiques de l’ARMP.',
    referenceCode: 'LOI-26-018-2026',
    publishedDate: '2026-06-30',
    mediaLabel: 'Cadre légal',
    isIllustrative: false,
  },
  {
    kind: 'GUIDE',
    title: 'Guide pratique : inscription au Registre national des entreprises',
    summary: 'Étapes de constitution du dossier administratif et pièces justificatives attendues avant vérification.',
    content: 'Toute entreprise nationale ou opérateur concerné peut déposer une demande d’enregistrement en renseignant son RCCM, son Identification Nationale, son NIF, ses secteurs d’activité, ses effectifs et ses capacités techniques. L’inscription ne vaut pas agrément ni certification automatique : chaque profil fait l’objet d’une vérification documentaire par un service habilité.',
    referenceCode: 'GUIDE-ENT-01',
    publishedDate: '2026-09-15',
    mediaLabel: 'Guide entreprises',
    isIllustrative: true,
  },
  {
    kind: 'GUIDE',
    title: 'Guide pratique : déclaration du contenu local par contrat (Institutions)',
    summary: 'Procédure d’ouverture de dossier par marché public ou contrat PPP et suivi TRACK.',
    content: 'L’autorité contractante ouvre un dossier unique pour chaque marché ou contrat PPP concerné, déclare les engagements d’emploi national, de formation, d’approvisionnement local, de sous-traitance et de transfert de compétences, puis dépose les justificatifs probants. Un numéro TRACK et un QR code non confidentiel permettent de suivre les étapes d’avancement.',
    referenceCode: 'GUIDE-INST-02',
    publishedDate: '2026-09-20',
    mediaLabel: 'Guide institutions',
    isIllustrative: true,
  },
  {
    kind: 'ACTUALITE',
    title: 'Déploiement progressif du portail national sur les 26 provinces de la RDC',
    summary: 'Structuration du référentiel territorial pour un pilotage déconcentré du contenu local.',
    content: 'Le portail couvre les 26 provinces de la République démocratique du Congo afin d’offrir une visibilité consolidée entre données déclarées, données contrôlées et données validées. Contenu illustratif de préproduction — à remplacer par les communiqués validés de l’ARMP.',
    referenceCode: 'ACTU-PREPROD-01',
    publishedDate: '2026-10-12',
    mediaLabel: 'Actualité illustrative',
    isIllustrative: true,
  },
  {
    kind: 'COMMUNIQUE',
    title: 'Note d’information : caractère non substitutif du portail vis-à-vis de SIGMAP',
    summary: 'Précision sur le périmètre spécialisé du portail du contenu local.',
    content: 'Le portail numérique national du contenu local constitue un service spécialisé de l’écosystème ARMP. Il ne remplace pas la passation des marchés publics et prépare une interopérabilité encadrée avec SIGMAP sous réserve des autorisations institutionnelles requises.',
    referenceCode: 'COMM-PREPROD-02',
    publishedDate: '2026-11-02',
    mediaLabel: 'Note de périmètre',
    isIllustrative: true,
  },
  {
    kind: 'FAQ',
    title: 'L’inscription d’une entreprise vaut-elle certification ou agrément ?',
    summary: 'Clarification sur le statut juridique de l’enregistrement initial.',
    content: 'Non. L’inscription crée une fiche déclarative soumise à vérification par les services habilités. Aucune certification automatique n’est accordée par le simple enregistrement sur le portail.',
    referenceCode: 'FAQ-01',
    publishedDate: '2026-10-01',
    mediaLabel: 'Questions fréquentes',
    isIllustrative: false,
  },
  {
    kind: 'FAQ',
    title: 'Qui est le déclarant principal du contenu local sur un marché public ?',
    summary: 'Précision sur la responsabilité déclarative par contrat.',
    content: 'Dans le cadrage retenu, l’institution publique (autorité contractante) est le déclarant principal, sur une base par contrat (marché public ou contrat PPP). L’ARMP assure le contrôle et la certification sous réserve de validation juridique.',
    referenceCode: 'FAQ-02',
    publishedDate: '2026-10-01',
    mediaLabel: 'Questions fréquentes',
    isIllustrative: false,
  },
  {
    kind: 'FAQ',
    title: 'Quelles informations sont visibles lorsqu’on scanne un QR code TRACK ?',
    summary: 'Protection des données confidentielles sur le suivi public.',
    content: 'Le QR code public n’expose jamais les données nominatives, pièces financières ou justificatifs internes. Il affiche uniquement la référence du dossier, son statut courant et les jalons publics validés.',
    referenceCode: 'FAQ-03',
    publishedDate: '2026-10-01',
    mediaLabel: 'Questions fréquentes',
    isIllustrative: false,
  },
  {
    kind: 'VIDEO_SPOT',
    title: 'Spot de sensibilisation : comprendre la valeur du contenu local en RDC',
    summary: 'Capsule d’information destinée aux opérateurs économiques et autorités contractantes (support média à raccorder).',
    content: 'Espace réservé à la diffusion du spot officiel de sensibilisation de l’ARMP dès validation des droits et fourniture du flux vidéo institutionnel.',
    referenceCode: 'MEDIA-SPOT-01',
    publishedDate: '2026-11-15',
    mediaLabel: 'Spot média (à raccorder)',
    isIllustrative: true,
  },
];

let seededOnce = false;

export async function ensureSeedData(): Promise<void> {
  if (seededOnce) return;

  // Check quickly if provinces already populated
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(provinces);
  if (count >= 26) {
    seededOnce = true;
    return;
  }

  for (const p of DRC_PROVINCES) {
    await db.insert(provinces).values(p).onConflictDoNothing();
  }
  for (const s of SECTORS) {
    await db.insert(sectors).values(s).onConflictDoNothing();
  }
  for (const r of ROLE_DEFS) {
    await db.insert(roles).values(r).onConflictDoNothing();
  }
  for (const perm of PERMISSION_DEFS) {
    await db.insert(permissions).values(perm).onConflictDoNothing();
  }

  const allRoles = await db.select().from(roles);
  const allPerms = await db.select().from(permissions);
  const roleByCode = new Map(allRoles.map((r) => [r.code, r.id]));
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  for (const [roleCode, permCodes] of Object.entries(ROLE_PERM_MAP)) {
    const rId = roleByCode.get(roleCode);
    if (!rId) continue;
    for (const pc of permCodes) {
      const pId = permByCode.get(pc);
      if (!pId) continue;
      await db.insert(rolePermissions).values({ roleId: rId, permissionId: pId }).onConflictDoNothing();
    }
  }

  for (const rr of REGULATORY_RULES) {
    await db.insert(regulatoryRules).values(rr).onConflictDoNothing();
  }

  const existingPubs = await db.select({ count: sql<number>`count(*)::int` }).from(portalPublications);
  if (existingPubs[0].count === 0) {
    await db.insert(portalPublications).values(PUBLICATIONS);
  }

  // Seed illustrative preproduction records clearly flagged isIllustrative: true
  const existingCases = await db.select({ count: sql<number>`count(*)::int` }).from(localContentCases);
  if (existingCases[0].count === 0) {
    const provRows = await db.select().from(provinces);
    const secRows = await db.select().from(sectors);
    const pByCode = new Map(provRows.map((p) => [p.code, p.id]));
    const sByCode = new Map(secRows.map((s) => [s.code, s.id]));

    const [orgArmp] = await db
      .insert(organizations)
      .values({ name: 'ARMP RDC (Référentiel)', orgType: 'ARMP', provinceId: pByCode.get('KIN') })
      .returning();

    const instDefs = [
      {
        name: 'Entité Illustrative – Travaux & Infrastructures (Kinshasa)',
        acronym: 'DEMO-INFRA',
        authorityType: 'ETABLISSEMENT_PUBLIC',
        provinceId: pByCode.get('KIN')!,
        address: 'Kinshasa / Gombe (donnée illustrative)',
        representativeName: 'Direction des Marchés (Exemple)',
        representativeEmail: 'exemple.infra@preprod.local',
      },
      {
        name: 'Entité Illustrative – Énergie & Réseaux (Haut-Katanga)',
        acronym: 'DEMO-ENERGIE',
        authorityType: 'ENTREPRISE_PUBLIQUE',
        provinceId: pByCode.get('HKA')!,
        address: 'Lubumbashi (donnée illustrative)',
        representativeName: 'Point Focal Contenu Local (Exemple)',
        representativeEmail: 'exemple.energie@preprod.local',
      },
      {
        name: 'Entité Illustrative – Développement Provincial (Kongo Central)',
        acronym: 'DEMO-PROV-KC',
        authorityType: 'PROVINCE',
        provinceId: pByCode.get('KOC')!,
        address: 'Matadi (donnée illustrative)',
        representativeName: 'Cellule Passation (Exemple)',
        representativeEmail: 'exemple.kc@preprod.local',
      },
    ];

    const instIds: number[] = [];
    for (const def of instDefs) {
      const [org] = await db.insert(organizations).values({ name: def.name, orgType: 'INSTITUTION', provinceId: def.provinceId }).returning();
      const [inst] = await db
        .insert(institutions)
        .values({ ...def, organizationId: org.id, verificationStatus: 'VERIFIEE', isIllustrative: true })
        .returning();
      instIds.push(inst.id);
    }

    const compDefs = [
      {
        legalName: 'Société Exemple Génie Civil SARL (Illustratif)',
        legalForm: 'SARL',
        rccm: 'CD/KIN/RCCM/DEMO-001',
        idNat: '01-DEMO-001',
        nif: 'A000DEMO1',
        address: 'Commune de Limete, Kinshasa',
        city: 'Kinshasa',
        provinceId: pByCode.get('KIN')!,
        sectorId: sByCode.get('BTP')!,
        specialties: 'Routes urbaines, assainissement, béton armé',
        employeeCount: 145,
        congoleseSharePct: '82.00',
        verificationStatus: 'VERIFIEE',
      },
      {
        legalName: 'Katanga Services Électriques SA (Illustratif)',
        legalForm: 'SA',
        rccm: 'CD/LSH/RCCM/DEMO-002',
        idNat: '02-DEMO-002',
        nif: 'A000DEMO2',
        address: 'Lubumbashi, Haut-Katanga',
        city: 'Lubumbashi',
        provinceId: pByCode.get('HKA')!,
        sectorId: sByCode.get('ENE')!,
        specialties: 'Réseaux basse et moyenne tension, maintenance industrielle',
        employeeCount: 98,
        congoleseSharePct: '74.50',
        verificationStatus: 'VERIFIEE',
      },
      {
        legalName: 'Logistique Fleuve & Rail SARLU (Illustratif)',
        legalForm: 'SARLU',
        rccm: 'CD/MAT/RCCM/DEMO-003',
        idNat: '03-DEMO-003',
        nif: 'A000DEMO3',
        address: 'Matadi, Kongo Central',
        city: 'Matadi',
        provinceId: pByCode.get('KOC')!,
        sectorId: sByCode.get('LOG')!,
        specialties: 'Transit portuaire, entreposage, transport de matériaux',
        employeeCount: 64,
        congoleseSharePct: '100.00',
        verificationStatus: 'EN_VERIFICATION',
      },
      {
        legalName: 'Kivu Ingénierie Numérique SAS (Illustratif)',
        legalForm: 'SAS',
        rccm: 'CD/GOM/RCCM/DEMO-004',
        idNat: '04-DEMO-004',
        nif: 'A000DEMO4',
        address: 'Goma, Nord-Kivu',
        city: 'Goma',
        provinceId: pByCode.get('NKV')!,
        sectorId: sByCode.get('TIC')!,
        specialties: 'Déploiement fibre, archivage numérique, support',
        employeeCount: 38,
        congoleseSharePct: '91.00',
        verificationStatus: 'VERIFIEE',
      },
      {
        legalName: 'Équateur Matériaux & Bois SARL (Illustratif)',
        legalForm: 'SARL',
        rccm: 'CD/MBA/RCCM/DEMO-005',
        idNat: '05-DEMO-005',
        nif: 'A000DEMO5',
        address: 'Mbandaka, Équateur',
        city: 'Mbandaka',
        provinceId: pByCode.get('EQU')!,
        sectorId: sByCode.get('IND')!,
        specialties: 'Bois d’œuvre certifié, menuiserie pour bâtiments publics',
        employeeCount: 52,
        congoleseSharePct: '88.00',
        verificationStatus: 'SOUMISE',
      },
    ];

    const compIds: number[] = [];
    for (const def of compDefs) {
      const [org] = await db.insert(organizations).values({ name: def.legalName, orgType: 'COMPANY', provinceId: def.provinceId }).returning();
      const [c] = await db.insert(companies).values({ ...def, organizationId: org.id, isIllustrative: true }).returning();
      compIds.push(c.id);
    }

    const caseDefs = [
      {
        ref: 'DEMO-MP-2026-KIN-001',
        title: 'Réhabilitation voirie et drainage urbain – Lot illustratif',
        type: 'MARCHE_PUBLIC',
        instId: instIds[0],
        compId: compIds[0],
        holderName: compDefs[0].legalName,
        provCode: 'KIN',
        secCode: 'BTP',
        value: '2450000.00',
        tracking: 'CL-RDC-2026-KIN-0001',
        qrToken: 'qr-demo-kin-0001',
        status: 'DECIDE_CONFORME',
        maturity: 'VALIDEE',
        emp: 120,
        mgmt: 14,
        trainBen: 36,
        trainHours: 480,
        procUsd: '920000.00',
        subUsd: '410000.00',
        supCount: 9,
        subCount: 4,
      },
      {
        ref: 'DEMO-PPP-2026-HKA-002',
        title: 'Modernisation sous-station électrique – Contrat PPP illustratif',
        type: 'PPP',
        instId: instIds[1],
        compId: compIds[1],
        holderName: compDefs[1].legalName,
        provCode: 'HKA',
        secCode: 'ENE',
        value: '5800000.00',
        tracking: 'CL-RDC-2026-HKA-0002',
        qrToken: 'qr-demo-hka-0002',
        status: 'EN_VERIFICATION',
        maturity: 'CONTROLEE',
        emp: 85,
        mgmt: 9,
        trainBen: 24,
        trainHours: 640,
        procUsd: '1450000.00',
        subUsd: '680000.00',
        supCount: 6,
        subCount: 3,
      },
      {
        ref: 'DEMO-MP-2026-KOC-003',
        title: 'Entreposage et fourniture de matériaux portuaires – Lot illustratif',
        type: 'MARCHE_PUBLIC',
        instId: instIds[2],
        compId: compIds[2],
        holderName: compDefs[2].legalName,
        provCode: 'KOC',
        secCode: 'LOG',
        value: '1120000.00',
        tracking: 'CL-RDC-2026-KOC-0003',
        qrToken: 'qr-demo-koc-0003',
        status: 'DECLARATION_SOUMISE',
        maturity: 'DECLAREE',
        emp: 48,
        mgmt: 6,
        trainBen: 15,
        trainHours: 180,
        procUsd: '390000.00',
        subUsd: '175000.00',
        supCount: 5,
        subCount: 2,
      },
      {
        ref: 'DEMO-MP-2026-NKV-004',
        title: 'Interconnexion réseau administratif provincial – Lot illustratif',
        type: 'MARCHE_PUBLIC',
        instId: instIds[0],
        compId: compIds[3],
        holderName: compDefs[3].legalName,
        provCode: 'NKV',
        secCode: 'TIC',
        value: '690000.00',
        tracking: 'CL-RDC-2026-NKV-0004',
        qrToken: 'qr-demo-nkv-0004',
        status: 'COMPLEMENT_REQUIS',
        maturity: 'CONTROLEE',
        emp: 32,
        mgmt: 7,
        trainBen: 18,
        trainHours: 240,
        procUsd: '215000.00',
        subUsd: '95000.00',
        supCount: 4,
        subCount: 2,
      },
    ];

    const createdCaseIds: number[] = [];
    for (const d of caseDefs) {
      const [ctr] = await db
        .insert(contracts)
        .values({
          reference: d.ref,
          title: d.title,
          contractType: d.type,
          institutionId: d.instId,
          holderCompanyId: d.compId,
          holderName: d.holderName,
          provinceId: pByCode.get(d.provCode)!,
          sectorId: sByCode.get(d.secCode)!,
          estimatedValueUsd: d.value,
          awardDate: '2026-08-14',
          startDate: '2026-09-01',
          endDate: '2027-08-31',
          isIllustrative: true,
        })
        .returning();

      const [lc] = await db
        .insert(localContentCases)
        .values({
          trackingNumber: d.tracking,
          publicQrToken: d.qrToken,
          contractId: ctr.id,
          institutionId: d.instId,
          companyId: d.compId,
          provinceId: pByCode.get(d.provCode)!,
          sectorId: sByCode.get(d.secCode)!,
          status: d.status,
          dataMaturity: d.maturity,
          summaryPublic: `Suivi illustratif de préproduction (${d.provCode}) – hors données officielles.`,
          isPublishedOpportunity: true,
          isIllustrative: true,
        })
        .returning();
      createdCaseIds.push(lc.id);

      await db.insert(localContentDeclarations).values({
        caseId: lc.id,
        version: 1,
        dataMaturity: d.maturity,
        localEmploymentCount: d.emp,
        nationalManagementCount: d.mgmt,
        trainingBeneficiaries: d.trainBen,
        trainingHours: d.trainHours,
        localProcurementAmountUsd: d.procUsd,
        subcontractingAmountUsd: d.subUsd,
        localSuppliersCount: d.supCount,
        localSubcontractorsCount: d.subCount,
        skillsTransferSummary: 'Programme illustratif de compagnonnage technique et formation pratique.',
        status: d.maturity === 'VALIDEE' ? 'VALIDEE' : d.maturity === 'CONTROLEE' ? 'CONTROLEE' : 'SOUMISE',
      });

      await db.insert(localContentCommitments).values([
        {
          caseId: lc.id,
          category: 'EMPLOI_NATIONAL',
          description: 'Mobilisation prioritaire de la main-d’œuvre locale qualifiée.',
          targetValue: String(d.emp),
          unit: 'emplois',
          dueDate: '2027-06-30',
        },
        {
          caseId: lc.id,
          category: 'FORMATION',
          description: 'Modules de transfert de compétences et sécurité opérationnelle.',
          targetValue: String(d.trainHours),
          unit: 'heures',
          dueDate: '2027-03-31',
        },
      ]);

      await db.insert(suppliers).values({
        caseId: lc.id,
        supplierName: `Fournisseur local illustratif (${d.provCode})`,
        provinceId: pByCode.get(d.provCode)!,
        sectorId: sByCode.get(d.secCode)!,
        supplyCategory: 'Matériaux et prestations de proximité',
        amountUsd: d.procUsd,
        isLocalConfirmed: d.maturity === 'VALIDEE',
      });

      await db.insert(subcontractors).values({
        caseId: lc.id,
        subcontractorName: `Sous-traitant national illustratif (${d.provCode})`,
        provinceId: pByCode.get(d.provCode)!,
        scopeOfWork: 'Travaux secondaires et services techniques associés',
        amountUsd: d.subUsd,
        isVerified: d.maturity === 'VALIDEE',
      });

      await db.insert(trainingPrograms).values({
        caseId: lc.id,
        title: 'Atelier technique et transfert de savoir-faire (Illustratif)',
        domain: 'Qualité, sécurité et maintenance',
        beneficiariesCount: d.trainBen,
        durationHours: d.trainHours,
        providerName: 'Centre technique partenaire (Exemple)',
        completionStatus: d.maturity === 'VALIDEE' ? 'REALISEE' : 'EN_COURS',
      });

      await db.insert(trackingEvents).values([
        {
          caseId: lc.id,
          trackingNumber: d.tracking,
          actorLabel: 'Autorité contractante',
          eventType: 'OUVERTURE',
          publicLabel: 'Ouverture du dossier de contenu local',
          isPublicSafe: true,
        },
        {
          caseId: lc.id,
          trackingNumber: d.tracking,
          actorLabel: 'Autorité contractante',
          eventType: 'DECLARATION',
          publicLabel: 'Dépôt de la déclaration initiale et justificatifs',
          isPublicSafe: true,
        },
      ]);
      if (d.status === 'DECIDE_CONFORME') {
        await db.insert(trackingEvents).values({
          caseId: lc.id,
          trackingNumber: d.tracking,
          actorLabel: 'Autorité habilitée ARMP',
          eventType: 'DECISION',
          publicLabel: 'Décision enregistrée (statut : conforme — illustratif)',
          isPublicSafe: true,
        });
      }
      if (d.status === 'COMPLEMENT_REQUIS') {
        await db.insert(trackingEvents).values({
          caseId: lc.id,
          trackingNumber: d.tracking,
          actorLabel: 'Service d’instruction',
          eventType: 'COMPLEMENT_REQUIS',
          publicLabel: 'Demande de complément transmise à l’institution',
          isPublicSafe: true,
        });
      }
    }

    await db.insert(opportunities).values([
      {
        reference: 'OPP-INFO-KIN-2026-01',
        title: 'Orientation fournisseurs locaux : matériaux de voirie et signalisation',
        sectorId: sByCode.get('BTP')!,
        provinceId: pByCode.get('KIN')!,
        issuingAuthority: 'Entité Illustrative – Travaux & Infrastructures',
        contractCaseId: createdCaseIds[0],
        description: 'Besoin indicatif de mise en relation informative autour de matériaux de construction locaux et services topographiques.',
        informationDeadline: '2027-02-28',
        isIllustrative: true,
      },
      {
        reference: 'OPP-INFO-HKA-2026-02',
        title: 'Orientation sous-traitance technique : câblage et génie électrique',
        sectorId: sByCode.get('ENE')!,
        provinceId: pByCode.get('HKA')!,
        issuingAuthority: 'Entité Illustrative – Énergie & Réseaux',
        contractCaseId: createdCaseIds[1],
        description: 'Information publique destinée aux PME nationales spécialisées en installation et maintenance électrique.',
        informationDeadline: '2027-03-15',
        isIllustrative: true,
      },
      {
        reference: 'OPP-INFO-KOC-2026-03',
        title: 'Orientation services logistiques et manutention portuaire',
        sectorId: sByCode.get('LOG')!,
        provinceId: pByCode.get('KOC')!,
        issuingAuthority: 'Entité Illustrative – Développement Provincial',
        contractCaseId: createdCaseIds[2],
        description: 'Cartographie indicative des capacités nationales en transit, transport lourd et stockage sécurisé.',
        informationDeadline: '2027-04-01',
        isIllustrative: true,
      },
    ]);

    void orgArmp;
  }

  seededOnce = true;
}

// Keep unused import check clean
export async function resetSeedCheckForTests() {
  seededOnce = false;
  await db.select().from(provinces).where(eq(provinces.code, 'KIN'));
}
