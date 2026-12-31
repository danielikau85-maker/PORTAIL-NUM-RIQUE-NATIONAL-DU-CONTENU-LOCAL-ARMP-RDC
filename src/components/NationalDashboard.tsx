import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { DashboardStats, Province, Sector } from '../types.ts';
import { buildSafeCsv, formatUsd } from '../lib/domain.ts';

interface NationalDashboardProps {
  initialStats: DashboardStats;
  provinces: Province[];
  sectors: Sector[];
}

export function NationalDashboard({ initialStats, provinces, sectors }: NationalDashboardProps) {
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [provinceId, setProvinceId] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [year, setYear] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (provinceId) params.set('provinceId', provinceId);
        if (sectorId) params.set('sectorId', sectorId);
        if (year) params.set('year', year);
        const res = await fetch(`/api/public/dashboard-v2?${params.toString()}`);
        if (res.ok) {
          setStats(await res.json());
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [provinceId, sectorId, year]);

  const maturityChartData = [
    {
      label: 'Déclarées',
      dossiers: stats.maturityBreakdown.DECLAREE.cases,
      emplois: stats.maturityBreakdown.DECLAREE.jobs,
    },
    {
      label: 'Contrôlées',
      dossiers: stats.maturityBreakdown.CONTROLEE.cases,
      emplois: stats.maturityBreakdown.CONTROLEE.jobs,
    },
    {
      label: 'Validées',
      dossiers: stats.maturityBreakdown.VALIDEE.cases,
      emplois: stats.maturityBreakdown.VALIDEE.jobs,
    },
    {
      label: 'Publiables',
      dossiers: stats.maturityBreakdown.PUBLIABLE?.cases ?? 0,
      emplois: stats.maturityBreakdown.PUBLIABLE?.jobs ?? 0,
    },
  ];

  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      ['Catégorie', 'Libellé', 'Valeur'],
      [
        ['Entreprises', 'Enregistrées', stats.kpis.companiesRegistered],
        ['Entreprises', 'Vérifiées', stats.kpis.companiesVerified],
        ['Institutions', 'Inscrites', stats.kpis.institutionsRegistered ?? 0],
        ['Catalogue', 'Avis et documents publiés', stats.kpis.catalogCount ?? 0],
        ['Dossiers', 'Total', stats.kpis.casesTotal],
        ['Dossiers', 'Marchés publics', stats.kpis.marchesPublics],
        ['Dossiers', 'Contrats PPP', stats.kpis.contratsPpp],
        ['Dossiers', 'En attente', stats.kpis.pendingCases],
        ['Dossiers', 'Clôturés / Archivés', stats.kpis.closedCases ?? 0],
        ['Indicateurs', 'Emplois nationaux', stats.kpis.nationalJobs],
        ['Indicateurs', 'Heures de formation', stats.kpis.trainingHours],
        ['Indicateurs', 'Approvisionnement local (USD)', stats.kpis.totalProcurementUsd],
        ['Indicateurs', 'Fournisseurs locaux', stats.kpis.localSuppliers],
        ['Indicateurs', 'Sous-traitants locaux', stats.kpis.localSubcontractors],
        ['Contrôle', 'Inspections', stats.kpis.inspectionsCount],
        ['Contrôle', 'Décisions', stats.kpis.decisionsCount],
      ],
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tableau-bord-contenu-local-armp${year ? `-${year}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { kpis } = stats;
  const availableYears = stats.availableYears?.length ? stats.availableYears : [2026];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E6EC] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B48228]">
            Pilotage national, provincial et sectoriel
          </p>
          <h1 className="text-3xl font-serif font-semibold text-[#0F1C2E]">
            Tableau de bord national du contenu local
          </h1>
          <p className="text-sm text-[#475569]">
            Séparation stricte entre données déclarées, contrôlées, validées et publiables.
            {stats.hasIllustrativeData && ' (Inclut des données illustratives de préproduction.)'}
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F1C2E] bg-white border border-[#CBD5E1] hover:border-[#0F2B5B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter CSV
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0F2B5B]"
        >
          <option value="">Toutes les années</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              Année {y}
            </option>
          ))}
        </select>

        <select
          value={provinceId}
          onChange={(e) => setProvinceId(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0F2B5B]"
        >
          <option value="">Vue nationale (26 provinces)</option>
          {provinces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={sectorId}
          onChange={(e) => setSectorId(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0F2B5B]"
        >
          <option value="">Tous les secteurs économiques</option>
          {sectors.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Grid */}
      <div className={`grid grid-cols-2 md:grid-cols-5 gap-4 ${loading ? 'opacity-60' : ''}`}>
        {[
          { label: 'Entreprises enregistrées', value: kpis.companiesRegistered, sub: `${kpis.companiesVerified} vérifiées` },
          { label: 'Institutions inscrites', value: kpis.institutionsRegistered ?? '—', sub: 'Autorités contractantes' },
          { label: 'Avis & marchés publiés', value: kpis.catalogCount ?? 0, sub: 'Catalogue public' },
          { label: 'Dossiers de contenu local', value: kpis.casesTotal, sub: `${kpis.marchesPublics} MP · ${kpis.contratsPpp} PPP` },
          { label: 'Déclarations soumises', value: kpis.declarationsCount, sub: `${kpis.pendingCases} en cours · ${kpis.closedCases ?? 0} clos` },
          { label: 'Emplois nationaux', value: kpis.nationalJobs, sub: `${kpis.trainingHours.toLocaleString('fr-FR')} h formation` },
          { label: 'Approvisionnement local', value: formatUsd(kpis.totalProcurementUsd), sub: `${kpis.localSuppliers} fournisseurs` },
          { label: 'Sous-traitants locaux', value: kpis.localSubcontractors, sub: 'Référencés sur dossiers' },
          { label: 'Contrôles enregistrés', value: kpis.inspectionsCount, sub: 'Documentaires / sur site' },
          { label: 'Décisions habilitées', value: kpis.decisionsCount, sub: 'Actées en base' },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-[#E2E6EC] rounded-lg p-4">
            <p className="text-[11px] text-[#64748B]">{item.label}</p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-[#0F1C2E]">{item.value}</p>
            <p className="mt-1 text-[11px] text-[#475569] tabular-nums">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] font-sans">
              Maturité des données (4 niveaux)
            </h2>
            <p className="text-xs text-[#64748B]">
              Emplois nationaux selon le niveau de vérification : déclarées, contrôlées, validées, publiables
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={maturityChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="emplois" name="Emplois nationaux" fill="#0F2B5B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="dossiers" name="Dossiers" fill="#B48228" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F1C2E] font-sans">
              Approvisionnement local par secteur (USD)
            </h2>
            <p className="text-xs text-[#64748B]">
              Cumul des dernières déclarations soumises (hors brouillons)
            </p>
          </div>
          <div className="h-64 w-full">
            {stats.bySector.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                Aucune donnée sur ce filtre.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.bySector} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip formatter={(val: unknown) => formatUsd(Number(val))} />
                  <Bar dataKey="procurementUsd" name="Montant local (USD)" fill="#B48228" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Breakdown table by province */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-x-auto">
        <div className="px-5 py-4 border-b border-[#E2E6EC]">
          <h2 className="text-sm font-semibold text-[#0F1C2E] font-sans">
            Ventilation par province active (référentiel national de 26 provinces)
          </h2>
        </div>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E2E6EC] bg-[#F8F9FB] text-xs font-semibold text-[#475569]">
              <th className="px-5 py-3">Province</th>
              <th className="px-5 py-3 text-right">Dossiers suivis</th>
              <th className="px-5 py-3 text-right">Emplois nationaux</th>
              <th className="px-5 py-3 text-right">Approvisionnement local</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E6EC]">
            {stats.byProvince.map((row) => (
              <tr key={row.name}>
                <td className="px-5 py-3 font-medium text-[#0F1C2E]">{row.name}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums">{row.cases}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums">{row.jobs}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums">{formatUsd(row.procurementUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
