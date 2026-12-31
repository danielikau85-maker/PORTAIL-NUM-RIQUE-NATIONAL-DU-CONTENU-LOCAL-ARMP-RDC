export const CASE_STATUS_LABELS: Record<string, string> = {
  OUVERT: 'Dossier ouvert',
  DECLARATION_EN_PREPARATION: 'Déclaration en préparation',
  DECLARATION_SOUMISE: 'Déclaration soumise',
  CONTROLE_COMPLETUDE: 'Contrôle de complétude',
  EN_INSTRUCTION: 'En instruction',
  EN_VERIFICATION: 'En vérification',
  COMPLEMENT_REQUIS: 'Complément requis',
  RAPPORT_TRANSMIS: 'Rapport transmis',
  DECIDE_CONFORME: 'Décision rendue (conforme)',
  DECIDE_RESERVE: 'Décision rendue (avec réserves)',
  DECIDE_NON_CONFORME: 'Décision rendue (non conforme)',
  DECISION_RENDUE: 'Décision rendue',
  CLOTURE: 'Dossier clôturé',
  ARCHIVE: 'Dossier archivé',
};

export const COMPANY_STATUS_LABELS: Record<string, string> = {
  BROUILLON: 'Brouillon',
  SOUMISE: 'En attente de vérification',
  EN_VERIFICATION: 'Vérification en cours',
  COMPLEMENT_REQUIS: 'Complément requis',
  VERIFIEE: 'Vérifiée',
  REJETEE: 'Rejetée',
};

export const MATURITY_LABELS: Record<string, string> = {
  DECLAREE: 'Donnée déclarée',
  CONTROLEE: 'Donnée contrôlée',
  VALIDEE: 'Donnée validée',
  PUBLIABLE: 'Donnée publiable',
};

export const ROLE_LABELS: Record<string, string> = {
  PUBLIC_USER: 'Usager public',
  COMPANY_USER: 'Entreprise',
  INSTITUTION_USER: 'Institution publique',
  PROVINCIAL_ADMIN: 'Administrateur provincial',
  INSTRUCTOR_AGENT: 'Agent instructeur',
  CONTROLLER_AGENT: 'Agent contrôleur',
  VALIDATION_AUTHORITY: 'Autorité de validation',
  DECISION_AUTHORITY: 'Autorité de décision',
  AUDITOR: 'Auditeur (lecture seule)',
  ARMP_ADMIN: 'Administrateur national ARMP',
  SUPER_ADMIN: 'Super Administrateur',
};

export const AUTHORITY_TYPE_LABELS: Record<string, string> = {
  MINISTERE: 'Ministère',
  ETABLISSEMENT_PUBLIC: 'Établissement public',
  ENTREPRISE_PUBLIQUE: 'Entreprise publique',
  PROVINCE: 'Province',
  ETD: 'Entité territoriale décentralisée',
};

export const MARKET_TYPE_LABELS: Record<string, string> = {
  TRAVAUX: 'Travaux',
  FOURNITURES: 'Fournitures',
  SERVICES: 'Services',
  PRESTATIONS_INTELLECTUELLES: 'Prestations intellectuelles',
  PPP: 'Partenariat Public-Privé (PPP)',
};

export const DOCUMENTED_STATUS_LABELS: Record<string, string> = {
  APPEL_OFFRES: 'Avis d’appel d’offres',
  ATTRIBUTION: 'Marché attribué',
  CONTRAT_SIGNE: 'Contrat signé',
  EN_EXECUTION: 'En cours d’exécution',
  AVENANT: 'Avenant publié',
  PV: 'Procès-verbal',
  PPP: 'Projet / contrat PPP',
  RAPPORT: 'Rapport officiel',
  DECISION: 'Décision officielle',
};

export const IMPORT_STATUS_LABELS: Record<string, string> = {
  IMPORTE: 'Importé',
  EN_VERIFICATION: 'En vérification',
  VALIDE: 'Validé',
  PUBLIE: 'Publié',
  ARCHIVE: 'Archivé',
  ERREUR: 'Erreur',
};

export const MEDIA_SOURCE_LABELS: Record<string, string> = {
  OFFICIEL_ARMP: 'Photographie officielle ARMP',
  ILLUSTRATIF: 'Visuel illustratif de préproduction',
  PREUVE_DOCUMENTAIRE: 'Preuve documentaire',
};

export const GALLERY_CATEGORIES = [
  'Entreprises congolaises',
  'Industries locales',
  'Agriculture & Transformation',
  'Mines',
  'Construction & Infrastructures',
  'Énergie',
  'Transport & Logistique',
  'Fournisseurs & Sous-traitants',
  'Formation professionnelle',
  'Emploi des Congolais',
  'Entrepreneuriat féminin',
  'Jeunesse & Innovation',
  'Transfert de compétences',
  'Activités institutionnelles',
];

export function formatUsd(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return 'Non publié';
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Non publié';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateFr(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeFr(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function buildSafeCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const escape = (val: string | number | null | undefined) => {
    const s = String(val ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}
