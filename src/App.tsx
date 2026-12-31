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

export default function App() {
  const [view, setView] = useState<AppView>('public');
  const [trackRef, setTrackRef] = useState('');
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
    setView(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickTrack = (ref: string) => {
    setTrackRef(ref);
    navigate('track');
  };

  const navLinks: Array<{ id: AppView; label: string }> = [
    { id: 'public', label: 'Portail' },
    { id: 'registry', label: 'Entreprises' },
    { id: 'opportunities', label: 'Opportunités' },
    { id: 'track', label: 'Suivi TRACK' },
    { id: 'dashboard', label: 'Tableau de bord' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#111827]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E6EC]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => navigate('public')}
            className="text-base sm:text-lg font-serif font-semibold tracking-tight text-[#0F1C2E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Contenu Local · ARMP
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => navigate(link.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  view === link.id
                    ? 'text-[#0F1C2E] border-[#143A68]'
                    : 'border-transparent hover:text-[#0F1C2E]'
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
              className="px-4 py-2 text-xs font-semibold text-white bg-[#143A68] hover:bg-[#0E2A4D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {portalUser ? 'Mon espace' : signingIn ? 'Connexion…' : 'Connexion'}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu"
              className="md:hidden p-2 text-[#334155] hover:text-[#0F1C2E] cursor-pointer"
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
                onClick={() => navigate(link.id)}
                className={`block w-full text-left px-3 py-2 text-sm font-medium rounded-lg cursor-pointer ${
                  view === link.id ? 'bg-[#F1F5F9] text-[#0F1C2E]' : 'text-[#475569]'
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
          />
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

      {/* Quiet institutional footer */}
      <footer className="bg-white border-t border-[#E2E6EC] mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs text-[#475569]">
          <div className="space-y-2">
            <p className="text-sm font-serif font-semibold text-[#0F1C2E]">
              Portail Contenu Local · ARMP RDC
            </p>
            <p className="leading-relaxed">
              Service numérique spécialisé de la commande publique en République démocratique du Congo. Aucun logo officiel n’est utilisé sans vérification préalable des droits et sources institutionnelles.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#0F1C2E]">Périmètre & réserves juridiques</p>
            <p className="leading-relaxed">
              Respecte les compétences respectives de l’ARMP et de l’ARSP. Interopérabilité future avec SIGMAP préparée au niveau architectural sans connexion non autorisée.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#0F1C2E]">Accessibilité linguistique</p>
            <p className="leading-relaxed">
              Langue principale : Français. Architecture prête pour les adaptations en lingala, swahili, tshiluba et kikongo.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
