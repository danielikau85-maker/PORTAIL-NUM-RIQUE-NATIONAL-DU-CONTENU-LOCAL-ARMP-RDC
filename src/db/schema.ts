import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Geographic & Sector Reference
export const provinces = pgTable('provinces', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull().unique(),
  regionGroup: text('region_group').notNull(),
});

export const sectors = pgTable('sectors', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull().unique(),
  description: text('description').default(''),
});

// 2. RBAC & Organizations
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  description: text('description').notNull(),
  isSystem: boolean('is_system').default(true).notNull(),
});

export const permissions = pgTable('permissions', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  label: text('label').notNull(),
  module: text('module').notNull(),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: serial('id').primaryKey(),
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: integer('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
  },
  (table) => [uniqueIndex('role_perm_unique').on(table.roleId, table.permissionId)],
);

export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  orgType: text('org_type').notNull(), // COMPANY | INSTITUTION | ARMP
  provinceId: integer('province_id').references(() => provinces.id),
  email: text('email').default(''),
  phone: text('phone').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  fullName: text('full_name').default('').notNull(),
  phone: text('phone').default(''),
  organizationId: integer('organization_id').references(() => organizations.id),
  provinceId: integer('province_id').references(() => provinces.id),
  preferredLocale: text('preferred_locale').default('fr').notNull(), // fr | ln | sw | lua | kg
  mfaEnrolled: boolean('mfa_enrolled').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userRoles = pgTable(
  'user_roles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: integer('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    scopeProvinceId: integer('scope_province_id').references(() => provinces.id),
    assignedAt: timestamp('assigned_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_role_unique').on(table.userId, table.roleId)],
);

// 3. Companies (Registre national des entreprises) & Institutions
export const companies = pgTable(
  'companies',
  {
    id: serial('id').primaryKey(),
    organizationId: integer('organization_id')
      .notNull()
      .references(() => organizations.id),
    ownerUserId: integer('owner_user_id').references(() => users.id),
    legalName: text('legal_name').notNull(),
    tradeName: text('trade_name').default(''),
    legalForm: text('legal_form').notNull(),
    rccm: text('rccm').notNull(),
    idNat: text('id_nat').notNull(),
    nif: text('nif').notNull(),
    address: text('address').notNull(),
    city: text('city').default('').notNull(),
    provinceId: integer('province_id')
      .notNull()
      .references(() => provinces.id),
    sectorId: integer('sector_id')
      .notNull()
      .references(() => sectors.id),
    specialties: text('specialties').default(''),
    employeeCount: integer('employee_count').default(0).notNull(),
    congoleseSharePct: numeric('congolese_share_pct', { precision: 5, scale: 2 }).default('0'),
    technicalCapacity: text('technical_capacity').default(''),
    equipmentSummary: text('equipment_summary').default(''),
    referencesSummary: text('references_summary').default(''),
    legalRepName: text('legal_rep_name').default(''),
    legalRepTitle: text('legal_rep_title').default(''),
    productionCapacity: text('production_capacity').default(''),
    productsServices: text('products_services').default(''),
    verificationStatus: text('verification_status').default('SOUMISE').notNull(), // BROUILLON | SOUMISE | EN_VERIFICATION | COMPLEMENT_REQUIS | VERIFIEE | REJETEE
    verificationNote: text('verification_note').default(''),
    verifiedByUserId: integer('verified_by_user_id').references(() => users.id),
    verifiedAt: timestamp('verified_at'),
    isIllustrative: boolean('is_illustrative').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('companies_province_idx').on(table.provinceId),
    index('companies_sector_idx').on(table.sectorId),
    index('companies_status_idx').on(table.verificationStatus),
  ],
);

export const institutions = pgTable(
  'institutions',
  {
    id: serial('id').primaryKey(),
    organizationId: integer('organization_id')
      .notNull()
      .references(() => organizations.id),
    ownerUserId: integer('owner_user_id').references(() => users.id),
    name: text('name').notNull(),
    acronym: text('acronym').default(''),
    authorityType: text('authority_type').notNull(), // MINISTERE | ETABLISSEMENT_PUBLIC | ENTREPRISE_PUBLIQUE | PROVINCE | ETD
    sigmapRefCode: text('sigmap_ref_code').default(''),
    provinceId: integer('province_id')
      .notNull()
      .references(() => provinces.id),
    address: text('address').notNull(),
    representativeName: text('representative_name').notNull(),
    representativeTitle: text('representative_title').default(''),
    representativeEmail: text('representative_email').notNull(),
    representativePhone: text('representative_phone').default(''),
    verificationStatus: text('verification_status').default('SOUMISE').notNull(), // SOUMISE | VERIFIEE | COMPLEMENT_REQUIS | REJETEE
    isIllustrative: boolean('is_illustrative').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('institutions_province_idx').on(table.provinceId)],
);

