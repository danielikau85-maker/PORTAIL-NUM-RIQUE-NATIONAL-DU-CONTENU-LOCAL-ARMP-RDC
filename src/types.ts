export interface Province {
  id: number;
  code: string;
  name: string;
  regionGroup: string;
}

export interface Sector {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface Publication {
  id: number;
  kind: string;
  title: string;
  summary: string;
  content: string;
  referenceCode: string | null;
  publishedDate: string;
  mediaLabel: string | null;
  isIllustrative: boolean;
}

export interface RegulatoryRule {
  id?: number;
  code: string;
  title: string;
  referenceLaw: string;
  category: string;
  valueText: string;
  isLegalValidated: boolean;
  validationNote: string;
}

export interface DashboardStats {
  kpis: {
    companiesRegistered: number;
    companiesVerified: number;
    institutionsRegistered?: number;
    catalogCount?: number;
    casesTotal: number;
    marchesPublics: number;
    contratsPpp: number;
    declarationsCount: number;
    nationalJobs: number;
    trainingHours: number;
    localSuppliers: number;
    localSubcontractors: number;
    totalProcurementUsd: number;
    inspectionsCount: number;
    decisionsCount: number;
    pendingCases: number;
    closedCases?: number;
  };
  maturityBreakdown: {
    DECLAREE: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd?: number };
    CONTROLEE: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd?: number };
    VALIDEE: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd?: number };
    PUBLIABLE?: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd?: number };
  };
  byProvince: Array<{ name: string; cases: number; jobs: number; procurementUsd: number }>;
  bySector: Array<{ name: string; cases: number; jobs: number; procurementUsd: number }>;
  availableYears?: number[];
  hasIllustrativeData: boolean;
}

export interface BootstrapPayload {
  provinces: Province[];
  sectors: Sector[];
  publications: Publication[];
  regulatoryRules: RegulatoryRule[];
  stats: DashboardStats;
}

export interface PublicCompany {
  id: number;
  legalName: string;
  legalForm: string;
  city: string;
  provinceId: number;
  provinceName: string;
  sectorId: number;
  sectorName: string;
  specialties: string | null;
  employeeCount: number;
  verificationStatus: string;
  isIllustrative: boolean;
}

export interface Opportunity {
  id: number;
  reference: string;
  title: string;
  sectorId: number;
  sectorName: string;
  provinceId: number;
  provinceName: string;
  issuingAuthority: string;
  description: string;
  informationDeadline: string | null;
  officialSourceNote: string;
  isIllustrative: boolean;
}

export interface PublicTrackingResult {
  trackingNumber: string;
  status: string;
  dataMaturity: string;
  provinceName: string;
  sectorName: string;
  contractType: string;
  summaryPublic: string | null;
  isIllustrative: boolean;
  openedAt: string;
  updatedAt: string;
  qrDataUrl: string;
  events: Array<{
    id: number;
    eventType: string;
    publicLabel: string;
    actorLabel: string;
    createdAt: string;
  }>;
}

export interface PortalUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  provinceId?: number | null;
  preferredLocale: string;
  roles: string[];
  permissions: string[];
  isActive: boolean;
}

export interface CaseSummary {
  id: number;
  trackingNumber: string;
  publicQrToken: string;
  status: string;
  dataMaturity: string;
  contractReference: string;
  contractTitle: string;
  contractType: string;
  holderName: string;
  estimatedValueUsd: string | number;
  provinceName: string;
  sectorName: string;
  institutionName: string;
  assignedAgentId: number | null;
  isIllustrative: boolean;
  openedAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: number;
  collection: 'ARMP_OFFICIEL' | 'CONTENU_LOCAL' | string;
  sourceType: 'OFFICIEL_ARMP' | 'ILLUSTRATIF' | 'PREUVE_DOCUMENTAIRE' | string;
  category: string;
  title: string;
  caption: string;
  imageUrl: string;
  sourceName: string;
  sourceUrl: string | null;
  credit: string;
  photoDate: string | null;
  provinceId: number | null;
  provinceName?: string;
  sectorId: number | null;
  sectorName?: string;
  isCarousel: boolean;
  displayOrder: number;
  isPublished: boolean;
  createdAt?: string;
}

export interface CarouselSettings {
  id?: number;
  autoPlayEnabled: boolean;
  intervalSeconds: number;
}

export interface CatalogItem {
  id: number;
  reference: string;
  title: string;
  contractingAuthority: string;
  awardeeName: string | null;
  marketType: string;
  documentedStatus: string;
  provinceId: number | null;
  provinceName: string | null;
  sectorId: number | null;
  sectorName: string | null;
  publishedDate: string;
  publishedAmountUsd: string | number | null;
  summary: string | null;
  pdfFileName: string | null;
  hasPdf: boolean;
  officialSourceUrl: string | null;
  isIllustrative: boolean;
}

export interface ContentImport {
  id: number;
  sourcePlatform: string;
  sourceUrl: string;
  contentType: string;
  title: string;
  summary: string;
  publishedDate: string | null;
  status: string;
  reviewNote: string | null;
  createdAt: string;
}

export interface DeclarationReceipt {
  id: number;
  receiptNumber: string;
  caseId: number;
  declarationId: number;
  trackingNumber: string;
  issuedToName: string;
  institutionName: string;
  sha256Signature: string;
  issuedAt: string;
}

export type AppView = 'public' | 'catalog' | 'gallery' | 'registry' | 'opportunities' | 'track' | 'dashboard' | 'workspace';
