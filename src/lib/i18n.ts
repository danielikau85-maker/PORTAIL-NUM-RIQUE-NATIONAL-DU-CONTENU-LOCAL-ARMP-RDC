export type SupportedLocale = 'fr' | 'ln' | 'sw' | 'lua' | 'kg';

export const LOCALE_OPTIONS: Array<{ code: SupportedLocale; label: string; ready: boolean }> = [
  { code: 'fr', label: 'Français', ready: true },
  { code: 'ln', label: 'Lingala', ready: false },
  { code: 'sw', label: 'Swahili', ready: false },
  { code: 'lua', label: 'Tshiluba', ready: false },
  { code: 'kg', label: 'Kikongo', ready: false },
];

export const UI_STRINGS: Record<SupportedLocale, Record<string, string>> = {
  fr: {
    brand: 'Contenu Local · ARMP',
    navPublic: 'Portail',
    navRegistry: 'Entreprises',
    navOpportunities: 'Opportunités',
    navTrack: 'Suivi TRACK',
    navDashboard: 'Tableau de bord',
    signIn: 'Connexion',
    workspace: 'Mon espace',
  },
  ln: {
    brand: 'Contenu Local · ARMP',
    navPublic: 'Eteni',
    navRegistry: 'Bakompani',
    navOpportunities: 'Mabaku',
    navTrack: 'Kolanda TRACK',
    navDashboard: 'Tableau de bord',
    signIn: 'Kokota',
    workspace: 'Esika na ngai',
  },
  sw: {
    brand: 'Contenu Local · ARMP',
    navPublic: 'Lango',
    navRegistry: 'Makampuni',
    navOpportunities: 'Fursa',
    navTrack: 'Ufuatiliaji TRACK',
    navDashboard: 'Dashibodi',
    signIn: 'Ingia',
    workspace: 'Eneo langu',
  },
  lua: {
    brand: 'Contenu Local · ARMP',
    navPublic: 'Mushipu',
    navRegistry: 'Bikondo',
    navOpportunities: 'Mashika',
    navTrack: 'Kulonda TRACK',
    navDashboard: 'Tableau de bord',
    signIn: 'Kubuela',
    workspace: 'Muaba wanyi',
  },
  kg: {
    brand: 'Contenu Local · ARMP',
    navPublic: 'Muelo',
    navRegistry: 'Bikompani',
    navOpportunities: 'Mabaku',
    navTrack: 'Landa TRACK',
    navDashboard: 'Tableau de bord',
    signIn: 'Kota',
    workspace: 'Fulu kiame',
  },
};
