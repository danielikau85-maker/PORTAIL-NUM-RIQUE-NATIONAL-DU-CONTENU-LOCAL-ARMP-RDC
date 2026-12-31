import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { Province, PublicCompany, Sector } from '../types.ts';
import { COMPANY_STATUS_LABELS } from '../lib/domain.ts';

interface PublicRegistryProps {
  provinces: Province[];
  sectors: Sector[];
  onOpenWorkspace: () => void;
}

export function PublicRegistry({ provinces, sectors, onOpenWorkspace }: PublicRegistryProps) {
  const [rows, setRows] = useState<PublicCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (provinceId) params.set('provinceId', provinceId);
        if (sectorId) params.set('sectorId', sectorId);
        if (status) params.set('status', status);
        const res = await fetch(`/api/public/registry?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error('Erreur de chargement du registre.');
        const json = await res.json();
        setRows(json.companies ?? []);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Impossible de charger le registre national des entreprises.');
        }
      } finally {
        setLoading(false);
      }
    };
    const t = setTimeout(load, 180);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [q, provinceId, sectorId, status]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E6EC] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs text-[#64748B]">Module A · Consultation publique sécurisée</p>
          <h1 className="text-3xl font-semibold text-[#0F1C2E]">
            Registre national des entreprises
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Seules les informations publiques autorisées sont affichées. Les numéros fiscaux, pièces légales et notes d’instruction restent protégés. L’inscription ne vaut pas agrément ni certification automatique.
          </p>
        </div>
        <button
          onClick={onOpenWorkspace}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#143A68] hover:bg-[#0E2A4D] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          Inscrire une entreprise
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher par nom, ville, spécialité…"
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
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#143A68]"
        >
          <option value="">Tous statuts publics</option>
          <option value="VERIFIEE">Vérifiée</option>
          <option value="EN_VERIFICATION">Vérification en cours</option>
          <option value="SOUMISE">En attente de vérification</option>
        </select>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-x-auto">
        {loading ? (
          <div className="p-8 text-sm text-[#64748B]">Chargement du registre…</div>
        ) : error ? (
          <div className="p-8 text-sm text-red-700">{error}</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#0F1C2E]">Aucune entreprise ne correspond à ces critères.</p>
            <p className="text-xs text-[#64748B]">Modifiez vos filtres provinciaux ou sectoriels pour élargir la recherche.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-xs font-semibold text-[#475569] bg-[#F8F9FB]">
                <th className="px-4 py-3">Raison sociale</th>
                <th className="px-4 py-3">Forme</th>
                <th className="px-4 py-3">Province</th>
                <th className="px-4 py-3">Secteur & spécialités</th>
                <th className="px-4 py-3 text-right">Effectifs</th>
                <th className="px-4 py-3">Statut de vérification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC] text-sm">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-[#F8F9FB] transition-colors">
                  <td className="px-4 py-3 font-medium text-[#0F1C2E]">
                    {c.legalName}
                    {c.isIllustrative && (
                      <span className="block text-[11px] font-normal text-[#9C6B1F]">
                        Fiche illustrative de préproduction
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#475569] whitespace-nowrap">{c.legalForm}</td>
                  <td className="px-4 py-3 text-[#334155] whitespace-nowrap">{c.provinceName}</td>
                  <td className="px-4 py-3 text-[#475569] max-w-xs">
                    <span className="block text-[#0F1C2E]">{c.sectorName}</span>
                    {c.specialties && <span className="block text-xs text-[#64748B] truncate">{c.specialties}</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F1C2E]">
                    {c.employeeCount}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs font-medium">
                    <span className={c.verificationStatus === 'VERIFIEE' ? 'text-emerald-800' : 'text-[#9C6B1F]'}>
                      {COMPANY_STATUS_LABELS[c.verificationStatus] ?? c.verificationStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
