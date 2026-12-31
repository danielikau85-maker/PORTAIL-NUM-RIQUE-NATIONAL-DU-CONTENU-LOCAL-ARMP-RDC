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
  };
  maturityBreakdown: {
    DECLAREE: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd: number };
    CONTROLEE: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd: number };
    VALIDEE: { cases: number; jobs: number; trainingHours: number; procurementUsd: number; subcontractingUsd: number };
  };
  byProvince: Array<{ name: string; cases: number; jobs: number; procurementUsd: number }>;
  bySector: Array<{ name: string; cases: number; jobs: number; procurementUsd: number }>;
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

export type AppView = 'public' | 'registry' | 'opportunities' | 'track' | 'dashboard' | 'workspace';
