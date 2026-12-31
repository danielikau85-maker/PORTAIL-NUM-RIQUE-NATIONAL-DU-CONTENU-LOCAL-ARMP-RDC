import { ArrowUp, Mail, MapPin, Phone } from 'lucide-react';
import type { AppView } from '../types.ts';

interface InstitutionalFooterProps {
  onNavigate: (view: AppView) => void;
  onOpenWorkspace: () => void;
  onOpenPpp?: () => void;
}

export function InstitutionalFooter({ onNavigate, onOpenWorkspace, onOpenPpp }: InstitutionalFooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative mt-auto bg-[#040D2F] text-white overflow-hidden">
      {/* Subtle architectural contour lines echoing the reference design */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.06]"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        viewBox="0 0 1440 420"
      >
        <g fill="none" stroke="#8BA4E8" strokeWidth="1.2">
          <path d="M-80,380 C240,260 520,420 860,290 C1120,190 1320,250 1520,140" />
          <path d="M-80,340 C260,220 540,380 880,250 C1140,150 1340,210 1520,100" />
          <path d="M-80,300 C280,180 560,340 900,210 C1160,110 1360,170 1520,60" />
          <path d="M-80,260 C300,140 580,300 920,170 C1180,70 1380,130 1520,20" />
          <path d="M-80,420 C220,300 500,460 840,330 C1100,230 1300,290 1520,180" />
        </g>
      </svg>

      <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Column 1: ARMP RDC Brand, Description, Social Icons & Language Switcher */}
          <div className="lg:col-span-4 space-y-6">
            <button
              type="button"
              onClick={() => onNavigate('public')}
              className="inline-flex items-center rounded-lg bg-white px-3.5 py-2 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <img
                src="/assets/armp/armp_logo_official.png"
                alt="ARMP — Autorité de Régulation des Marchés Publics"
                className="h-10 w-auto object-contain"
              />
            </button>

            <p className="text-[13px] leading-[1.65] text-[#CBD5E1] max-w-[34ch]">
              L’Autorité de Régulation des Marchés Publics (ARMP) assure la régulation du système des marchés publics et des contrats de partenariat public-privé, ainsi que le suivi national du contenu local en RDC.
            </p>

            {/* Social icon squares matching reference */}
            <div className="flex items-center gap-2.5">
              {[
                {
                  label: 'Facebook ARMP RDC',
                  href: 'https://armp-rdc.cd/',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                    </svg>
                  ),
                },
                {
                  label: 'X / Twitter ARMP RDC',
                  href: 'https://armp-rdc.cd/',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
                    </svg>
                  ),
                },
                {
                  label: 'LinkedIn ARMP RDC',
                  href: 'https://armp-rdc.cd/',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                      <rect x="2" y="9" width="4" height="12" />
                      <circle cx="4" cy="4" r="2" />
                    </svg>
                  ),
                },
                {
                  label: 'Site officiel ARMP RDC',
                  href: 'https://armp-rdc.cd/',
                  icon: (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                    </svg>
                  ),
                },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.label}
                  className="w-10 h-10 rounded-md bg-white/[0.04] border border-white/10 hover:border-[#F2C94C]/60 hover:text-[#F2C94C] text-[#CBD5E1] flex items-center justify-center transition-colors"
                >
                  {s.icon}
                </a>
              ))}
            </div>

            {/* Compact Language Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/15 text-[11px] font-semibold tracking-wider text-[#E2E8F0]">
              <span className="text-white">FR</span>
              <span className="w-px h-3 bg-white/20" />
              <span className="text-[#94A3B8]" title="Adaptations linguistiques nationales (LN, SW, LUA, KG) en préparation">
                LN · SW · LUA · KG
              </span>
            </div>
          </div>

          {/* Column 2: NAVIGATION */}
          <div className="lg:col-span-2 space-y-5">
            <h3 className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.14em] text-white">
              <span className="w-[2px] h-4 bg-[#F2C94C] rounded-full" />
              Navigation
            </h3>
            <ul className="space-y-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[#CBD5E1]">
              <li>
                <a
                  href="https://armp-rdc.cd/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-[#F2C94C] transition-colors text-left"
                >
                  <span className="w-1.5 h-1.5 bg-[#445689] shrink-0" />
                  L’institution
                </a>
              </li>
              {[
                { label: 'Marchés publics', action: () => onNavigate('catalog') },
                { label: 'Partenariats Public-Privé', action: () => (onOpenPpp ? onOpenPpp() : onNavigate('catalog')) },
                { label: 'Déclarations', action: onOpenWorkspace },
                { label: 'Registre', action: () => onNavigate('registry') },
                { label: 'Galerie', action: () => onNavigate('gallery') },
                { label: 'Suivi TRACK', action: () => onNavigate('track') },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="inline-flex items-center gap-2.5 hover:text-[#F2C94C] transition-colors cursor-pointer text-left"
                  >
                    <span className="w-1.5 h-1.5 bg-[#445689] shrink-0" />
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: CADRE LÉGAL */}
          <div className="lg:col-span-3 space-y-5">
            <h3 className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.14em] text-white">
              <span className="w-[2px] h-4 bg-[#F2C94C] rounded-full" />
              Cadre légal
            </h3>
            <ul className="space-y-3 text-[12px] font-medium uppercase tracking-[0.06em] text-[#CBD5E1]">
              {[
                { label: 'Loi n° 10/010 (Marchés publics)', action: () => onNavigate('public') },
                { label: 'Loi n° 26/018 (Contenu local)', action: () => onNavigate('public') },
                { label: 'Décrets & textes', action: () => onNavigate('public') },
                { label: 'Statistiques nationales', action: () => onNavigate('dashboard') },
                { label: 'Confidentialité & utilisation', action: () => onNavigate('public') },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="inline-flex items-center gap-2.5 hover:text-[#F2C94C] transition-colors cursor-pointer text-left"
                  >
                    <span className="w-1.5 h-1.5 bg-[#445689] shrink-0" />
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: NOUS CONTACTER */}
          <div className="lg:col-span-3 space-y-5">
            <h3 className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.14em] text-white">
              <span className="w-[2px] h-4 bg-[#F2C94C] rounded-full" />
              Nous contacter
            </h3>

            <ul className="space-y-4 text-[13px] text-[#CBD5E1]">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#F2C94C] shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  Immeuble Crown Tower, 4e niveau<br />
                  Croisement av. Batetela & Bd du 30 Juin<br />
                  Commune de la Gombe / Kinshasa<br />
                  République démocratique du Congo
                </span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#F2C94C] shrink-0" />
                <a href="tel:+243891350000" className="hover:text-white transition-colors font-mono tabular-nums">
                  +243 891 350 000
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#F2C94C] shrink-0" />
                <a href="mailto:armpdg@armp-rdc.cd" className="hover:text-white transition-colors">
                  armpdg@armp-rdc.cd
                </a>
              </li>
            </ul>

            <a
              href="https://armp-rdc.cd/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-white hover:bg-[#F2C94C] text-[#040D2F] text-[12px] font-bold uppercase tracking-[0.1em] py-3.5 px-6 transition-colors"
            >
              Nos bureaux
            </a>
          </div>
        </div>

        {/* Bottom Copyright & Legal Bar */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[11px] uppercase tracking-[0.1em] text-[#94A3B8]">
          <p>© {new Date().getFullYear()} ARMP RDC · Portail du Contenu Local</p>
          <div className="flex items-center gap-6 sm:pr-14">
            <button
              type="button"
              onClick={() => onNavigate('public')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Plan du site
            </button>
            <button
              type="button"
              onClick={() => onNavigate('public')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Mentions légales
            </button>
          </div>
        </div>
      </div>

      {/* Floating Scroll-to-Top Circle Button */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Remonter en haut de page"
        className="absolute bottom-5 right-5 w-11 h-11 rounded-full bg-white hover:bg-[#F2C94C] text-[#040D2F] shadow-lg flex items-center justify-center transition-colors cursor-pointer"
      >
        <ArrowUp className="w-4 h-4" />
      </button>
    </footer>
  );
}
