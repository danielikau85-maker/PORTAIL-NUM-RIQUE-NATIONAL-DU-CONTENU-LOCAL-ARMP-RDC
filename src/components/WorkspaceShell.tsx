import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  Building2,
  ClipboardCheck,
  FilePlus2,
  FolderOpen,
  Landmark,
  LogOut,
  Shield,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { CaseSummary, DeclarationReceipt, PortalUser, Province, Sector } from '../types.ts';
import {
  AUTHORITY_TYPE_LABELS,
  CASE_STATUS_LABELS,
  COMPANY_STATUS_LABELS,
  formatDateFr,
  formatDateTimeFr,
  formatUsd,
  MATURITY_LABELS,
  ROLE_LABELS,
} from '../lib/domain.ts';
import { LOCALE_OPTIONS } from '../lib/i18n.ts';
import { AdminModernizationPanel } from './AdminModernizationPanel.tsx';

interface WorkspaceShellProps {
  user: PortalUser;
  provinces: Province[];
  sectors: Sector[];
  onSignOut: () => void;
  onUserUpdated: () => void;
}

type WsTab = 'overview' | 'companies' | 'institutions' | 'cases' | 'notifications' | 'admin';

export function WorkspaceShell({ user, provinces, sectors, onSignOut, onUserUpdated }: WorkspaceShellProps) {
  const [tab, setTab] = useState<WsTab>('cases');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [companies, setCompanies] = useState<any[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);
  const [dossier, setDossier] = useState<any | null>(null);
  const [adminData, setAdminData] = useState<any | null>(null);

  const [receipts, setReceipts] = useState<DeclarationReceipt[]>([]);
  const [verifyDraft, setVerifyDraft] = useState<{ id: number; name: string; status: string; note: string } | null>(null);

  const isAdmin = user.roles.some((r) => ['ARMP_ADMIN', 'SUPER_ADMIN'].includes(r));
  const isAuditorOnly =
    user.roles.includes('AUDITOR') &&
    !user.roles.some((r) =>
      [
        'ARMP_ADMIN',
        'SUPER_ADMIN',
        'PROVINCIAL_ADMIN',
        'VALIDATION_AUTHORITY',
        'DECISION_AUTHORITY',
        'INSTRUCTOR_AGENT',
        'CONTROLLER_AGENT',
      ].includes(r),
    );
  const canViewAdmin = user.roles.some((r) =>
    ['ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'AUDITOR'].includes(r),
  );
  const isStaff = user.roles.some((r) =>
    [
      'ARMP_ADMIN',
      'SUPER_ADMIN',
      'PROVINCIAL_ADMIN',
      'VALIDATION_AUTHORITY',
      'DECISION_AUTHORITY',
      'INSTRUCTOR_AGENT',
      'CONTROLLER_AGENT',
      'AUDITOR',
    ].includes(r),
  );
  const canVerify =
    !isAuditorOnly &&
    user.roles.some((r) =>
      [
        'ARMP_ADMIN',
        'SUPER_ADMIN',
        'PROVINCIAL_ADMIN',
        'VALIDATION_AUTHORITY',
        'DECISION_AUTHORITY',
        'INSTRUCTOR_AGENT',
        'CONTROLLER_AGENT',
      ].includes(r),
    );
  const canDecide =
    !isAuditorOnly &&
    user.roles.some((r) =>
      ['ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY'].includes(r),
    );

  const showMsg = (tone: 'ok' | 'err', text: string) => {
    setFeedback({ tone, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [cRes, iRes, caRes, nRes] = await Promise.all([
        authFetch('/api/companies'),
        authFetch('/api/institutions'),
        authFetch('/api/cases'),
        authFetch('/api/notifications'),
      ]);
      if (cRes.ok) setCompanies((await cRes.json()).companies ?? []);
      if (iRes.ok) setInstitutions((await iRes.json()).institutions ?? []);
      if (caRes.ok) setCases((await caRes.json()).cases ?? []);
      if (nRes.ok) setNotifications((await nRes.json()).notifications ?? []);
      if (canViewAdmin) {
        const aRes = await authFetch('/api/admin/overview');
        if (aRes.ok) setAdminData(await aRes.json());
      }
    } catch {
      showMsg('err', 'Impossible de charger les données de votre espace.');
    }
  }, [canViewAdmin]);

  const loadDossier = useCallback(async (id: number) => {
    try {
      const [res, recRes] = await Promise.all([
        authFetch(`/api/cases/${id}`),
        authFetch(`/api/cases/${id}/receipts`),
      ]);
      const json = await res.json();
      if (!res.ok) {
        showMsg('err', json.error ?? 'Impossible de charger ce dossier.');
        return;
      }
      setDossier(json.dossier);
      setSelectedCaseId(id);
      if (recRes.ok) {
        const rj = await recRes.json();
        setReceipts(rj.receipts ?? []);
      }
    } catch {
      showMsg('err', 'Erreur lors du chargement du dossier.');
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Forms state
  const [compForm, setCompForm] = useState({
    legalName: '',
    legalForm: 'SARL',
    rccm: '',
    idNat: '',
    nif: '',
    address: '',
    city: '',
    provinceId: String(provinces[0]?.id ?? 1),
    sectorId: String(sectors[0]?.id ?? 1),
    specialties: '',
    employeeCount: '10',
    congoleseSharePct: '100',
    technicalCapacity: '',
    equipmentSummary: '',
    referencesSummary: '',
    legalRepName: '',
    legalRepTitle: '',
    productionCapacity: '',
    productsServices: '',
  });

  const [instForm, setInstForm] = useState({
    name: '',
    acronym: '',
    authorityType: 'ETABLISSEMENT_PUBLIC',
    sigmapRefCode: '',
    provinceId: String(provinces[0]?.id ?? 1),
    address: '',
    representativeName: user.fullName || '',
    representativeTitle: '',
    representativeEmail: user.email || '',
    representativePhone: '',
  });

  const [caseForm, setCaseForm] = useState({
    institutionId: '',
    contractReference: '',
    contractTitle: '',
    contractType: 'MARCHE_PUBLIC',
    holderName: '',
    provinceId: String(provinces[0]?.id ?? 1),
    sectorId: String(sectors[0]?.id ?? 1),
    estimatedValueUsd: '0',
    startDate: '',
    endDate: '',
  });

  const [declForm, setDeclForm] = useState({
    localEmploymentCount: '0',
    nationalManagementCount: '0',
    trainingBeneficiaries: '0',
    trainingHours: '0',
    localProcurementAmountUsd: '0',
    subcontractingAmountUsd: '0',
    localSuppliersCount: '0',
    localSubcontractorsCount: '0',
    congoleseParticipationPct: '0',
    localPurchasesDetail: '',
    skillsTransferSummary: '',
    observations: '',
  });

  const [reviewForm, setReviewForm] = useState({
    reviewType: isStaff ? 'OBSERVATION' : 'REPONSE_INSTITUTION',
    body: '',
  });

  const [inspForm, setInspForm] = useState({
    inspectionDate: new Date().toISOString().slice(0, 10),
    mode: 'DOCUMENTAIRE',
    findings: '',
    conclusion: '',
  });

  const [decForm, setDecForm] = useState({
    decisionType: 'CONFORME',
    rationale: '',
  });

  const [docType, setDocType] = useState('JUSTIFICATIF_EMPLOI');

  const submitCompany = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/companies', { method: 'POST', body: JSON.stringify(compForm) });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec d’enregistrement.');
    showMsg('ok', 'Entreprise enregistrée et soumise à vérification.');
    setCompForm({ ...compForm, legalName: '', rccm: '', idNat: '', nif: '', address: '', city: '' });
    await loadWorkspaceData();
    onUserUpdated();
  };

  const confirmVerifyCompany = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyDraft || verifyDraft.note.trim().length < 3) {
      return showMsg('err', 'Veuillez renseigner un motif d’au moins 3 caractères.');
    }
    const res = await authFetch(`/api/companies/${verifyDraft.id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({
        verificationStatus: verifyDraft.status,
        verificationNote: verifyDraft.note.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec.');
    showMsg('ok', 'Statut de vérification mis à jour.');
    setVerifyDraft(null);
    loadWorkspaceData();
  };

  const submitInstitution = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/institutions', { method: 'POST', body: JSON.stringify(instForm) });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec d’enregistrement.');
    showMsg('ok', 'Institution publique enregistrée.');
    setInstForm({ ...instForm, name: '', acronym: '', address: '' });
    await loadWorkspaceData();
    onUserUpdated();
  };

  const submitOpenCase = async (e: FormEvent) => {
    e.preventDefault();
    const instId = caseForm.institutionId || String(institutions[0]?.id ?? '');
    if (!instId) return showMsg('err', 'Veuillez d’abord enregistrer ou sélectionner une institution.');
    const res = await authFetch('/api/cases', {
      method: 'POST',
      body: JSON.stringify({ ...caseForm, institutionId: instId }),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec d’ouverture du dossier.');
    showMsg('ok', `Dossier ouvert : ${json.case.trackingNumber}`);
    setCaseForm({ ...caseForm, contractReference: '', contractTitle: '', holderName: '' });
    await loadWorkspaceData();
    loadDossier(json.case.id);
  };

  const submitDeclaration = async (isDraft: boolean) => {
    if (!selectedCaseId) return;
    const res = await authFetch(`/api/cases/${selectedCaseId}/declarations`, {
      method: 'POST',
      body: JSON.stringify({ ...declForm, isDraft }),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec.');
    showMsg(
      'ok',
      isDraft
        ? 'Brouillon de déclaration sauvegardé.'
        : `Déclaration soumise officiellement (accusé ${json.receipt?.receiptNumber ?? 'généré'}).`,
    );
    await loadDossier(selectedCaseId);
    loadWorkspaceData();
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId) return;
    const res = await authFetch(`/api/cases/${selectedCaseId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(reviewForm),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec.');
    showMsg('ok', 'Observation enregistrée dans le circuit.');
    setReviewForm({ ...reviewForm, body: '' });
    await loadDossier(selectedCaseId);
    loadWorkspaceData();
  };

  const submitInspection = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId) return;
    const res = await authFetch(`/api/cases/${selectedCaseId}/inspections`, {
      method: 'POST',
      body: JSON.stringify(inspForm),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec.');
    showMsg('ok', `Rapport de contrôle ${json.inspection.reportNumber} transmis.`);
    setInspForm({ ...inspForm, findings: '', conclusion: '' });
    await loadDossier(selectedCaseId);
    loadWorkspaceData();
  };

  const submitDecision = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId) return;
    const res = await authFetch(`/api/cases/${selectedCaseId}/decisions`, {
      method: 'POST',
      body: JSON.stringify(decForm),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec.');
    showMsg('ok', 'Décision habilitée enregistrée.');
    setDecForm({ ...decForm, rationale: '' });
    await loadDossier(selectedCaseId);
    loadWorkspaceData();
  };

  const issueCertification = async () => {
    if (!selectedCaseId) return;
    const res = await authFetch(`/api/cases/${selectedCaseId}/certifications`, {
      method: 'POST',
      body: JSON.stringify({ expiresAt: '2027-12-31' }),
    });
    const json = await res.json();
    if (!res.ok) return showMsg('err', json.error ?? 'Échec.');
    showMsg('ok', `Certification provisoire enregistrée : ${json.certification.certificateNumber}`);
    loadDossier(selectedCaseId);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!selectedCaseId) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      return showMsg('err', 'Fichier trop volumineux (limite : 1,5 Mo).');
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const resultStr = String(reader.result ?? '');
      const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
      const res = await authFetch(`/api/cases/${selectedCaseId}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          documentType: docType,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          contentBase64: base64,
        }),
      });
      const json = await res.json();
      if (!res.ok) return showMsg('err', json.error ?? 'Échec du dépôt.');
      showMsg('ok', `Pièce « ${file.name} » déposée avec empreinte SHA-256.`);
      loadDossier(selectedCaseId);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const downloadDocument = async (docId: number, fileName: string) => {
    try {
      const res = await authFetch(`/api/documents/${docId}/download`);
      if (!res.ok) return showMsg('err', 'Téléchargement refusé.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showMsg('err', 'Erreur lors du téléchargement.');
    }
  };

  const markAllRead = async () => {
    await authFetch('/api/notifications/read-all', { method: 'POST' });
    loadWorkspaceData();
  };

  const updateLocale = async (preferredLocale: string) => {
    await authFetch('/api/auth/me', { method: 'PATCH', body: JSON.stringify({ preferredLocale }) });
    showMsg('ok', 'Préférence linguistique enregistrée.');
    onUserUpdated();
  };

  const toggleRuleValidation = async (rule: any) => {
    const res = await authFetch(`/api/admin/rules/${rule.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        valueText: rule.valueText,
        isLegalValidated: !rule.isLegalValidated,
        validationNote: rule.validationNote,
      }),
    });
    if (res.ok) {
      showMsg('ok', 'Statut de validation juridique mis à jour.');
      loadWorkspaceData();
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems: Array<{ id: WsTab; label: string; icon: typeof FolderOpen; show: boolean }> = [
    { id: 'cases', label: 'Dossiers & Contrôle', icon: FolderOpen, show: true },
    { id: 'companies', label: 'Entreprises', icon: Building2, show: true },
    { id: 'institutions', label: 'Institutions', icon: Landmark, show: true },
    { id: 'notifications', label: `Notifications${unreadCount ? ` (${unreadCount})` : ''}`, icon: Bell, show: true },
    { id: 'admin', label: 'Administration ARMP', icon: Shield, show: canViewAdmin },
    { id: 'overview', label: 'Mon profil', icon: UserIcon, show: true },
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-6">
          <div className="space-y-1 pb-4 border-b border-[#E2E6EC]">
            <p className="text-xs text-[#64748B]">Espace authentifié</p>
            <p className="text-sm font-semibold text-[#0F1C2E] truncate">{user.fullName || user.email}</p>
            <p className="text-xs text-[#475569] truncate">{user.email}</p>
            <p className="text-[11px] font-medium text-[#143A68] pt-1">
              {user.roles.map((r) => ROLE_LABELS[r] ?? r).join(' · ')}
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.filter((n) => n.show).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    if (item.id !== 'cases') {
                      setSelectedCaseId(null);
                      setDossier(null);
                    }
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors text-left cursor-pointer whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-[#143A68] text-white'
                      : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] hover:text-red-700 border-t border-[#E2E6EC] pt-4 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion sécurisée
          </button>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 space-y-6">
          {feedback && (
            <div
              className={`px-4 py-3 rounded-lg text-sm border ${
                feedback.tone === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* TAB: CASES & WORKFLOW */}
          {tab === 'cases' && !dossier && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-[#0F1C2E]">Dossiers de contenu local</h2>
                  <p className="text-xs text-[#64748B]">
                    Déclarations par contrat (marché public ou PPP), instruction, contrôle et décisions habilitées.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-x-auto">
                {cases.length === 0 ? (
                  <div className="p-8 text-sm text-[#475569]">
                    Aucun dossier rattaché à votre compte pour le moment. Enregistrez votre institution publique pour ouvrir un dossier par contrat.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E6EC] bg-[#F8F9FB] text-xs font-semibold text-[#475569]">
                        <th className="px-4 py-3">TRACK</th>
                        <th className="px-4 py-3">Contrat & Titulaire</th>
                        <th className="px-4 py-3">Province</th>
                        <th className="px-4 py-3">Statut</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E6EC]">
                      {cases.map((c) => (
                        <tr key={c.id} className="hover:bg-[#F8F9FB]">
                          <td className="px-4 py-3 font-mono text-xs text-[#0F1C2E] whitespace-nowrap">
                            {c.trackingNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#0F1C2E]">{c.contractTitle}</p>
                            <p className="text-xs text-[#64748B]">
                              {c.contractReference} · {c.holderName}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-[#334155]">{c.provinceName}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs font-medium text-[#143A68]">
                            {CASE_STATUS_LABELS[c.status] ?? c.status}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => loadDossier(c.id)}
                              className="text-xs font-semibold text-[#143A68] hover:underline whitespace-nowrap cursor-pointer"
                            >
                              Ouvrir le dossier
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Open new case form */}
              {!isAuditorOnly && (institutions.length > 0 || isAdmin) && (
                <form onSubmit={submitOpenCase} className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
                  <h3 className="text-base font-semibold text-[#0F1C2E] flex items-center gap-2 font-sans">
                    <FilePlus2 className="w-4 h-4 text-[#143A68]" />
                    Ouvrir un nouveau dossier de contenu local par contrat
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Institution</label>
                      <select
                        required
                        value={caseForm.institutionId || String(institutions[0]?.id ?? '')}
                        onChange={(e) => setCaseForm({ ...caseForm, institutionId: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                      >
                        {institutions.map((i) => (
                          <option key={i.id} value={i.id}>{i.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Type de contrat</label>
                      <select
                        value={caseForm.contractType}
                        onChange={(e) => setCaseForm({ ...caseForm, contractType: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                      >
                        <option value="MARCHE_PUBLIC">Marché public</option>
                        <option value="PPP">Contrat PPP</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Référence contrat</label>
                      <input
                        required
                        value={caseForm.contractReference}
                        onChange={(e) => setCaseForm({ ...caseForm, contractReference: e.target.value })}
                        placeholder="Ex. MP-2026-KIN-045"
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#334155] mb-1">Intitulé du contrat</label>
                      <input
                        required
                        value={caseForm.contractTitle}
                        onChange={(e) => setCaseForm({ ...caseForm, contractTitle: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Titulaire</label>
                      <input
                        required
                        value={caseForm.holderName}
                        onChange={(e) => setCaseForm({ ...caseForm, holderName: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Province</label>
                      <select
                        value={caseForm.provinceId}
                        onChange={(e) => setCaseForm({ ...caseForm, provinceId: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                      >
                        {provinces.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Secteur</label>
                      <select
                        value={caseForm.sectorId}
                        onChange={(e) => setCaseForm({ ...caseForm, sectorId: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                      >
                        {sectors.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Montant estimé (USD)</label>
                      <input
                        type="number"
                        min="0"
                        value={caseForm.estimatedValueUsd}
                        onChange={(e) => setCaseForm({ ...caseForm, estimatedValueUsd: e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] rounded-lg"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-[#143A68] hover:bg-[#0E2A4D] rounded-lg cursor-pointer"
                  >
                    Ouvrir le dossier et générer le TRACK
                  </button>
                </form>
              )}
            </div>
          )}

          {/* FULL DOSSIER DETAIL */}
          {tab === 'cases' && dossier && (
            <div className="space-y-6">
              <button
                onClick={() => {
                  setDossier(null);
                  setSelectedCaseId(null);
                }}
                className="text-xs font-semibold text-[#143A68] hover:underline cursor-pointer"
              >
                ← Retour à la liste des dossiers
              </button>

              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col md:flex-row justify-between gap-6">
                <div className="space-y-2">
                  <p className="text-xs font-mono text-[#64748B]">{dossier.trackingNumber} · {dossier.contract?.reference}</p>
                  <h2 className="text-2xl font-semibold text-[#0F1C2E]">{dossier.contract?.title}</h2>
                  <p className="text-sm text-[#475569]">
                    {dossier.institution?.name} · Titulaire : {dossier.contract?.holderName}
                  </p>
                  <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#334155]">
                    <span>Province : <strong>{dossier.provinceName}</strong></span>
                    <span>Secteur : <strong>{dossier.sectorName}</strong></span>
                    <span>Statut : <strong className="text-[#143A68]">{CASE_STATUS_LABELS[dossier.status] ?? dossier.status}</strong></span>
                    <span>Maturité : <strong>{MATURITY_LABELS[dossier.dataMaturity] ?? dossier.dataMaturity}</strong></span>
                    <span>Montant : <strong className="font-mono">{formatUsd(dossier.contract?.estimatedValueUsd)}</strong></span>
                  </div>
                </div>
                {dossier.qrDataUrl && (
                  <div className="shrink-0 flex flex-col items-center gap-1">
                    <img src={dossier.qrDataUrl} alt="QR public TRACK" className="w-24 h-24 border border-[#E2E6EC] rounded p-1" />
                    <span className="text-[11px] text-[#64748B]">QR public TRACK</span>
                  </div>
                )}
              </div>

              {/* Submit declaration (draft or official with receipt) */}
              {!isAuditorOnly && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitDeclaration(false);
                  }}
                  className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4"
                >
                  <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">
                    Nouvelle déclaration de contenu local ({dossier.declarations?.length ?? 0} version(s) enregistrée(s))
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[#475569]">Emplois nationaux</span>
                      <input type="number" min="0" value={declForm.localEmploymentCount} onChange={(e) => setDeclForm({ ...declForm, localEmploymentCount: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Cadres nationaux</span>
                      <input type="number" min="0" value={declForm.nationalManagementCount} onChange={(e) => setDeclForm({ ...declForm, nationalManagementCount: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Bénéficiaires formés</span>
                      <input type="number" min="0" value={declForm.trainingBeneficiaries} onChange={(e) => setDeclForm({ ...declForm, trainingBeneficiaries: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Heures formation</span>
                      <input type="number" min="0" value={declForm.trainingHours} onChange={(e) => setDeclForm({ ...declForm, trainingHours: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Appro. local (USD)</span>
                      <input type="number" min="0" value={declForm.localProcurementAmountUsd} onChange={(e) => setDeclForm({ ...declForm, localProcurementAmountUsd: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Sous-traitance (USD)</span>
                      <input type="number" min="0" value={declForm.subcontractingAmountUsd} onChange={(e) => setDeclForm({ ...declForm, subcontractingAmountUsd: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Nb fournisseurs locaux</span>
                      <input type="number" min="0" value={declForm.localSuppliersCount} onChange={(e) => setDeclForm({ ...declForm, localSuppliersCount: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[#475569]">Participation congolaise (%)</span>
                      <input type="number" min="0" max="100" value={declForm.congoleseParticipationPct} onChange={(e) => setDeclForm({ ...declForm, congoleseParticipationPct: e.target.value })} className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded" />
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Détail des achats locaux et sous-traitants…"
                    value={declForm.localPurchasesDetail}
                    onChange={(e) => setDeclForm({ ...declForm, localPurchasesDetail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                  <textarea
                    rows={2}
                    placeholder="Synthèse du transfert de compétences et observations…"
                    value={declForm.skillsTransferSummary}
                    onChange={(e) => setDeclForm({ ...declForm, skillsTransferSummary: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => submitDeclaration(true)}
                      className="px-4 py-2 text-xs font-semibold text-[#0F2B5B] bg-white border border-[#0F2B5B] hover:bg-[#F8F9FB] rounded-lg cursor-pointer"
                    >
                      Sauvegarder en brouillon
                    </button>
                    <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2B5B] hover:bg-[#0B2044] rounded-lg cursor-pointer">
                      Soumission officielle & accusé
                    </button>
                  </div>
                </form>
              )}

              {/* Receipts History */}
              {receipts.length > 0 && (
                <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Accusés de réception officiels</h3>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="text-xs font-semibold text-[#0F2B5B] hover:underline cursor-pointer"
                    >
                      Imprimer
                    </button>
                  </div>
                  <ul className="divide-y divide-[#E2E6EC] text-xs">
                    {receipts.map((rec) => (
                      <li key={rec.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="font-mono font-semibold text-[#0F2B5B]">{rec.receiptNumber}</p>
                          <p className="text-[#475569]">
                            {rec.institutionName} · Émis à {rec.issuedToName}
                          </p>
                          <p className="font-mono text-[11px] text-[#64748B]">
                            Signature SHA-256 : {rec.sha256Signature.slice(0, 20)}…
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                          {formatDateTimeFr(rec.issuedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Evidence Documents */}
              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Pièces justificatives (SHA-256)</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <select value={docType} onChange={(e) => setDocType(e.target.value)} className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-lg">
                      <option value="JUSTIFICATIF_EMPLOI">Justificatif emploi</option>
                      <option value="FACTURE_LOCALE">Facture fournisseur local</option>
                      <option value="CONTRAT_SOUS_TRAITANCE">Contrat de sous-traitance</option>
                      <option value="ATTESTATION_FORMATION">Attestation formation</option>
                      <option value="RCCM">RCCM</option>
                      <option value="RAPPORT">Rapport</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#143A68] border border-[#143A68] rounded-lg cursor-pointer hover:bg-[#143A68] hover:text-white transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      Déposer un fichier
                      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,.csv" onChange={handleFileUpload} className="hidden" />
                    </label>
                  </div>
                </div>
                {dossier.documents?.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Aucune pièce justificative déposée.</p>
                ) : (
                  <ul className="divide-y divide-[#E2E6EC] text-xs">
                    {dossier.documents.map((doc: any) => (
                      <li key={doc.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-[#0F1C2E]">{doc.fileName} · {doc.documentType}</p>
                          <p className="font-mono text-[11px] text-[#64748B]">
                            {(doc.fileSizeBytes / 1024).toFixed(1)} Ko · SHA-256 : {doc.sha256Hash.slice(0, 16)}…
                          </p>
                        </div>
                        <button
                          onClick={() => downloadDocument(doc.id, doc.fileName)}
                          className="text-xs font-semibold text-[#143A68] hover:underline cursor-pointer"
                        >
                          Télécharger
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Reviews, Control & Decision */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={submitReview} className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Instruction, observations & réponses</h3>
                  <select
                    value={reviewForm.reviewType}
                    onChange={(e) => setReviewForm({ ...reviewForm, reviewType: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                  >
                    {isStaff ? (
                      <>
                        <option value="INSTRUCTION">Note d’instruction</option>
                        <option value="OBSERVATION">Observation</option>
                        <option value="COMPLEMENT_REQUIS">Demande de complément</option>
                        <option value="RECOMMANDATION">Transmission rapport / recommandation</option>
                      </>
                    ) : (
                      <option value="REPONSE_INSTITUTION">Réponse à une demande de complément</option>
                    )}
                  </select>
                  <textarea
                    required
                    rows={3}
                    placeholder="Saisissez votre note motivée…"
                    value={reviewForm.body}
                    onChange={(e) => setReviewForm({ ...reviewForm, body: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                  <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#143A68] rounded-lg cursor-pointer">
                    Enregistrer la note
                  </button>
                  <ul className="divide-y divide-[#E2E6EC] pt-3 text-xs">
                    {(dossier.reviews ?? []).map((r: any) => (
                      <li key={r.id} className="py-2 space-y-0.5">
                        <p className="font-semibold text-[#0F1C2E]">{r.reviewType} · {r.reviewerName || r.reviewerEmail}</p>
                        <p className="text-[#334155]">{r.body}</p>
                      </li>
                    ))}
                  </ul>
                </form>

                {isStaff && !isAuditorOnly && (
                  <form onSubmit={submitInspection} className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-3">
                    <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#143A68]" />
                      Rapport de contrôle et vérification
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="date" value={inspForm.inspectionDate} onChange={(e) => setInspForm({ ...inspForm, inspectionDate: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-lg" />
                      <select value={inspForm.mode} onChange={(e) => setInspForm({ ...inspForm, mode: e.target.value })} className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-lg">
                        <option value="DOCUMENTAIRE">Documentaire</option>
                        <option value="SUR_SITE">Sur site</option>
                        <option value="MIXTE">Mixte</option>
                      </select>
                    </div>
                    <textarea required rows={2} placeholder="Constats détaillés…" value={inspForm.findings} onChange={(e) => setInspForm({ ...inspForm, findings: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg" />
                    <input required placeholder="Conclusion du contrôleur" value={inspForm.conclusion} onChange={(e) => setInspForm({ ...inspForm, conclusion: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg" />
                    <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F1C2E] rounded-lg cursor-pointer">
                      Transmettre le rapport
                    </button>
                    <ul className="divide-y divide-[#E2E6EC] pt-3 text-xs">
                      {(dossier.inspections ?? []).map((insp: any) => (
                        <li key={insp.id} className="py-2 space-y-0.5">
                          <p className="font-mono font-semibold text-[#0F1C2E]">{insp.reportNumber} · {insp.mode}</p>
                          <p className="text-[#334155]">{insp.conclusion}</p>
                        </li>
                      ))}
                    </ul>
                  </form>
                )}
              </div>

              {canDecide && (
                <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Décision habilitée & Certification</h3>
                      <p className="text-xs text-[#64748B]">Aucune certification automatique : une décision conforme ou avec réserves doit précéder l’émission.</p>
                    </div>
                    <button
                      type="button"
                      onClick={issueCertification}
                      className="px-3 py-1.5 text-xs font-semibold text-[#9C6B1F] border border-[#9C6B1F] rounded-lg hover:bg-[#9C6B1F] hover:text-white transition-colors cursor-pointer"
                    >
                      Émettre certification provisoire
                    </button>
                  </div>
                  <form onSubmit={submitDecision} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <select value={decForm.decisionType} onChange={(e) => setDecForm({ ...decForm, decisionType: e.target.value })} className="px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg">
                      <option value="CONFORME">Conforme</option>
                      <option value="CONFORME_AVEC_RESERVES">Conforme avec réserves</option>
                      <option value="NON_CONFORME">Non conforme</option>
                      <option value="COMPLEMENT_REQUIS">Complément requis</option>
                      <option value="CLOTURE">Clôture</option>
                      <option value="ARCHIVAGE">Archivage</option>
                    </select>
                    <input
                      required
                      placeholder="Motivation de la décision…"
                      value={decForm.rationale}
                      onChange={(e) => setDecForm({ ...decForm, rationale: e.target.value })}
                      className="sm:col-span-2 px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                    />
                    <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#143A68] rounded-lg cursor-pointer">
                      Enregistrer la décision
                    </button>
                  </form>
                  {dossier.certifications?.length > 0 && (
                    <div className="pt-2 border-t border-[#E2E6EC] text-xs space-y-1">
                      {dossier.certifications.map((cert: any) => (
                        <p key={cert.id} className="text-[#0F1C2E]">
                          <strong className="font-mono">{cert.certificateNumber}</strong> · {cert.status} — {cert.legalReserveNote}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tracking timeline */}
              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Historique complet TRACK</h3>
                <ol className="divide-y divide-[#E2E6EC] text-xs">
                  {(dossier.trackingEvents ?? []).map((ev: any) => (
                    <li key={ev.id} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                      <span><strong>{ev.publicLabel}</strong> — {ev.actorLabel}</span>
                      <span className="font-mono tabular-nums text-[#64748B]">{formatDateTimeFr(ev.createdAt)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {/* TAB: COMPANIES */}
          {tab === 'companies' && (
            <div className="space-y-8">
              <div>
                <h2 className="text-2xl font-semibold text-[#0F1C2E]">Espace Entreprises</h2>
                <p className="text-xs text-[#64748B]">L’inscription crée une fiche déclarative soumise à vérification. Elle ne vaut pas agrément ni certification.</p>
              </div>

              <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] bg-[#F8F9FB] text-xs font-semibold text-[#475569]">
                      <th className="px-4 py-3">Entreprise</th>
                      <th className="px-4 py-3">Identifiants</th>
                      <th className="px-4 py-3">Province</th>
                      <th className="px-4 py-3">Statut</th>
                      {canVerify && <th className="px-4 py-3 text-right">Vérification</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EC]">
                    {companies.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#0F1C2E]">{c.legalName}</p>
                          <p className="text-xs text-[#64748B]">{c.sectorName} · {c.employeeCount} agents</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                          RCCM : {c.rccm}<br />NIF : {c.nif}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#334155]">{c.provinceName}</td>
                        <td className="px-4 py-3 text-xs font-medium text-[#0F2B5B]">
                          {COMPANY_STATUS_LABELS[c.verificationStatus] ?? c.verificationStatus}
                        </td>
                        {canVerify && (
                          <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setVerifyDraft({ id: c.id, name: c.legalName, status: 'VERIFIEE', note: '' })}
                              className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                            >
                              Vérifier
                            </button>
                            <button
                              type="button"
                              onClick={() => setVerifyDraft({ id: c.id, name: c.legalName, status: 'COMPLEMENT_REQUIS', note: '' })}
                              className="text-xs font-semibold text-[#9C6B1F] hover:underline cursor-pointer"
                            >
                              Complément
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {verifyDraft && (
                <form onSubmit={confirmVerifyCompany} className="bg-[#F8F9FB] border border-[#0F2B5B]/30 rounded-xl p-5 space-y-3">
                  <p className="text-sm font-semibold text-[#0F1C2E]">
                    Vérification de « {verifyDraft.name} » → {COMPANY_STATUS_LABELS[verifyDraft.status] ?? verifyDraft.status}
                  </p>
                  <input
                    required
                    minLength={3}
                    placeholder="Motif de vérification ou observation obligatoire…"
                    value={verifyDraft.note}
                    onChange={(e) => setVerifyDraft({ ...verifyDraft, note: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                  />
                  <div className="flex items-center gap-3">
                    <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0F2B5B] rounded-md cursor-pointer">
                      Confirmer
                    </button>
                    <button type="button" onClick={() => setVerifyDraft(null)} className="text-xs text-[#64748B] hover:underline cursor-pointer">
                      Annuler
                    </button>
                  </div>
                </form>
              )}

              {!isAuditorOnly && (
                <form onSubmit={submitCompany} className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
                  <h3 className="text-base font-semibold text-[#0F1C2E] font-sans">Inscrire une entreprise au registre</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                    <input required placeholder="Raison sociale" value={compForm.legalName} onChange={(e) => setCompForm({ ...compForm, legalName: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <select value={compForm.legalForm} onChange={(e) => setCompForm({ ...compForm, legalForm: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg">
                      <option value="SARL">SARL</option>
                      <option value="SARLU">SARLU</option>
                      <option value="SA">SA</option>
                      <option value="SAS">SAS</option>
                      <option value="ETS">Établissement individuel</option>
                    </select>
                    <input required placeholder="N° RCCM" value={compForm.rccm} onChange={(e) => setCompForm({ ...compForm, rccm: e.target.value })} className="px-3 py-2 font-mono border border-[#CBD5E1] rounded-lg" />
                    <input required placeholder="Identification nationale" value={compForm.idNat} onChange={(e) => setCompForm({ ...compForm, idNat: e.target.value })} className="px-3 py-2 font-mono border border-[#CBD5E1] rounded-lg" />
                    <input required placeholder="NIF" value={compForm.nif} onChange={(e) => setCompForm({ ...compForm, nif: e.target.value })} className="px-3 py-2 font-mono border border-[#CBD5E1] rounded-lg" />
                    <input required placeholder="Ville" value={compForm.city} onChange={(e) => setCompForm({ ...compForm, city: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <input required placeholder="Adresse complète" value={compForm.address} onChange={(e) => setCompForm({ ...compForm, address: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <select value={compForm.provinceId} onChange={(e) => setCompForm({ ...compForm, provinceId: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg">
                      {provinces.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
                    </select>
                    <select value={compForm.sectorId} onChange={(e) => setCompForm({ ...compForm, sectorId: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg">
                      {sectors.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                    </select>
                    <input placeholder="Spécialités" value={compForm.specialties} onChange={(e) => setCompForm({ ...compForm, specialties: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <input type="number" min="0" placeholder="Effectifs" value={compForm.employeeCount} onChange={(e) => setCompForm({ ...compForm, employeeCount: e.target.value })} className="px-3 py-2 font-mono border border-[#CBD5E1] rounded-lg" />
                    <input placeholder="Représentant légal" value={compForm.legalRepName} onChange={(e) => setCompForm({ ...compForm, legalRepName: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <input placeholder="Fonction du représentant" value={compForm.legalRepTitle} onChange={(e) => setCompForm({ ...compForm, legalRepTitle: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <input placeholder="Produits / services proposés" value={compForm.productsServices} onChange={(e) => setCompForm({ ...compForm, productsServices: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                    <input placeholder="Capacité de production" value={compForm.productionCapacity} onChange={(e) => setCompForm({ ...compForm, productionCapacity: e.target.value })} className="sm:col-span-2 lg:col-span-3 px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                  </div>
                  <button type="submit" className="px-5 py-2 text-sm font-semibold text-white bg-[#0F2B5B] hover:bg-[#0B2044] rounded-lg cursor-pointer">
                    Soumettre la demande d’enregistrement
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB: INSTITUTIONS */}
          {tab === 'institutions' && (
            <div className="space-y-8">
              <div>
                <h2 className="text-2xl font-semibold text-[#0F1C2E]">Espace Institutions Publiques</h2>
                <p className="text-xs text-[#64748B]">Enregistrement des autorités contractantes habilitées à déclarer le contenu local par contrat.</p>
              </div>
              <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] bg-[#F8F9FB] text-xs font-semibold text-[#475569]">
                      <th className="px-4 py-3">Institution</th>
                      <th className="px-4 py-3">Catégorie</th>
                      <th className="px-4 py-3">Province</th>
                      <th className="px-4 py-3">Représentant</th>
                      <th className="px-4 py-3">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EC]">
                    {institutions.map((i) => (
                      <tr key={i.id}>
                        <td className="px-4 py-3 font-medium text-[#0F1C2E]">{i.name}</td>
                        <td className="px-4 py-3 text-xs text-[#475569]">{AUTHORITY_TYPE_LABELS[i.authorityType] ?? i.authorityType}</td>
                        <td className="px-4 py-3 text-xs text-[#334155]">{i.provinceName}</td>
                        <td className="px-4 py-3 text-xs text-[#475569]">{i.representativeName}</td>
                        <td className="px-4 py-3 text-xs font-medium text-[#143A68]">{COMPANY_STATUS_LABELS[i.verificationStatus] ?? i.verificationStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={submitInstitution} className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#0F1C2E] font-sans">Enregistrer une institution / autorité contractante</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                  <input required placeholder="Dénomination officielle" value={instForm.name} onChange={(e) => setInstForm({ ...instForm, name: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                  <input placeholder="Sigle" value={instForm.acronym} onChange={(e) => setInstForm({ ...instForm, acronym: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                  <select value={instForm.authorityType} onChange={(e) => setInstForm({ ...instForm, authorityType: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg">
                    <option value="MINISTERE">Ministère</option>
                    <option value="ETABLISSEMENT_PUBLIC">Établissement public</option>
                    <option value="ENTREPRISE_PUBLIQUE">Entreprise publique</option>
                    <option value="PROVINCE">Province</option>
                    <option value="ETD">Entité territoriale décentralisée</option>
                  </select>
                  <select value={instForm.provinceId} onChange={(e) => setInstForm({ ...instForm, provinceId: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg">
                    {provinces.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
                  </select>
                  <input placeholder="Code SIGMAP (optionnel)" value={instForm.sigmapRefCode} onChange={(e) => setInstForm({ ...instForm, sigmapRefCode: e.target.value })} className="px-3 py-2 font-mono border border-[#CBD5E1] rounded-lg" />
                  <input required placeholder="Adresse" value={instForm.address} onChange={(e) => setInstForm({ ...instForm, address: e.target.value })} className="sm:col-span-2 px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                  <input required placeholder="Nom du représentant" value={instForm.representativeName} onChange={(e) => setInstForm({ ...instForm, representativeName: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                  <input required type="email" placeholder="E-mail du représentant" value={instForm.representativeEmail} onChange={(e) => setInstForm({ ...instForm, representativeEmail: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                  <input placeholder="Téléphone" value={instForm.representativePhone} onChange={(e) => setInstForm({ ...instForm, representativePhone: e.target.value })} className="px-3 py-2 border border-[#CBD5E1] rounded-lg" />
                </div>
                <button type="submit" className="px-5 py-2 text-sm font-semibold text-white bg-[#143A68] hover:bg-[#0E2A4D] rounded-lg cursor-pointer">
                  Enregistrer l’institution
                </button>
              </form>
            </div>
          )}

          {/* TAB: NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-[#0F1C2E]">Notifications internes</h2>
                {unreadCount > 0 && (
                  <button onClick={markAllRead} className="text-xs font-semibold text-[#143A68] hover:underline cursor-pointer">
                    Tout marquer comme lu
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#64748B]">Aucune notification pour votre compte.</p>
              ) : (
                <ul className="divide-y divide-[#E2E6EC] text-sm">
                  {notifications.map((n) => (
                    <li key={n.id} className="py-3 flex justify-between gap-4">
                      <div>
                        <p className={`font-medium ${n.isRead ? 'text-[#475569]' : 'text-[#0F1C2E]'}`}>{n.title}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">{n.message}</p>
                      </div>
                      <span className="text-xs font-mono text-[#64748B] whitespace-nowrap">{formatDateFr(n.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* TAB: ADMIN ARMP */}
          {tab === 'admin' && canViewAdmin && adminData && (
            <div className="space-y-8">
              <div>
                <h2 className="text-2xl font-serif font-semibold text-[#0F1C2E]">Administration ARMP</h2>
                <p className="text-xs text-[#64748B]">
                  Supervision du carrousel, de la photothèque, du catalogue des marchés, de la curation humaine, des rôles RBAC et du journal d’audit.
                  {!isAdmin && ' (Mode consultation seule)'}
                </p>
              </div>

              <AdminModernizationPanel
                provinces={provinces}
                sectors={sectors}
                users={adminData.users ?? []}
                canWrite={isAdmin}
                onNotify={showMsg}
                onRefreshAdmin={loadWorkspaceData}
              />

              {/* Regulatory Rules */}
              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Règles réglementaires paramétrables</h3>
                <div className="divide-y divide-[#E2E6EC] text-xs">
                  {(adminData.rules ?? []).map((r: any) => (
                    <div key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#0F1C2E]">{r.title}</p>
                        <p className="text-[#475569]">{r.valueText}</p>
                      </div>
                      <button
                        onClick={() => toggleRuleValidation(r)}
                        className={`px-3 py-1 text-xs font-semibold rounded border whitespace-nowrap cursor-pointer ${
                          r.isLegalValidated
                            ? 'border-emerald-300 text-emerald-800 bg-emerald-50'
                            : 'border-[#9C6B1F] text-[#9C6B1F]'
                        }`}
                      >
                        {r.isLegalValidated ? 'Validée juridiquement' : 'Marquer validée'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Users & Access Control */}
              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 overflow-x-auto space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">
                    Utilisateurs & contrôle des accès ({adminData.users?.length ?? 0})
                  </h3>
                  {user.roles.includes('SUPER_ADMIN') && (
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#040D2F] bg-[#F2C94C]/35 px-2.5 py-1 rounded-full">
                      Contrôle total Super Admin actif
                    </span>
                  )}
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] text-[#475569]">
                      <th className="py-2 pr-3">Utilisateur</th>
                      <th className="py-2 pr-3">Rôles actifs</th>
                      <th className="py-2 pr-3">Statut</th>
                      <th className="py-2 pr-3">Dernière connexion</th>
                      {user.roles.includes('SUPER_ADMIN') && <th className="py-2 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EC]">
                    {(adminData.users ?? []).map((u: any) => {
                      const isOwnerRow = String(u.email || '').toLowerCase() === 'danielikau85@gmail.com';
                      const isSuperAdmin = user.roles.includes('SUPER_ADMIN');
                      return (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-3 font-medium text-[#0F1C2E]">
                            {u.fullName || '—'} · {u.email}
                          </td>
                          <td className="py-2.5 pr-3 text-[#143A68]">
                            {(u.roles ?? []).map((rc: string) => ROLE_LABELS[rc] ?? rc).join(', ')}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`font-semibold ${
                                u.isActive ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {u.isActive ? 'Actif' : 'Désactivé'}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[#64748B] whitespace-nowrap">
                            {formatDateTimeFr(u.lastLoginAt)}
                          </td>
                          {isSuperAdmin && (
                            <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                              <select
                                aria-label={`Attribuer un rôle à ${u.email}`}
                                defaultValue=""
                                disabled={isOwnerRow}
                                onChange={async (e) => {
                                  const nextRole = e.target.value;
                                  e.target.value = '';
                                  if (!nextRole) return;
                                  try {
                                    const res = await authFetch(`/api/admin/users/${u.id}/roles`, {
                                      method: 'POST',
                                      body: JSON.stringify({ roleCodes: [nextRole] }),
                                    });
                                    const json = await res.json();
                                    if (!res.ok) throw new Error(json.error || 'Échec');
                                    showMsg('ok', `Rôle mis à jour pour ${u.email}.`);
                                    await loadWorkspaceData();
                                  } catch (err: any) {
                                    showMsg('err', err.message);
                                  }
                                }}
                                className="px-2 py-1 text-[11px] bg-[#F8F9FB] border border-[#CBD5E1] rounded disabled:opacity-50"
                              >
                                <option value="">Changer rôle…</option>
                                {(adminData.roles ?? []).map((r: any) => (
                                  <option key={r.code} value={r.code}>
                                    {ROLE_LABELS[r.code] ?? r.label ?? r.code}
                                  </option>
                                ))}
                              </select>
                              {!isOwnerRow && u.id !== user.id && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await authFetch(`/api/admin/users/${u.id}/status`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({ isActive: !u.isActive }),
                                      });
                                      const json = await res.json();
                                      if (!res.ok) throw new Error(json.error || 'Échec');
                                      showMsg('ok', `Compte ${u.email} ${!u.isActive ? 'réactivé' : 'désactivé'}.`);
                                      await loadWorkspaceData();
                                    } catch (err: any) {
                                      showMsg('err', err.message);
                                    }
                                  }}
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                                    u.isActive
                                      ? 'text-red-700 border border-red-200 hover:bg-red-50'
                                      : 'text-emerald-700 border border-emerald-200 hover:bg-emerald-50'
                                  }`}
                                >
                                  {u.isActive ? 'Désactiver' : 'Activer'}
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Audit Logs */}
              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 overflow-x-auto space-y-3">
                <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Journal d’audit de sécurité</h3>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] text-[#475569]">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Action</th>
                      <th className="py-2 pr-3">Acteur</th>
                      <th className="py-2">Entité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EC]">
                    {(adminData.auditLogs ?? []).map((log: any) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 font-mono text-[#64748B] whitespace-nowrap">{formatDateTimeFr(log.createdAt)}</td>
                        <td className="py-2 pr-3 font-mono text-[#0F1C2E]">{log.action}</td>
                        <td className="py-2 pr-3 text-[#475569]">{log.actorEmail || 'système'}</td>
                        <td className="py-2 font-mono text-[#64748B]">{log.entityType}#{log.entityId}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Contact messages */}
              <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-3">
                <h3 className="text-sm font-semibold text-[#0F1C2E] font-sans">Demandes d’assistance reçues ({adminData.contactMessages?.length ?? 0})</h3>
                <ul className="divide-y divide-[#E2E6EC] text-xs">
                  {(adminData.contactMessages ?? []).map((m: any) => (
                    <li key={m.id} className="py-2.5 space-y-0.5">
                      <p className="font-semibold text-[#0F1C2E]">{m.subject} · {m.fullName} ({m.email})</p>
                      <p className="text-[#475569]">{m.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* TAB: PROFILE & LOCALE */}
          {tab === 'overview' && (
            <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-5">
              <h2 className="text-xl font-semibold text-[#0F1C2E]">Mon profil & préférences linguistiques</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-[#64748B]">Nom affiché</p>
                  <p className="font-medium text-[#0F1C2E]">{user.fullName || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Adresse e-mail authentifiée</p>
                  <p className="font-medium text-[#0F1C2E]">{user.email}</p>
                </div>
              </div>
              <div className="pt-4 border-t border-[#E2E6EC] space-y-2">
                <p className="text-xs font-medium text-[#334155]">Langue du portail (architecture prête pour les langues nationales)</p>
                <div className="flex flex-wrap gap-2">
                  {LOCALE_OPTIONS.map((loc) => (
                    <button
                      key={loc.code}
                      onClick={() => updateLocale(loc.code)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        user.preferredLocale === loc.code
                          ? 'bg-[#143A68] text-white border-[#143A68]'
                          : 'bg-white text-[#334155] border-[#CBD5E1]'
                      }`}
                    >
                      {loc.label}{!loc.ready ? ' (préparation)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
