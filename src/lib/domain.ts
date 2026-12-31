export const CASE_STATUS_LABELS: Record<string, string> = {
  OUVERT: 'Ouvert',
  DECLARATION_SOUMISE: 'Déclaration soumise',
  EN_INSTRUCTION: 'En instruction',
  EN_VERIFICATION: 'En vérification',
  COMPLEMENT_REQUIS: 'Complément requis',
  RAPPORT_TRANSMIS: 'Rapport transmis',
  DECIDE_CONFORME: 'Décidé conforme',
  DECIDE_RESERVE: 'Conforme avec réserves',
  DECIDE_NON_CONFORME: 'Non conforme',
  CLOTURE: 'Clôturé',
  ARCHIVE: 'Archivé',
};

export const CASE_STATUS_TONES: Record<string, string> = {
  OUVERT: 'text-slate-700',
  DECLARATION_SOUMISE: 'text-[#143A68]',
  EN_INSTRUCTION: 'text-[#143A68]',
  EN_VERIFICATION: 'text-amber-800',
  COMPLEMENT_REQUIS: 'text-amber-800',
  RAPPORT_TRANSMIS: 'text-[#143A68]',
  DECIDE_CONFORME: 'text-emerald-800',
  DECIDE_RESERVE: 'text-amber-800',
  DECIDE_NON_CONFORME: 'text-red-800',
  CLOTURE: 'text-slate-700',
  ARCHIVE: 'text-slate-500',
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
};

export const ROLE_LABELS: Record<string, string> = {
  PUBLIC_USER: 'Usager public',
  COMPANY_USER: 'Entreprise',
  INSTITUTION_USER: 'Institution publique',
  INSTRUCTOR_AGENT: 'Agent instructeur',
  CONTROLLER_AGENT: 'Agent contrôleur',
  DECISION_AUTHORITY: 'Autorité de décision',
  ARMP_ADMIN: 'Administrateur ARMP',
  SUPER_ADMIN: 'Super Administrateur',
};

export const AUTHORITY_TYPE_LABELS: Record<string, string> = {
  MINISTERE: 'Ministère',
  ETABLISSEMENT_PUBLIC: 'Établissement public',
  ENTREPRISE_PUBLIQUE: 'Entreprise publique',
  PROVINCE: 'Province',
  ETD: 'Entité territoriale décentralisée',
};

export function formatUsd(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '0 $';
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
