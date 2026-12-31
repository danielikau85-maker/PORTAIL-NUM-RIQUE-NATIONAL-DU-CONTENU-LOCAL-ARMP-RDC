import { useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileText, PlayCircle, Search } from 'lucide-react';
import type { AppView, BootstrapPayload } from '../types.ts';
import { formatDateFr } from '../lib/domain.ts';

interface PublicPortalProps {
  data: BootstrapPayload;
  onNavigate: (view: AppView) => void;
  onOpenWorkspace: () => void;
  onQuickTrack: (ref: string) => void;
}

const PUB_TABS = [
  { code: 'ALL', label: 'Tout' },
  { code: 'TEXTE_REGLEMENTAIRE', label: 'Textes' },
  { code: 'GUIDE', label: 'Guides' },
  { code: 'ACTUALITE', label: 'Actualités' },
  { code: 'COMMUNIQUE', label: 'Communiqués' },
  { code: 'FAQ', label: 'FAQ' },
  { code: 'VIDEO_SPOT', label: 'Spots média' },
];

export function PublicPortal({ data, onNavigate, onOpenWorkspace, onQuickTrack }: PublicPortalProps) {
  const [pubFilter, setPubFilter] = useState('ALL');
  const [expandedPubId, setExpandedPubId] = useState<number | null>(null);
  const [trackInput, setTrackInput] = useState('');

  // Contact form
  const [contactForm, setContactForm] = useState({
    fullName: '',
    email: '',
    organization: '',
    subject: '',
    message: '',
  });
  const [contactStatus, setContactStatus] = useState<'idle' | 'saving' | 'sent' | 'error'>('idle');
  const [contactMsg, setContactMsg] = useState('');

  const filteredPubs = pubFilter === 'ALL'
    ? data.publications
    : data.publications.filter((p) => p.kind === pubFilter);

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    onQuickTrack(trackInput.trim());
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactStatus('saving');
    setContactMsg('');
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setContactStatus('error');
        setContactMsg(json.error ?? 'Échec de l’envoi.');
        return;
      }
      setContactStatus('sent');
      setContactMsg(json.message ?? 'Message transmis.');
      setContactForm({ fullName: '', email: '', organization: '', subject: '', message: '' });
    } catch {
      setContactStatus('error');
      setContactMsg('Erreur réseau lors de l’envoi.');
    }
  };

  const { kpis, maturityBreakdown } = data.stats;

  return (
    <div className="space-y-16 lg:space-y-24 pb-20">
      {/* Institutional Hero Split (balanced items-stretch) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <p className="text-xs font-medium text-[#475569] tracking-wide">
                République démocratique du Congo · Autorité de Régulation des Marchés Publics
              </p>
              <h1 className="text-[clamp(2.25rem,3.6vw,3.35rem)] leading-[1.08] font-semibold tracking-tight text-[#0F1C2E]">
                Portail numérique national du contenu local
              </h1>
              <p className="text-base leading-relaxed text-[#334155] max-w-[58ch]">
                Service spécialisé rattaché à l’écosystème institutionnel de l’ARMP pour référencer les entreprises congolaises, suivre les déclarations de contenu local par contrat et assurer la traçabilité sur les 26 provinces.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#143A68] hover:bg-[#0E2A4D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Accéder à mon espace
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onNavigate('registry')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F1C2E] bg-white border border-[#CBD5E1] hover:border-[#0F1C2E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Registre des entreprises
                </button>
              </div>

              {/* Inline quick TRACK bar */}
              <form onSubmit={handleTrackSubmit} className="pt-5 border-t border-[#E2E6EC]">
                <label htmlFor="quick-track" className="block text-xs font-medium text-[#475569] mb-2">
                  Vérifier un dossier via son numéro TRACK
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="quick-track"
                      type="text"
                      value={trackInput}
                      onChange={(e) => setTrackInput(e.target.value)}
                      placeholder="Ex. CL-RDC-2026-KIN-0001"
                      className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-[#143A68] bg-white border border-[#143A68] hover:bg-[#143A68] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Consulter
                  </button>
                </div>
              </form>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[420px] rounded-xl overflow-hidden bg-[#0F1C2E]">
            <img
              src="/src/assets/images/hero_kinshasa_infrastructure_1798714625830.jpg"
              alt="Infrastructures institutionnelles modernes à Kinshasa, République démocratique du Congo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F1C2E]/85 via-[#0F1C2E]/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-white space-y-1">
              <p className="text-xs font-medium text-white/80">
                Loi n° 26/018 du 30 juin 2026 · Couverture nationale : 26 provinces
              </p>
              <p className="text-sm leading-snug text-white/95 max-w-md">
                Transparence des engagements d’emploi national, de sous-traitance, d’approvisionnement local et de transfert de compétences dans la commande publique.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column national indicator ribbon below hero */}
        <div className="mt-10 pt-8 border-t border-[#E2E6EC]">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
            <p className="text-xs font-medium text-[#475569]">
              Indicateurs consolidés · Distinction entre données déclarées, contrôlées et validées
            </p>
            {data.stats.hasIllustrativeData && (
              <p className="text-xs text-[#9C6B1F]">
                Inclut des données illustratives de préproduction (hors valeur officielle)
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <p className="text-xs text-[#64748B]">Entreprises enregistrées</p>
              <p className="mt-1 text-3xl font-semibold text-[#0F1C2E] tabular-nums font-mono">
                {kpis.companiesRegistered}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {kpis.companiesVerified} vérifiées
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Dossiers de contenu local</p>
              <p className="mt-1 text-3xl font-semibold text-[#0F1C2E] tabular-nums font-mono">
                {kpis.casesTotal}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {kpis.marchesPublics} marchés · {kpis.contratsPpp} PPP
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Emplois nationaux suivis</p>
              <p className="mt-1 text-3xl font-semibold text-[#0F1C2E] tabular-nums font-mono">
                {kpis.nationalJobs}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {maturityBreakdown.VALIDEE.jobs} validés · {maturityBreakdown.CONTROLEE.jobs} contrôlés
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Heures de formation</p>
              <p className="mt-1 text-3xl font-semibold text-[#0F1C2E] tabular-nums font-mono">
                {kpis.trainingHours.toLocaleString('fr-FR')}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {kpis.localSuppliers} fournisseurs · {kpis.localSubcontractors} sous-traitants
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Three Strategic Pillars */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="text-3xl font-semibold text-[#0F1C2E] leading-tight">
            Un dispositif dédié aux entreprises et aux autorités contractantes
          </h2>
          <p className="mt-3 text-[15px] text-[#475569] leading-relaxed">
            Ce portail n’est ni un système parallèle de passation des marchés publics, ni une plateforme de gestion administrative générale de l’ARMP. Il organise le suivi spécialisé du contenu local par contrat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <article className="space-y-4">
            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#E2E6EC]">
              <img
                src="/src/assets/images/feature_congolese_engineering_1798714626826.jpg"
                alt="Ingénieurs civils congolais examinant des plans d’infrastructure"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">01 · Espace Entreprises</p>
              <h3 className="text-lg font-semibold text-[#0F1C2E]">
                Registre national des opérateurs
              </h3>
              <p className="text-sm leading-relaxed text-[#475569]">
                Enregistrement structuré des capacités techniques, équipements, effectifs et justificatifs légaux. L’inscription fait l’objet d’une vérification habilitée et ne vaut pas agrément automatique.
              </p>
              <button
                onClick={() => onNavigate('registry')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143A68] hover:underline pt-1 cursor-pointer"
              >
                Parcourir le registre
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>

          <article className="space-y-4">
            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#E2E6EC]">
              <img
                src="/src/assets/images/feature_industrial_training_1798714626710.jpg"
                alt="Formation technique et transfert de compétences industrielles en RDC"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">02 · Espace Institutions</p>
              <h3 className="text-lg font-semibold text-[#0F1C2E]">
                Déclaration par contrat et compétences
              </h3>
              <p className="text-sm leading-relaxed text-[#475569]">
                Les institutions publiques déclarent pour chaque marché ou contrat PPP les emplois nationaux, les programmes de formation, la sous-traitance et le transfert de savoir-faire.
              </p>
              <button
                onClick={onOpenWorkspace}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143A68] hover:underline pt-1 cursor-pointer"
              >
                Ouvrir un dossier
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>

          <article className="space-y-4">
            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#E2E6EC]">
              <img
                src="/src/assets/images/feature_local_supply_logistics_1798714627127.jpg"
                alt="Plateforme logistique de matériaux de construction locaux"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">03 · Contrôle & Suivi</p>
              <h3 className="text-lg font-semibold text-[#0F1C2E]">
                Vérification, certification et TRACK
              </h3>
              <p className="text-sm leading-relaxed text-[#475569]">
                Instruction documentaire, demandes de complément, rapports de contrôle et décisions habilitées. Le QR code public affiche les jalons validés sans exposer aucune donnée confidentielle.
              </p>
              <button
                onClick={() => onNavigate('track')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143A68] hover:underline pt-1 cursor-pointer"
              >
                Accéder au suivi TRACK
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Cadre juridique & gouvernance paramétrable */}
      <section className="bg-white border-y border-[#E2E6EC] py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <p className="text-xs text-[#64748B]">Gouvernance juridique</p>
              <h2 className="text-3xl font-semibold text-[#0F1C2E] leading-tight">
                Règles paramétrables sous réserve de validation juridique
              </h2>
              <p className="text-sm leading-relaxed text-[#475569]">
                Aucun quota, seuil, délai ou pouvoir non confirmé par un texte d’application officiel n’est figé dans le code. Les règles ci-contre restent administrables par les services habilités dans le respect des compétences respectives de l’ARMP et de l’ARSP.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143A68] hover:underline cursor-pointer"
                >
                  Voir le tableau de bord national
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#E2E6EC] border-t border-b border-[#E2E6EC]">
              {data.regulatoryRules.map((rule) => (
                <div key={rule.code} className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  <div className="md:col-span-5">
                    <p className="text-sm font-semibold text-[#0F1C2E]">{rule.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">{rule.referenceLaw}</p>
                  </div>
                  <div className="md:col-span-4">
                    <p className="text-sm text-[#334155]">{rule.valueText}</p>
                  </div>
                  <div className="md:col-span-3 md:text-right">
                    <span
                      className={`text-xs font-medium ${
                        rule.isLegalValidated ? 'text-emerald-800' : 'text-[#9C6B1F]'
                      }`}
                    >
                      {rule.isLegalValidated ? 'Cadrage validé' : 'Validation juridique requise'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Documentation, Actualités, Guides, FAQ & Spots */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs text-[#64748B]">Centre de ressources publiques</p>
            <h2 className="text-3xl font-semibold text-[#0F1C2E]">
              Textes, guides pratiques et sensibilisation
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg">
            {PUB_TABS.map((t) => (
              <button
                key={t.code}
                onClick={() => setPubFilter(t.code)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pubFilter === t.code
                    ? 'bg-white text-[#0F1C2E] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F1C2E]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#E2E6EC] border-t border-b border-[#E2E6EC]">
          {filteredPubs.map((pub) => {
            const expanded = expandedPubId === pub.id;
            return (
              <article key={pub.id} className="py-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span>{pub.mediaLabel || pub.kind}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateFr(pub.publishedDate)}</span>
                      {pub.referenceCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{pub.referenceCode}</span>
                        </>
                      )}
                      {pub.isIllustrative && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#9C6B1F]">Contenu illustratif</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[#0F1C2E] flex items-center gap-2">
                      {pub.kind === 'VIDEO_SPOT' ? (
                        <PlayCircle className="w-4 h-4 text-[#143A68] shrink-0" />
                      ) : pub.kind === 'GUIDE' ? (
                        <BookOpen className="w-4 h-4 text-[#143A68] shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#143A68] shrink-0" />
                      )}
                      {pub.title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">{pub.summary}</p>
                  </div>
                  <button
                    onClick={() => setExpandedPubId(expanded ? null : pub.id)}
                    className="text-xs font-semibold text-[#143A68] hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    {expanded ? 'Réduire' : 'Lire la notice'}
                  </button>
                </div>
                {expanded && (
                  <div className="mt-4 pt-4 border-t border-[#E2E6EC]/70 text-sm leading-relaxed text-[#334155] max-w-3xl">
                    {pub.content}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Contact & Assistance */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs text-[#64748B]">Assistance institutionnelle</p>
            <h2 className="text-2xl font-semibold text-[#0F1C2E]">
              Contacter le point focal Contenu Local
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              Pour toute question relative à l’inscription d’une entreprise, à l’habilitation d’une autorité contractante ou à la déclaration par contrat, adressez votre demande à l’équipe dédiée.
            </p>
            <div className="pt-2 space-y-2 text-sm text-[#334155]">
              <p>Couverture : 26 provinces de la RDC</p>
              <p>Référentiel légal : Loi n° 26/018 du 30 juin 2026</p>
              <p className="text-xs text-[#64748B]">
                Les coordonnées téléphoniques et adresses officielles seront publiées après validation de la Direction Générale de l’ARMP.
              </p>
            </div>
          </div>

          <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Nom complet</label>
                <input
                  required
                  type="text"
                  value={contactForm.fullName}
                  onChange={(e) => setContactForm({ ...contactForm, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Adresse e-mail</label>
                <input
                  required
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Organisation / Entreprise</label>
                <input
                  type="text"
                  value={contactForm.organization}
                  onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Objet</label>
                <input
                  required
                  type="text"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Message</label>
              <textarea
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={contactStatus === 'saving'}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#143A68] hover:bg-[#0E2A4D] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {contactStatus === 'saving' ? 'Transmission…' : 'Envoyer la demande'}
              </button>
              {contactStatus === 'sent' && (
                <p className="inline-flex items-center gap-1.5 text-sm text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  {contactMsg}
                </p>
              )}
              {contactStatus === 'error' && (
                <p className="text-sm text-red-700">{contactMsg}</p>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
