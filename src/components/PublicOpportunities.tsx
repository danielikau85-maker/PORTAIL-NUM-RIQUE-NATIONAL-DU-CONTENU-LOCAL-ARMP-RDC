import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { Opportunity, Province, Sector } from '../types.ts';
import { formatDateFr } from '../lib/domain.ts';

interface PublicOpportunitiesProps {
  provinces: Province[];
  sectors: Sector[];
}

export function PublicOpportunities({ provinces, sectors }: PublicOpportunitiesProps) {
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [sectorId, setSectorId] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (provinceId) params.set('provinceId', provinceId);
        if (sectorId) params.set('sectorId', sectorId);
        const res = await fetch(`/api/public/opportunities?${params.toString()}`);
        if (!res.ok) throw new Error();
        const json = await res.json();
        setRows(json.opportunities ?? []);
      } catch {
        setError('Impossible de charger les opportunités économiques.');
      } finally {
        setLoading(false);
      }
    };
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [q, provinceId, sectorId]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#E2E6EC] pb-6 space-y-2 max-w-3xl">
        <p className="text-xs text-[#64748B]">Module B · Orientation économique publique</p>
        <h1 className="text-3xl font-semibold text-[#0F1C2E]">
          Opportunités économiques publiables
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed">
          Espace de visibilité et de mise en relation informative destiné aux entreprises nationales. Ce module ne constitue en aucun cas un système parallèle de passation ou d’attribution des marchés publics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un domaine ou mot-clé…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
          />
        </div>
        <select
          value={provinceId}
          onChange={(e) => setProvinceId(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
        >
          <option value="">Toutes les 26 provinces</option>
          {provinces.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select
          value={sectorId}
          onChange={(e) => setSectorId(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
        >
          <option value="">Tous les secteurs</option>
          {sectors.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-[#64748B]">Chargement des informations…</p>
      ) : error ? (
        <p className="text-sm text-red-700">{error}</p>
      ) : rows.length === 0 ? (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 text-center text-sm text-[#475569]">
          Aucune opportunité publiée ne correspond à votre sélection.
        </div>
      ) : (
        <div className="divide-y divide-[#E2E6EC] border-t border-b border-[#E2E6EC] bg-white rounded-lg border">
          {rows.map((opp) => (
            <article key={opp.id} className="p-6 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="font-mono">{opp.reference}</span>
                <span aria-hidden="true">·</span>
                <span>{opp.provinceName}</span>
                <span aria-hidden="true">·</span>
                <span>{opp.sectorName}</span>
                {opp.informationDeadline && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Échéance indicative : {formatDateFr(opp.informationDeadline)}</span>
                  </>
                )}
                {opp.isIllustrative && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#9C6B1F]">Illustratif</span>
                  </>
                )}
              </div>
              <h2 className="text-lg font-semibold text-[#0F1C2E]">{opp.title}</h2>
              <p className="text-sm text-[#334155] leading-relaxed max-w-3xl">{opp.description}</p>
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>Autorité d’origine : {opp.issuingAuthority}</span>
                <span>{opp.officialSourceNote}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
