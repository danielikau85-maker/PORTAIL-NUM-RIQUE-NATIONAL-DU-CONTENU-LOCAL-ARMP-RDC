import { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Search } from 'lucide-react';
import {
  DOCUMENTED_STATUS_LABELS,
  formatDateFr,
  formatUsd,
  MARKET_TYPE_LABELS,
} from '../lib/domain.ts';
import type { CatalogItem, Province, Sector } from '../types.ts';

interface ProcurementCatalogProps {
  provinces: Province[];
  sectors: Sector[];
  initialMarketType?: string;
}

export function ProcurementCatalog({ provinces, sectors, initialMarketType = '' }: ProcurementCatalogProps) {
  const [q, setQ] = useState('');
  const [marketType, setMarketType] = useState(initialMarketType);
  const [documentedStatus, setDocumentedStatus] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [year, setYear] = useState('');
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setMarketType(initialMarketType);
  }, [initialMarketType]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (marketType) params.set('marketType', marketType);
      if (documentedStatus) params.set('documentedStatus', documentedStatus);
      if (provinceId) params.set('provinceId', provinceId);
      if (sectorId) params.set('sectorId', sectorId);
      if (year) params.set('year', year);

      const res = await fetch(`/api/public/catalog?${params.toString()}`);
      if (!res.ok) throw new Error('Erreur réseau');
      const json = await res.json();
      setItems(json.items ?? []);
    } catch {
      setError('Impossible de charger le catalogue des marchés publics et PPP.');
    } finally {
      setLoading(false);
    }
  }, [q, marketType, documentedStatus, provinceId, sectorId, year]);

  useEffect(() => {
    const t = setTimeout(loadCatalog, 180);
    return () => clearTimeout(t);
  }, [loadCatalog]);

  const resetFilters = () => {
    setQ('');
    setMarketType('');
    setDocumentedStatus('');
    setProvinceId('');
    setSectorId('');
    setYear('');
  };

  const hasFilters = Boolean(q || marketType || documentedStatus || provinceId || sectorId || year);
  const years = ['2027', '2026', '2025', '2024', '2023'];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#E2E6EC] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#B48228]">
            <span className="w-[3px] h-4 bg-[#F2C94C] rounded-full" />
            Transparence de la commande publique & des PPP
          </p>
          <h1 className="text-3xl font-sans font-bold tracking-tight text-[#040D2F]">
            Marchés publics & Partenariats Public-Privé (PPP)
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Consultation structurée distinguant strictement les avis d’appel d’offres, attributions, contrats signés, exécutions, avenants, procès-verbaux, contrats PPP, rapports et décisions. Aucun montant n’est estimé ni extrapolé : les montants absents des sources publiées apparaissent sous la mention « Non publié ».
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EAECEF] rounded-full self-start lg:self-auto shrink-0">
          {[
            { id: '', label: 'Tous' },
            { id: 'TRAVAUX', label: 'Travaux' },
            { id: 'PPP', label: 'PPP' },
          ].map((tab) => (
            <button
              key={tab.id || 'all'}
              type="button"
              onClick={() => setMarketType(tab.id)}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                marketType === tab.id
                  ? 'bg-[#040D2F] text-white'
                  : 'text-[#475569] hover:text-[#040D2F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Advanced Filter Bar */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher par référence, objet, autorité contractante ou attributaire…"
            className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Type de marché</span>
            <select
              value={marketType}
              onChange={(e) => setMarketType(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
            >
              <option value="">Tous les types</option>
              {Object.entries(MARKET_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Statut documenté</span>
            <select
              value={documentedStatus}
              onChange={(e) => setDocumentedStatus(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
            >
              <option value="">Tous les statuts</option>
              {Object.entries(DOCUMENTED_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Province</span>
            <select
              value={provinceId}
              onChange={(e) => setProvinceId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
            >
              <option value="">Toutes</option>
              {provinces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Secteur</span>
            <select
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
            >
              <option value="">Tous</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Année</span>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
            >
              <option value="">Toutes</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <div className="h-9 flex items-center justify-between lg:justify-end gap-3">
            <span className="text-xs text-[#64748B] font-mono tabular-nums">
              {items.length} entrée{items.length > 1 ? 's' : ''}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#0F2B5B] hover:underline cursor-pointer"
              >
                Effacer
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-3 text-sm">{error}</div>
      )}

      {/* Results List */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-10 text-sm text-[#64748B]">Chargement du catalogue…</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <p className="text-sm font-semibold text-[#0F1C2E]">Aucun marché ou document ne correspond à votre recherche.</p>
            <p className="text-xs text-[#64748B]">Modifiez vos filtres ou consultez la source officielle ARMP RDC.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8F9FB] border-b border-[#E2E6EC] text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="py-3 px-4">Référence & Objet</th>
                  <th className="py-3 px-4">Statut documenté</th>
                  <th className="py-3 px-4">Autorité / Attributaire</th>
                  <th className="py-3 px-4">Province & Secteur</th>
                  <th className="py-3 px-4 text-right">Montant publié</th>
                  <th className="py-3 px-4 text-right">Pièces</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8F9FB]/70 align-top">
                    <td className="py-4 px-4 max-w-sm space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#64748B]">
                        <span className="font-mono font-semibold text-[#0F2B5B]">{item.reference}</span>
                        <span>·</span>
                        <span>{formatDateFr(item.publishedDate)}</span>
                        {item.isIllustrative && (
                          <>
                            <span>·</span>
                            <span className="font-medium text-[#B48228]">Illustratif</span>
                          </>
                        )}
                      </div>
                      <p className="font-semibold text-[#0F1C2E] leading-snug">{item.title}</p>
                      {item.summary && <p className="text-xs text-[#475569] leading-relaxed">{item.summary}</p>}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">
                      <p className="text-xs font-semibold text-[#0F1C2E]">
                        {DOCUMENTED_STATUS_LABELS[item.documentedStatus] ?? item.documentedStatus}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {MARKET_TYPE_LABELS[item.marketType] ?? item.marketType}
                      </p>
                    </td>

                    <td className="py-4 px-4 max-w-[220px]">
                      <p className="text-xs font-medium text-[#0F1C2E]">{item.contractingAuthority}</p>
                      {item.awardeeName ? (
                        <p className="text-[11px] text-[#475569] mt-0.5">Attributaire : {item.awardeeName}</p>
                      ) : (
                        <p className="text-[11px] text-[#94A3B8] mt-0.5">Aucun attributaire publié</p>
                      )}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap text-xs text-[#334155]">
                      <p>{item.provinceName || 'Nationale'}</p>
                      <p className="text-[11px] text-[#64748B]">{item.sectorName || 'Transversal'}</p>
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          item.publishedAmountUsd !== null && item.publishedAmountUsd !== ''
                            ? 'font-semibold text-[#0F1C2E]'
                            : 'text-[#64748B] italic'
                        }`}
                      >
                        {formatUsd(item.publishedAmountUsd)}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        {item.hasPdf && (
                          <a
                            href={`/api/public/catalog/${item.id}/pdf`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2B5B] hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </a>
                        )}
                        {item.officialSourceUrl && (
                          <a
                            href={item.officialSourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F2B5B]"
                          >
                            Source
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-[#64748B] leading-relaxed">
        Avertissement institutionnel : ce catalogue consolide les publications relatives aux marchés publics à des fins d’information et de suivi du contenu local. Il ne remplace pas les avis officiels ni la procédure réglementaire de passation gérée par les autorités compétentes.
      </p>
    </div>
  );
}
