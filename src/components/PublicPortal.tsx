import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Pause,
  Phone,
  Play,
  PlayCircle,
  QrCode,
  Search,
} from 'lucide-react';
import type { AppView, BootstrapPayload, CarouselSettings, CatalogItem, MediaAsset } from '../types.ts';
import {
  DOCUMENTED_STATUS_LABELS,
  formatDateFr,
  formatUsd,
  MEDIA_SOURCE_LABELS,
} from '../lib/domain.ts';

interface PublicPortalProps {
  data: BootstrapPayload;
  onNavigate: (view: AppView) => void;
  onOpenWorkspace: () => void;
  onQuickTrack: (ref: string) => void;
  onOpenPpp: () => void;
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

export function PublicPortal({ data, onNavigate, onOpenWorkspace, onQuickTrack, onOpenPpp }: PublicPortalProps) {
  const [pubFilter, setPubFilter] = useState('ALL');
  const [expandedPubId, setExpandedPubId] = useState<number | null>(null);
  const [trackInput, setTrackInput] = useState('');

  // Dynamic carousel + official ARMP photothèque + illustrative local gallery + recent catalog + v2 stats
  const [slides, setSlides] = useState<MediaAsset[]>([]);
  const [officialPhotos, setOfficialPhotos] = useState<MediaAsset[]>([]);
  const [galleryPreview, setGalleryPreview] = useState<MediaAsset[]>([]);
  const [carouselCfg, setCarouselCfg] = useState<CarouselSettings>({ autoPlayEnabled: true, intervalSeconds: 5 });
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [recentCatalog, setRecentCatalog] = useState<CatalogItem[]>([]);
  const [liveStats, setLiveStats] = useState(data.stats);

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

  useEffect(() => {
    fetch('/api/public/media')
      .then((r) => r.json())
      .then((json) => {
        if (json.settings) setCarouselCfg(json.settings);
        const allItems: MediaAsset[] = json.items ?? [];
        const carouselList: MediaAsset[] = json.carousel ?? [];
        setSlides(carouselList.length > 0 ? carouselList : allItems.filter((m) => m.collection === 'ARMP_OFFICIEL').slice(0, 6));
        setOfficialPhotos(allItems.filter((m) => m.collection === 'ARMP_OFFICIEL').slice(0, 6));
        setGalleryPreview(allItems.filter((m) => m.collection === 'CONTENU_LOCAL').slice(0, 4));
      })
      .catch(() => {});

    fetch('/api/public/catalog')
      .then((r) => r.json())
      .then((json) => setRecentCatalog((json.items ?? []).slice(0, 4)))
      .catch(() => {});

    fetch('/api/public/dashboard-v2')
      .then((r) => r.json())
      .then((json) => {
        if (json?.kpis) setLiveStats(json);
      })
      .catch(() => {});
  }, []);

  const intervalSec = Math.max(3, Math.min(30, carouselCfg.intervalSeconds || 5));

  // Keep activeSlide in bounds when slide count changes
  useEffect(() => {
    if (slides.length > 0 && activeSlide >= slides.length) {
      setActiveSlide(0);
    }
  }, [slides.length, activeSlide]);

  // Carousel autoplay (always runs automatically unless user explicitly clicks Pause)
  useEffect(() => {
    if (!carouselCfg.autoPlayEnabled || isPaused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, intervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [carouselCfg.autoPlayEnabled, intervalSec, isPaused, slides.length]);

  const currentSlide = slides[activeSlide] ?? null;
  const filteredPubs =
    pubFilter === 'ALL' ? data.publications : data.publications.filter((p) => p.kind === pubFilter);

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

  const { kpis, maturityBreakdown } = liveStats;

  return (
    <div className="pb-20">
      {/* ============================================================
          1. ARSP-INSPIRED MIDNIGHT NAVY HERO WITH REAL ARMP PHOTO CAROUSEL
         ============================================================ */}
      <section className="relative bg-[#040D2F] text-white overflow-hidden">
        {/* Subtle contour texture echoing the institutional footer */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.07]"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          viewBox="0 0 1440 600"
        >
          <g fill="none" stroke="#8BA4E8" strokeWidth="1.2">
            <path d="M-80,520 C240,360 520,560 860,380 C1120,240 1320,310 1520,160" />
            <path d="M-80,460 C260,300 540,500 880,320 C1140,180 1340,250 1520,100" />
            <path d="M-80,400 C280,240 560,440 900,260 C1160,120 1360,190 1520,40" />
            <path d="M-80,340 C300,180 580,380 920,200 C1180,60 1380,130 1520,-20" />
            <path d="M-80,580 C220,420 500,600 840,440 C1100,300 1300,370 1520,220" />
          </g>
        </svg>

        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-14 pb-24 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Copy & Actions */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-7">
              <div className="space-y-4">
                <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F2C94C]">
                  <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full shrink-0" />
                  ARMP RDC · Transparence · Équité · Probité
                </p>
                <h1 className="text-[clamp(2rem,3.4vw,3.15rem)] leading-[1.06] font-sans font-bold tracking-tight text-white">
                  Portail numérique national du contenu local
                </h1>
                <p className="text-[15px] leading-relaxed text-[#CBD5E1] max-w-[50ch]">
                  Dispositif institutionnel de l’ARMP RDC permettant d’enregistrer les entreprises congolaises, de suivre les déclarations par contrat, de consulter les marchés publics et de vérifier chaque dossier sur les 26 provinces.
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={onOpenWorkspace}
                    className="inline-flex items-center gap-2 px-6 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-[#040D2F] bg-[#F2C94C] hover:bg-white rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Déclarer un dossier
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onNavigate('catalog')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-white border border-white/30 hover:border-[#F2C94C] hover:text-[#F2C94C] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Marchés publics
                  </button>
                  <button
                    onClick={onOpenPpp}
                    className="inline-flex items-center gap-2 px-5 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-[#F2C94C] border border-[#F2C94C]/60 hover:bg-[#F2C94C] hover:text-[#040D2F] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Partenariat Public-Privé
                  </button>
                </div>

                {/* Dark-glass TRACK quick search */}
                <form onSubmit={handleTrackSubmit} className="pt-5 border-t border-white/10">
                  <label
                    htmlFor="quick-track"
                    className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[#94A3B8] mb-2"
                  >
                    Suivi rapide de dossier (TRACK)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="quick-track"
                        type="text"
                        value={trackInput}
                        onChange={(e) => setTrackInput(e.target.value)}
                        placeholder="Ex. ARMP-CL-2027-KIN-000001"
                        className="w-full pl-10 pr-3 py-2.5 text-sm font-mono text-white placeholder:text-[#94A3B8]/80 bg-white/[0.06] border border-white/20 rounded-full focus:outline-none focus:border-[#F2C94C]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#040D2F] bg-white hover:bg-[#F2C94C] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Vérifier
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Right Real Official ARMP RDC Auto-Rotating Photo Carousel */}
            <div className="lg:col-span-7 relative aspect-[16/10] sm:aspect-[16/10] lg:min-h-[430px] rounded-2xl overflow-hidden bg-[#0A1745] border border-white/15 shadow-2xl group">
              {/* Preloaded stacked slides with smooth cross-fade + subtle zoom */}
              {slides.length > 0 ? (
                slides.map((slide, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <img
                      key={slide.id}
                      src={slide.imageUrl}
                      alt={slide.title}
                      referrerPolicy="no-referrer"
                      aria-hidden={!isActive}
                      className={`absolute inset-0 w-full h-full object-cover object-top transition-all duration-1000 ease-in-out ${
                        isActive ? 'opacity-100 scale-100 z-0' : 'opacity-0 scale-105 pointer-events-none z-0'
                      }`}
                    />
                  );
                })
              ) : (
                <img
                  src="/assets/armp/armp_pm_suminwa_2026_04_1.png"
                  alt="S.E. Madame Judith Suminwa Tuluka et la Direction Générale de l’ARMP RDC"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-top z-0"
                />
              )}

              {/* Smooth auto-advance gold progress bar */}
              {slides.length > 1 && carouselCfg.autoPlayEnabled && !isPaused && (
                <div className="absolute top-0 left-0 right-0 h-[3px] bg-white/20 z-20">
                  <div
                    key={`${activeSlide}-${slides.length}-${intervalSec}`}
                    className="h-full bg-[#F2C94C] animate-armp-progress"
                    style={{ animationDuration: `${intervalSec}s` }}
                  />
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#040D2F]/95 via-[#040D2F]/35 to-transparent z-10 pointer-events-none" />

              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Diapositive précédente"
                    onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#040D2F]/70 border border-white/20 hover:bg-[#F2C94C] hover:text-[#040D2F] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Diapositive suivante"
                    onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#040D2F]/70 border border-white/20 hover:bg-[#F2C94C] hover:text-[#040D2F] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div className="absolute bottom-0 left-0 right-0 z-20 p-5 sm:p-6 text-white space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em] text-[#F2C94C]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F2C94C]" />
                    {currentSlide ? MEDIA_SOURCE_LABELS[currentSlide.sourceType] ?? currentSlide.sourceType : 'Photo officielle ARMP RDC'}
                  </span>
                  {currentSlide?.photoDate && (
                    <>
                      <span className="text-white/40">·</span>
                      <span className="font-mono tabular-nums text-white/85">
                        {formatDateFr(currentSlide.photoDate)}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-base sm:text-lg font-sans font-bold leading-snug text-white line-clamp-2">
                  {currentSlide?.title || 'Travaux institutionnels de l’ARMP RDC'}
                </p>
                <p className="text-xs leading-relaxed text-[#CBD5E1] max-w-2xl line-clamp-2 hidden sm:block">
                  {currentSlide?.caption ||
                    'Photographie officielle publiée sur le portail institutionnel armp-rdc.cd.'}
                </p>

                <div className="pt-2 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[11px] text-white/70 truncate">
                      {currentSlide?.credit || '© ARMP RDC — armp-rdc.cd'}
                    </span>
                    {currentSlide?.sourceUrl && (
                      <a
                        href={currentSlide.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F2C94C] hover:underline shrink-0"
                      >
                        Source
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {slides.length > 1 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-label={isPaused ? 'Reprendre le défilement automatique' : 'Mettre en pause le défilement'}
                        onClick={() => setIsPaused((p) => !p)}
                        className="w-7 h-7 rounded-full bg-white/15 hover:bg-[#F2C94C] hover:text-[#040D2F] text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      </button>
                      <div className="flex items-center gap-1.5">
                        {slides.map((s, idx) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-label={`Aller à la diapositive ${idx + 1}`}
                            onClick={() => setActiveSlide(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === activeSlide ? 'w-7 bg-[#F2C94C]' : 'w-2 bg-white/40 hover:bg-white/75'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          2. OVERLAPPING 4-CARD QUICK SERVICES STRIP
         ============================================================ */}
      <section className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-14 space-y-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: ClipboardCheck,
              title: 'Espace Déclarations',
              desc: 'Déclarer emplois, achats locaux, sous-traitance et obtenir votre accusé de réception.',
              action: onOpenWorkspace,
            },
            {
              icon: QrCode,
              title: 'Suivi public TRACK',
              desc: 'Vérifier l’avancement d’un dossier via son numéro unique ou son QR code public.',
              action: () => onNavigate('track'),
            },
            {
              icon: FileText,
              title: 'Marchés publics & PPP',
              desc: 'Consulter avis, attributions, contrats signés, rapports et décisions publiées.',
              action: () => onNavigate('catalog'),
            },
            {
              icon: Building2,
              title: 'Registre des entreprises',
              desc: 'Rechercher les opérateurs économiques congolais par province et secteur.',
              action: () => onNavigate('registry'),
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.action}
                className="text-left bg-white border border-[#E2E6EC] border-t-[3px] border-t-[#040D2F] hover:border-t-[#F2C94C] rounded-xl p-5 shadow-md hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-[#040D2F]/[0.06] group-hover:bg-[#F2C94C]/20 flex items-center justify-center mb-3.5 transition-colors">
                    <Icon className="w-5 h-5 text-[#040D2F]" />
                  </div>
                  <p className="text-sm font-bold uppercase tracking-[0.04em] text-[#040D2F]">
                    {card.title}
                  </p>
                  <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">{card.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#040D2F] group-hover:text-[#B48228] transition-colors">
                  Accéder
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Consolidated Indicators Ribbon (4 maturity levels) */}
        <div className="bg-white border border-[#E2E6EC] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-[#E2E6EC]">
            <h2 className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#040D2F]">
              <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
              Indicateurs consolidés · déclarées · contrôlées · validées · publiables
            </h2>
            {liveStats.hasIllustrativeData && (
              <span className="text-[11px] font-medium text-[#9C6B1F]">
                Inclut des données illustratives de préproduction (hors valeur officielle)
              </span>
            )}
          </div>
          <div className="pt-6 grid grid-cols-2 lg:grid-cols-5 gap-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                Entreprises enregistrées
              </p>
              <p className="mt-1.5 text-3xl font-bold text-[#040D2F] tabular-nums font-mono">
                {kpis.companiesRegistered}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">{kpis.companiesVerified} vérifiées</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                Institutions inscrites
              </p>
              <p className="mt-1.5 text-3xl font-bold text-[#040D2F] tabular-nums font-mono">
                {kpis.institutionsRegistered ?? '—'}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {kpis.catalogCount ?? 0} avis & documents
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                Dossiers suivis
              </p>
              <p className="mt-1.5 text-3xl font-bold text-[#040D2F] tabular-nums font-mono">
                {kpis.casesTotal}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {kpis.marchesPublics} marchés · {kpis.contratsPpp} PPP
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                Emplois nationaux
              </p>
              <p className="mt-1.5 text-3xl font-bold text-[#040D2F] tabular-nums font-mono">
                {kpis.nationalJobs}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {maturityBreakdown.VALIDEE.jobs} validés · {maturityBreakdown.PUBLIABLE?.jobs ?? 0} publiables
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                Heures de formation
              </p>
              <p className="mt-1.5 text-3xl font-bold text-[#040D2F] tabular-nums font-mono">
                {kpis.trainingHours.toLocaleString('fr-FR')}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {kpis.localSuppliers} fournisseurs · {kpis.localSubcontractors} ST
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          3. RECENT PROCUREMENT CATALOG PREVIEW
         ============================================================ */}
      {recentCatalog.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B48228]">
                <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
                Commande publique & Partenariats Public-Privé
              </p>
              <h2 className="text-2xl sm:text-3xl font-sans font-bold tracking-tight text-[#040D2F]">
                Derniers marchés publics et contrats PPP publiés
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
              <button
                onClick={onOpenPpp}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#040D2F] border border-[#040D2F] hover:bg-[#F2C94C] hover:border-[#F2C94C] rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                Voir les PPP
              </button>
              <button
                onClick={() => onNavigate('catalog')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-white bg-[#040D2F] hover:bg-[#F2C94C] hover:text-[#040D2F] rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                Tout le catalogue
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-2xl overflow-hidden divide-y divide-[#E2E6EC] shadow-sm">
            {recentCatalog.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F8F9FB] transition-colors"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#64748B]">
                    <span className="font-mono font-semibold text-[#040D2F]">{item.reference}</span>
                    <span>·</span>
                    <span>{DOCUMENTED_STATUS_LABELS[item.documentedStatus] ?? item.documentedStatus}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{formatDateFr(item.publishedDate)}</span>
                    {item.isIllustrative && (
                      <>
                        <span>·</span>
                        <span className="text-[#B48228] font-semibold">Illustratif</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#040D2F]">{item.title}</p>
                  <p className="text-xs text-[#64748B]">
                    {item.contractingAuthority} · {item.provinceName || 'Nationale'}
                  </p>
                </div>
                <div className="md:text-right shrink-0">
                  <p className="text-[11px] uppercase tracking-[0.06em] text-[#64748B]">Montant publié</p>
                  <p className="text-sm font-mono tabular-nums font-bold text-[#040D2F]">
                    {formatUsd(item.publishedAmountUsd)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ============================================================
          4. PHOTOTHÈQUE OFFICIELLE ARMP RDC (DARK NAVY SECTION — REAL PHOTOS)
         ============================================================ */}
      {officialPhotos.length > 0 && (
        <section className="relative mt-16 lg:mt-20 bg-[#040D2F] text-white py-16 lg:py-20 overflow-hidden">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.05]"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="none"
            viewBox="0 0 1440 480"
          >
            <g fill="none" stroke="#8BA4E8" strokeWidth="1.2">
              <path d="M-80,420 C240,260 520,460 860,300 C1120,180 1320,250 1520,120" />
              <path d="M-80,360 C260,200 540,400 880,240 C1140,120 1340,190 1520,60" />
            </g>
          </svg>

          <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#F2C94C]">
                  <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
                  Photothèque officielle · armp-rdc.cd
                </p>
                <h2 className="text-2xl sm:text-3xl font-sans font-bold tracking-tight text-white">
                  Actualités & activités officielles de l’ARMP RDC
                </h2>
              </div>
              <button
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#040D2F] bg-white hover:bg-[#F2C94C] rounded-full transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                Toute la photothèque
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {officialPhotos.map((photo) => (
                <article
                  key={photo.id}
                  className="bg-white/[0.04] border border-white/10 hover:border-[#F2C94C]/60 rounded-xl overflow-hidden flex flex-col transition-colors group"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate('gallery')}
                    className="relative aspect-[16/10] overflow-hidden bg-[#0A1745] cursor-pointer text-left"
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.title}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                      loading="lazy"
                    />
                    <span className="absolute bottom-2.5 left-3 text-[10px] font-bold uppercase tracking-[0.08em] text-[#040D2F] bg-[#F2C94C] px-2 py-0.5 rounded-full">
                      Officiel ARMP
                    </span>
                  </button>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-mono tabular-nums text-[#F2C94C]">
                        {formatDateFr(photo.photoDate)}
                      </p>
                      <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                        {photo.title}
                      </h3>
                    </div>
                    <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-3 text-[11px]">
                      <span className="text-[#94A3B8] truncate">{photo.category}</span>
                      {photo.sourceUrl && (
                        <a
                          href={photo.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#F2C94C] hover:underline font-semibold shrink-0"
                        >
                          Article
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ============================================================
          5. GALERIE DU CONTENU LOCAL (DISTINCTLY LABELED ILLUSTRATIF)
         ============================================================ */}
      {galleryPreview.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B48228]">
                <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
                Valorisation du savoir-faire national · Visuels illustratifs
              </p>
              <h2 className="text-2xl sm:text-3xl font-sans font-bold tracking-tight text-[#040D2F]">
                Galerie du contenu local congolais
              </h2>
            </div>
            <button
              onClick={() => onNavigate('gallery')}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#040D2F] hover:text-[#B48228] cursor-pointer whitespace-nowrap"
            >
              Ouvrir la galerie
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {galleryPreview.map((media) => (
              <button
                key={media.id}
                type="button"
                onClick={() => onNavigate('gallery')}
                className="text-left group bg-white border border-[#E2E6EC] hover:border-[#040D2F]/40 rounded-xl overflow-hidden flex flex-col cursor-pointer transition-all shadow-sm hover:shadow-md"
              >
                <div className="relative aspect-[4/3] bg-[#040D2F] overflow-hidden">
                  <img
                    src={media.imageUrl}
                    alt={media.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    loading="lazy"
                  />
                  <span className="absolute bottom-2 left-2.5 text-[10px] font-semibold uppercase tracking-wide text-white/95 bg-[#040D2F]/80 px-2 py-0.5 rounded-full">
                    Illustratif
                  </span>
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B48228]">
                    {media.category}
                  </p>
                  <p className="text-sm font-bold text-[#040D2F] leading-snug line-clamp-2">
                    {media.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ============================================================
          6. CADRE JURIDIQUE & GOUVERNANCE PARAMÉTRABLE
         ============================================================ */}
      <section className="mt-16 lg:mt-20 bg-white border-y border-[#E2E6EC] py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B48228]">
                <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
                Gouvernance juridique
              </p>
              <h2 className="text-2xl sm:text-3xl font-sans font-bold text-[#040D2F] leading-tight">
                Règles paramétrables sous réserve de validation juridique
              </h2>
              <p className="text-sm leading-relaxed text-[#475569]">
                Aucun quota, seuil, délai ou pouvoir non confirmé par un texte d’application officiel n’est figé dans le code. Les règles ci-contre restent administrables dans le respect des compétences légales de l’ARMP RDC.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#040D2F] border border-[#040D2F] hover:bg-[#040D2F] hover:text-white rounded-full transition-colors cursor-pointer"
                >
                  Tableau de bord national
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 divide-y divide-[#E2E6EC] border-t border-b border-[#E2E6EC]">
              {data.regulatoryRules.map((rule) => (
                <div key={rule.code} className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                  <div className="md:col-span-5">
                    <p className="text-sm font-bold text-[#040D2F]">{rule.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">{rule.referenceLaw}</p>
                  </div>
                  <div className="md:col-span-4">
                    <p className="text-sm text-[#334155]">{rule.valueText}</p>
                  </div>
                  <div className="md:col-span-3 md:text-right">
                    <span
                      className={`text-xs font-semibold ${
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

      {/* ============================================================
          7. DOCUMENTATION, ACTUALITÉS, GUIDES, FAQ & SPOTS
         ============================================================ */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B48228]">
              <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
              Centre de ressources publiques
            </p>
            <h2 className="text-2xl sm:text-3xl font-sans font-bold text-[#040D2F]">
              Actualités, textes, guides et sensibilisation
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-full">
            {PUB_TABS.map((t) => (
              <button
                key={t.code}
                onClick={() => setPubFilter(t.code)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  pubFilter === t.code
                    ? 'bg-[#040D2F] text-white'
                    : 'text-[#475569] hover:text-[#040D2F]'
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
                      <span className="tabular-nums font-mono">{formatDateFr(pub.publishedDate)}</span>
                      {pub.referenceCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#040D2F]">{pub.referenceCode}</span>
                        </>
                      )}
                      {pub.isIllustrative && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#9C6B1F] font-medium">Contenu illustratif</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#040D2F] flex items-center gap-2">
                      {pub.kind === 'VIDEO_SPOT' ? (
                        <PlayCircle className="w-4 h-4 text-[#040D2F] shrink-0" />
                      ) : pub.kind === 'GUIDE' ? (
                        <BookOpen className="w-4 h-4 text-[#040D2F] shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#040D2F] shrink-0" />
                      )}
                      {pub.title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">{pub.summary}</p>
                  </div>
                  <button
                    onClick={() => setExpandedPubId(expanded ? null : pub.id)}
                    className="text-xs font-bold uppercase tracking-[0.06em] text-[#040D2F] hover:text-[#B48228] whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    {expanded ? 'Réduire' : 'Lire la notice'}
                  </button>
                </div>
                {expanded && (
                  <div className="mt-4 pt-4 border-t border-[#E2E6EC]/70 text-sm leading-relaxed text-[#334155] max-w-3xl whitespace-pre-line">
                    {pub.content}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* ============================================================
          8. CONTACT & ASSISTANCE INSTITUTIONNELLE
         ============================================================ */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 lg:pt-20">
        <div className="bg-white border border-[#E2E6EC] rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 shadow-sm">
          <div className="lg:col-span-5 space-y-5">
            <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B48228]">
              <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
              Assistance institutionnelle
            </p>
            <h2 className="text-2xl font-sans font-bold text-[#040D2F]">
              Contacter le point focal Contenu Local
            </h2>
            <p className="text-sm leading-relaxed text-[#475569]">
              Pour toute question relative à l’inscription d’une entreprise, à l’habilitation d’une autorité contractante ou à la déclaration par contrat, adressez votre demande à l’équipe dédiée de l’ARMP RDC.
            </p>
            <ul className="pt-2 space-y-3 text-sm text-[#334155]">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#B48228] shrink-0 mt-0.5" />
                <span>
                  Immeuble Crown Tower, 4e niveau, Croisement av. Batetela & Bd du 30 Juin, Gombe / Kinshasa
                </span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#B48228] shrink-0" />
                <a href="tel:+243891350000" className="font-mono tabular-nums hover:text-[#040D2F]">
                  +243 891 350 000
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#B48228] shrink-0" />
                <a href="mailto:armpdg@armp-rdc.cd" className="hover:text-[#040D2F]">
                  armpdg@armp-rdc.cd
                </a>
              </li>
            </ul>
          </div>

          <form onSubmit={handleContactSubmit} className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Nom complet</label>
                <input
                  required
                  type="text"
                  value={contactForm.fullName}
                  onChange={(e) => setContactForm({ ...contactForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#040D2F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Adresse e-mail</label>
                <input
                  required
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#040D2F]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Organisation / Entreprise</label>
                <input
                  type="text"
                  value={contactForm.organization}
                  onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#040D2F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Objet</label>
                <input
                  required
                  type="text"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#040D2F]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Message</label>
              <textarea
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#040D2F]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={contactStatus === 'saving'}
                className="px-6 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-white bg-[#040D2F] hover:bg-[#F2C94C] hover:text-[#040D2F] rounded-full transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {contactStatus === 'saving' ? 'Transmission…' : 'Envoyer la demande'}
              </button>
              {contactStatus === 'sent' && (
                <p className="inline-flex items-center gap-1.5 text-sm text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  {contactMsg}
                </p>
              )}
              {contactStatus === 'error' && <p className="text-sm text-red-700">{contactMsg}</p>}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
