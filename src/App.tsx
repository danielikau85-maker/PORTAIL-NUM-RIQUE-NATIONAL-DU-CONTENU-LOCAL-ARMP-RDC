import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Menu, X } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type { AppView, BootstrapPayload, PortalUser } from './types.ts';
import { PublicPortal } from './components/PublicPortal.tsx';
import { PublicRegistry } from './components/PublicRegistry.tsx';
import { PublicOpportunities } from './components/PublicOpportunities.tsx';
import { TrackLookup } from './components/TrackLookup.tsx';
import { NationalDashboard } from './components/NationalDashboard.tsx';
import { WorkspaceShell } from './components/WorkspaceShell.tsx';
import { ProcurementCatalog } from './components/ProcurementCatalog.tsx';
import { MediaGallery } from './components/MediaGallery.tsx';
import { InstitutionalFooter } from './components/InstitutionalFooter.tsx';

export default function App() {
  const [view, setView] = useState<AppView>('public');
  const [trackRef, setTrackRef] = useState('');
  const [catalogType, setCatalogType] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [bootError, setBootError] = useState('');

  const [portalUser, setPortalUser] = useState<PortalUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      setBootError('');
      const res = await fetch('/api/public/bootstrap');
      if (!res.ok) throw new Error('Erreur serveur');
      const json: BootstrapPayload = await res.json();
      setBootstrap(json);
    } catch {
      setBootError('Impossible de joindre le service du portail pour le moment.');
    }
  }, []);

  const loadMe = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const json = await res.json();
        setPortalUser(json.user);
      }
    } catch {
      // ignore if signed out
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        await loadMe();
      } else {
        setPortalUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadMe]);

  const handleOpenWorkspace = async () => {
    setMobileMenuOpen(false);
    setAuthError('');
    if (portalUser) {
      setView('workspace');
      return;
    }
    setSigningIn(true);
    try {
      await signInWithGoogle();
      await loadMe();
      setView('workspace');
    } catch {
      setAuthError('La connexion Google a été annulée ou n’a pas abouti.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setPortalUser(null);
    setView('public');
  };

  const navigate = (next: AppView) => {
    if (next === 'catalog') setCatalogType('');
    setView(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCatalogFiltered = (marketType: string) => {
    setCatalogType(marketType);
    setView('catalog');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickTrack = (ref: string) => {
    setTrackRef(ref);
    navigate('track');
  };

  const navLinks: Array<{ id: string; label: string; active: boolean; onClick: () => void }> = [
    { id: 'public', label: 'Portail', active: view === 'public', onClick: () => navigate('public') },
    { id: 'catalog', label: 'Marchés', active: view === 'catalog' && catalogType !== 'PPP', onClick: () => openCatalogFiltered('') },
    { id: 'ppp', label: 'PPP', active: view === 'catalog' && catalogType === 'PPP', onClick: () => openCatalogFiltered('PPP') },
    { id: 'registry', label: 'Entreprises', active: view === 'registry', onClick: () => navigate('registry') },
    { id: 'gallery', label: 'Galerie', active: view === 'gallery', onClick: () => navigate('gallery') },
    { id: 'track', label: 'TRACK', active: view === 'track', onClick: () => navigate('track') },
    { id: 'dashboard', label: 'Statistiques', active: view === 'dashboard', onClick: () => navigate('dashboard') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#111827]">
      {/* Strict 3-zone Top Bar Contract with authentic ARMP RDC logo */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E6EC]">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#040D2F] via-[#040D2F] to-[#F2C94C]" />
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Official ARMP RDC logo + Contenu Local tag */}
          <button
            onClick={() => navigate('public')}
            className="flex items-center gap-3 shrink-0 cursor-pointer text-left"
          >
            <img
              src="/assets/armp/armp_logo_official.png"
              alt="ARMP — Autorité de Régulation des Marchés Publics"
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
            />
            <span className="hidden sm:block w-px h-7 bg-[#CBD5E1] shrink-0" />
            <span className="hidden sm:block leading-tight shrink-0">
              <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#B48228]">
                Portail National
              </span>
              <span className="block text-xs font-bold uppercase tracking-[0.06em] text-[#040D2F] whitespace-nowrap">
                Contenu Local
              </span>
            </span>
          </button>

          {/* Zone 2: concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#475569]">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={link.onClick}
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  link.active
                    ? 'text-[#040D2F] border-[#F2C94C]'
                    : 'border-transparent hover:text-[#040D2F]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleOpenWorkspace}
              disabled={signingIn}
              className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-white bg-[#040D2F] hover:bg-[#F2C94C] hover:text-[#040D2F] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {portalUser ? 'Mon espace' : signingIn ? 'Connexion…' : 'Connexion'}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
              className="md:hidden p-2 text-[#040D2F] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E2E6EC] bg-white px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={link.onClick}
                className={`block w-full text-left px-3 py-2 text-xs font-bold uppercase tracking-[0.06em] rounded-lg cursor-pointer ${
                  link.active ? 'bg-[#040D2F] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {authError && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 w-full">
          <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-2.5 text-sm">
            {authError}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {bootError ? (
          <div className="max-w-[900px] mx-auto px-4 py-16 text-center space-y-4">
            <p className="text-base font-semibold text-[#0F1C2E]">{bootError}</p>
            <button
              onClick={loadBootstrap}
              className="px-4 py-2 text-sm font-medium text-white bg-[#143A68] rounded-lg cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        ) : !bootstrap ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-sm text-[#64748B]">
            Chargement du Portail Numérique National du Contenu Local…
          </div>
        ) : view === 'public' ? (
          <PublicPortal
            data={bootstrap}
            onNavigate={navigate}
            onOpenWorkspace={handleOpenWorkspace}
            onQuickTrack={handleQuickTrack}
            onOpenPpp={() => openCatalogFiltered('PPP')}
          />
        ) : view === 'catalog' ? (
          <ProcurementCatalog
            provinces={bootstrap.provinces}
            sectors={bootstrap.sectors}
            initialMarketType={catalogType}
          />
        ) : view === 'gallery' ? (
          <MediaGallery provinces={bootstrap.provinces} sectors={bootstrap.sectors} />
        ) : view === 'registry' ? (
          <PublicRegistry
            provinces={bootstrap.provinces}
            sectors={bootstrap.sectors}
            onOpenWorkspace={handleOpenWorkspace}
          />
        ) : view === 'opportunities' ? (
          <PublicOpportunities provinces={bootstrap.provinces} sectors={bootstrap.sectors} />
        ) : view === 'track' ? (
          <TrackLookup initialIdentifier={trackRef} />
        ) : view === 'dashboard' ? (
          <NationalDashboard
            initialStats={bootstrap.stats}
            provinces={bootstrap.provinces}
            sectors={bootstrap.sectors}
          />
        ) : view === 'workspace' && authReady && portalUser ? (
          <WorkspaceShell
            user={portalUser}
            provinces={bootstrap.provinces}
            sectors={bootstrap.sectors}
            onSignOut={handleSignOut}
            onUserUpdated={loadMe}
          />
        ) : (
          <div className="max-w-[600px] mx-auto px-4 py-20 text-center space-y-4">
            <h1 className="text-2xl font-semibold text-[#0F1C2E]">Accès sécurisé requis</h1>
            <p className="text-sm text-[#475569]">
              Veuillez vous authentifier pour accéder aux espaces Entreprises, Institutions, Instruction ou Administration ARMP.
            </p>
            <button
              onClick={handleOpenWorkspace}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#143A68] rounded-lg cursor-pointer"
            >
              Se connecter
            </button>
          </div>
        )}
      </main>

      <InstitutionalFooter
        onNavigate={navigate}
        onOpenWorkspace={handleOpenWorkspace}
        onOpenPpp={() => openCatalogFiltered('PPP')}
      />
    </div>
  );
}