// 4. Contracts & Local Content Cases
export const contracts = pgTable(
  'contracts',
  {
    id: serial('id').primaryKey(),
    reference: text('reference').notNull().unique(),
    title: text('title').notNull(),
    contractType: text('contract_type').notNull(), // MARCHE_PUBLIC | PPP
    institutionId: integer('institution_id')
      .notNull()
      .references(() => institutions.id),
    holderCompanyId: integer('holder_company_id').references(() => companies.id),
    holderName: text('holder_name').notNull(),
    provinceId: integer('province_id')
      .notNull()
      .references(() => provinces.id),
    sectorId: integer('sector_id')
      .notNull()
      .references(() => sectors.id),
    estimatedValueUsd: numeric('estimated_value_usd', { precision: 16, scale: 2 }).default('0'),
    awardDate: text('award_date').default(''),
    startDate: text('start_date').default(''),
    endDate: text('end_date').default(''),
    isIllustrative: boolean('is_illustrative').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('contracts_province_idx').on(table.provinceId),
    index('contracts_sector_idx').on(table.sectorId),
  ],
);

export const localContentCases = pgTable(
  'local_content_cases',
  {
    id: serial('id').primaryKey(),
    trackingNumber: text('tracking_number').notNull().unique(),
    publicQrToken: text('public_qr_token').notNull().unique(),
    contractId: integer('contract_id')
      .notNull()
      .references(() => contracts.id),
    institutionId: integer('institution_id')
      .notNull()
      .references(() => institutions.id),
    companyId: integer('company_id').references(() => companies.id),
    provinceId: integer('province_id')
      .notNull()
      .references(() => provinces.id),
    sectorId: integer('sector_id')
      .notNull()
      .references(() => sectors.id),
    openedByUserId: integer('opened_by_user_id').references(() => users.id),
    assignedAgentId: integer('assigned_agent_id').references(() => users.id),
    status: text('status').default('OUVERT').notNull(),
    // OUVERT | DECLARATION_SOUMISE | EN_INSTRUCTION | EN_VERIFICATION | COMPLEMENT_REQUIS | RAPPORT_TRANSMIS | DECIDE_CONFORME | DECIDE_RESERVE | DECIDE_NON_CONFORME | CLOTURE | ARCHIVE
    dataMaturity: text('data_maturity').default('DECLAREE').notNull(), // DECLAREE | CONTROLEE | VALIDEE
    summaryPublic: text('summary_public').default(''),
    isPublishedOpportunity: boolean('is_published_opportunity').default(false).notNull(),
    isIllustrative: boolean('is_illustrative').default(false).notNull(),
    openedAt: timestamp('opened_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    closedAt: timestamp('closed_at'),
  },
  (table) => [
    index('cases_status_idx').on(table.status),
    index('cases_province_idx').on(table.provinceId),
    index('cases_institution_idx').on(table.institutionId),
    index('cases_agent_idx').on(table.assignedAgentId),
  ],
);

export const localContentDeclarations = pgTable('local_content_declarations', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  version: integer('version').default(1).notNull(),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id),
  dataMaturity: text('data_maturity').default('DECLAREE').notNull(), // DECLAREE | CONTROLEE | VALIDEE
  localEmploymentCount: integer('local_employment_count').default(0).notNull(),
  nationalManagementCount: integer('national_management_count').default(0).notNull(),
  trainingBeneficiaries: integer('training_beneficiaries').default(0).notNull(),
  trainingHours: integer('training_hours').default(0).notNull(),
  localProcurementAmountUsd: numeric('local_procurement_amount_usd', { precision: 16, scale: 2 })
    .default('0')
    .notNull(),
  subcontractingAmountUsd: numeric('subcontracting_amount_usd', { precision: 16, scale: 2 })
    .default('0')
    .notNull(),
  localSuppliersCount: integer('local_suppliers_count').default(0).notNull(),
  localSubcontractorsCount: integer('local_subcontractors_count').default(0).notNull(),
  skillsTransferSummary: text('skills_transfer_summary').default(''),
  observations: text('observations').default(''),
  congoleseParticipationPct: numeric('congolese_participation_pct', { precision: 5, scale: 2 }).default('0'),
  localPurchasesDetail: text('local_purchases_detail').default(''),
  receiptNumber: text('receipt_number').default(''),
  isDraft: boolean('is_draft').default(false).notNull(),
  status: text('status').default('SOUMISE').notNull(), // BROUILLON | SOUMISE | CONTROLEE | VALIDEE
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const localContentCommitments = pgTable('local_content_commitments', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  category: text('category').notNull(), // EMPLOI_NATIONAL | FORMATION | APPROVISIONNEMENT | SOUS_TRAITANCE | TRANSFERT_COMPETENCES
  description: text('description').notNull(),
  targetValue: text('target_value').notNull(),
  unit: text('unit').default('').notNull(),
  dueDate: text('due_date').default(''),
  status: text('status').default('EN_SUIVI').notNull(),
  legalBasisNote: text('legal_basis_note').default('Contractuel – sous réserve de validation juridique'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const suppliers = pgTable('suppliers', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  companyId: integer('company_id').references(() => companies.id),
  supplierName: text('supplier_name').notNull(),
  provinceId: integer('province_id').references(() => provinces.id),
  sectorId: integer('sector_id').references(() => sectors.id),
  supplyCategory: text('supply_category').notNull(),
  amountUsd: numeric('amount_usd', { precision: 16, scale: 2 }).default('0'),
  isLocalConfirmed: boolean('is_local_confirmed').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subcontractors = pgTable('subcontractors', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  companyId: integer('company_id').references(() => companies.id),
  subcontractorName: text('subcontractor_name').notNull(),
  provinceId: integer('province_id').references(() => provinces.id),
  scopeOfWork: text('scope_of_work').notNull(),
  amountUsd: numeric('amount_usd', { precision: 16, scale: 2 }).default('0'),
  isVerified: boolean('is_verified').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  companyId: integer('company_id').references(() => companies.id),
  roleCategory: text('role_category').notNull(),
  isCongolese: boolean('is_congolese').default(true).notNull(),
  isManagement: boolean('is_management').default(false).notNull(),
  headcount: integer('headcount').default(1).notNull(),
  contractType: text('contract_type').default('CDI'),
  provinceId: integer('province_id').references(() => provinces.id),
});

export const trainingPrograms = pgTable('training_programs', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  domain: text('domain').notNull(),
  beneficiariesCount: integer('beneficiaries_count').default(0).notNull(),
  durationHours: integer('duration_hours').default(0).notNull(),
  providerName: text('provider_name').default(''),
  completionStatus: text('completion_status').default('PLANIFIEE').notNull(),
});

// 5. Evidence Documents (durable PostgreSQL storage with metadata & SHA-256)
export const evidenceDocuments = pgTable('evidence_documents', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id').references(() => localContentCases.id, { onDelete: 'cascade' }),
  companyId: integer('company_id').references(() => companies.id, { onDelete: 'cascade' }),
  uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id),
  documentType: text('document_type').notNull(), // RCCM | ID_NAT | NIF | JUSTIFICATIF_EMPLOI | FACTURE_LOCALE | CONTRAT_SOUS_TRAITANCE | ATTESTATION_FORMATION | RAPPORT
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  sha256Hash: text('sha256_hash').notNull(),
  contentBase64: text('content_base64').default(''),
  verificationStatus: text('verification_status').default('EN_ATTENTE').notNull(), // EN_ATTENTE | VERIFIE | REJETE
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 6. Instruction, Inspection, Decisions & Certifications
export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  reviewerUserId: integer('reviewer_user_id')
    .notNull()
    .references(() => users.id),
  reviewType: text('review_type').notNull(), // INSTRUCTION | OBSERVATION | COMPLEMENT_REQUIS | RECOMMANDATION | REPONSE_INSTITUTION
  body: text('body').notNull(),
  isResolved: boolean('is_resolved').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inspections = pgTable('inspections', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  controllerUserId: integer('controller_user_id')
    .notNull()
    .references(() => users.id),
  reportNumber: text('report_number').notNull(),
  inspectionDate: text('inspection_date').notNull(),
  mode: text('mode').notNull(), // DOCUMENTAIRE | SUR_SITE | MIXTE
  findings: text('findings').notNull(),
  conclusion: text('conclusion').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const decisions = pgTable('decisions', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  decidedByUserId: integer('decided_by_user_id')
    .notNull()
    .references(() => users.id),
  decisionType: text('decision_type').notNull(), // CONFORME | CONFORME_AVEC_RESERVES | NON_CONFORME | COMPLEMENT_REQUIS | CLOTURE | ARCHIVAGE
  rationale: text('rationale').notNull(),
  legalNotice: text('legal_notice')
    .default('Décision prise sous réserve de validation juridique des règles d’application.')
    .notNull(),
  decidedAt: timestamp('decided_at').defaultNow().notNull(),
});

export const certifications = pgTable('certifications', {
  id: serial('id').primaryKey(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  certificateNumber: text('certificate_number').notNull().unique(),
  issuedByUserId: integer('issued_by_user_id')
    .notNull()
    .references(() => users.id),
  status: text('status').default('PROVISOIRE').notNull(), // PROVISOIRE | EMISE | SUSPENDUE | REVOQUEE
  legalReserveNote: text('legal_reserve_note')
    .default('Certification ARMP délivrée sous réserve de validation juridique des textes d’application.')
    .notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  expiresAt: text('expires_at').default(''),
});

// 7. TRACK, Notifications & Audit
export const trackingEvents = pgTable(
  'tracking_events',
  {
    id: serial('id').primaryKey(),
    caseId: integer('case_id')
      .notNull()
      .references(() => localContentCases.id, { onDelete: 'cascade' }),
    trackingNumber: text('tracking_number').notNull(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    actorLabel: text('actor_label').notNull(),
    eventType: text('event_type').notNull(),
    publicLabel: text('public_label').notNull(),
    internalDetail: text('internal_detail').default(''),
    isPublicSafe: boolean('is_public_safe').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('tracking_number_idx').on(table.trackingNumber)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    caseId: integer('case_id').references(() => localContentCases.id, { onDelete: 'set null' }),
    channel: text('channel').default('INTERNE').notNull(), // INTERNE | EMAIL
    title: text('title').notNull(),
    message: text('message').notNull(),
    isRead: boolean('is_read').default(false).notNull(),
    deliveryStatus: text('delivery_status').default('DELIVREE').notNull(), // DELIVREE | EN_ATTENTE_SMTP
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_user_idx').on(table.userId)],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    actorEmail: text('actor_email').default(''),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').default(''),
    metadataJson: text('metadata_json').default('{}'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_created_idx').on(table.createdAt)],
);

// 8. Configurable Regulatory Rules & Public Portal Content
export const regulatoryRules = pgTable('regulatory_rules', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  referenceLaw: text('reference_law').notNull(),
  category: text('category').notNull(), // QUOTA | SEUIL | DELAI | COMPETENCE | CERTIFICATION | ARCHIVAGE
  valueText: text('value_text').notNull(),
  isLegalValidated: boolean('is_legal_validated').default(false).notNull(),
  validationNote: text('validation_note').notNull(),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const opportunities = pgTable('opportunities', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  title: text('title').notNull(),
  sectorId: integer('sector_id')
    .notNull()
    .references(() => sectors.id),
  provinceId: integer('province_id')
    .notNull()
    .references(() => provinces.id),
  issuingAuthority: text('issuing_authority').notNull(),
  contractCaseId: integer('contract_case_id').references(() => localContentCases.id),
  description: text('description').notNull(),
  informationDeadline: text('information_deadline').default(''),
  status: text('status').default('PUBLIEE').notNull(),
  officialSourceNote: text('official_source_note')
    .default('Information d’orientation économique – ne constitue pas un avis d’appel d’offres ni une procédure parallèle de passation.')
    .notNull(),
  isIllustrative: boolean('is_illustrative').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const portalPublications = pgTable('portal_publications', {
  id: serial('id').primaryKey(),
  kind: text('kind').notNull(), // ACTUALITE | COMMUNIQUE | TEXTE_REGLEMENTAIRE | GUIDE | FAQ | VIDEO_SPOT
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  content: text('content').notNull(),
  referenceCode: text('reference_code').default(''),
  publishedDate: text('published_date').notNull(),
  mediaLabel: text('media_label').default(''),
  isIllustrative: boolean('is_illustrative').default(true).notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  organization: text('organization').default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').default('NOUVEAU').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Additive Modernization Tables (Photothèque ARMP, Galerie Contenu Local, Carrousel, Catalogue Marchés, Curation Imports, Accusés)
export const mediaAssets = pgTable(
  'media_assets',
  {
    id: serial('id').primaryKey(),
    collection: text('collection').notNull(), // ARMP_OFFICIEL | CONTENU_LOCAL
    sourceType: text('source_type').default('ILLUSTRATIF').notNull(), // OFFICIEL_ARMP | ILLUSTRATIF | PREUVE_DOCUMENTAIRE
    category: text('category').notNull(),
    title: text('title').notNull(),
    caption: text('caption').default('').notNull(),
    imageUrl: text('image_url').notNull(),
    sourceName: text('source_name').default('').notNull(),
    sourceUrl: text('source_url').default(''),
    credit: text('credit').default('').notNull(),
    photoDate: text('photo_date').default(''),
    provinceId: integer('province_id').references(() => provinces.id),
    sectorId: integer('sector_id').references(() => sectors.id),
    isCarousel: boolean('is_carousel').default(false).notNull(),
    displayOrder: integer('display_order').default(10).notNull(),
    isPublished: boolean('is_published').default(true).notNull(),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('media_collection_idx').on(table.collection),
    index('media_carousel_idx').on(table.isCarousel),
  ],
);

export const carouselSettings = pgTable('carousel_settings', {
  id: serial('id').primaryKey(),
  autoPlayEnabled: boolean('auto_play_enabled').default(true).notNull(),
  intervalSeconds: integer('interval_seconds').default(6).notNull(),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const procurementCatalog = pgTable(
  'procurement_catalog',
  {
    id: serial('id').primaryKey(),
    reference: text('reference').notNull().unique(),
    title: text('title').notNull(),
    contractingAuthority: text('contracting_authority').notNull(),
    awardeeName: text('awardee_name').default(''),
    marketType: text('market_type').notNull(), // TRAVAUX | FOURNITURES | SERVICES | PRESTATIONS_INTELLECTUELLES | PPP
    documentedStatus: text('documented_status').notNull(), // APPEL_OFFRES | ATTRIBUTION | CONTRAT_SIGNE | EN_EXECUTION | AVENANT | PV | PPP | RAPPORT | DECISION
    provinceId: integer('province_id').references(() => provinces.id),
    sectorId: integer('sector_id').references(() => sectors.id),
    publishedDate: text('published_date').notNull(),
    publishedAmountUsd: numeric('published_amount_usd', { precision: 16, scale: 2 }), // Null unless officially published
    summary: text('summary').default(''),
    pdfFileName: text('pdf_file_name').default(''),
    pdfBase64: text('pdf_base64').default(''),
    officialSourceUrl: text('official_source_url').default(''),
    isIllustrative: boolean('is_illustrative').default(true).notNull(),
    isPublished: boolean('is_published').default(true).notNull(),
    createdByUserId: integer('created_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('catalog_status_idx').on(table.documentedStatus),
    index('catalog_province_idx').on(table.provinceId),
    index('catalog_sector_idx').on(table.sectorId),
  ],
);

export const contentImports = pgTable(
  'content_imports',
  {
    id: serial('id').primaryKey(),
    sourcePlatform: text('source_platform').default('armp-rdc.cd').notNull(),
    sourceUrl: text('source_url').default('').notNull(),
    dedupHash: text('dedup_hash').notNull().unique(),
    contentType: text('content_type').notNull(), // MARCHE | ACTUALITE | COMMUNIQUE | PHOTO | TEXTE_LEGAL
    title: text('title').notNull(),
    summary: text('summary').default('').notNull(),
    publishedDate: text('published_date').default(''),
    rawPayloadJson: text('raw_payload_json').default('{}').notNull(),
    status: text('status').default('IMPORTE').notNull(), // IMPORTE | EN_VERIFICATION | VALIDE | PUBLIE | ARCHIVE | ERREUR
    reviewNote: text('review_note').default(''),
    errorDetail: text('error_detail').default(''),
    reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id),
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('imports_status_idx').on(table.status)],
);

export const declarationReceipts = pgTable('declaration_receipts', {
  id: serial('id').primaryKey(),
  receiptNumber: text('receipt_number').notNull().unique(),
  caseId: integer('case_id')
    .notNull()
    .references(() => localContentCases.id, { onDelete: 'cascade' }),
  declarationId: integer('declaration_id')
    .notNull()
    .references(() => localContentDeclarations.id, { onDelete: 'cascade' }),
  trackingNumber: text('tracking_number').notNull(),
  issuedToName: text('issued_to_name').notNull(),
  institutionName: text('institution_name').notNull(),
  sha256Signature: text('sha256_signature').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

