import { useEffect, useState, type FormEvent } from 'react';
import { QrCode, Search, ShieldCheck } from 'lucide-react';
import type { PublicTrackingResult } from '../types.ts';
import { CASE_STATUS_LABELS, formatDateTimeFr, MATURITY_LABELS } from '../lib/domain.ts';

interface TrackLookupProps {
  initialIdentifier?: string;
}

export function TrackLookup({ initialIdentifier = '' }: TrackLookupProps) {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [result, setResult] = useState<PublicTrackingResult | null>(null);
  const [samples, setSamples] = useState<Array<{ trackingNumber: string; provinceName: string; status: string; isIllustrative: boolean }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookup = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(`/api/public/track/${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Dossier introuvable.');
        return;
      }
      setResult(json.tracking);
    } catch {
      setError('Erreur réseau lors de la vérification TRACK.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/public/track-list')
      .then((r) => r.json())
      .then((j) => setSamples(j.samples ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialIdentifier) {
      setIdentifier(initialIdentifier);
      lookup(initialIdentifier);
    }
  }, [initialIdentifier]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    lookup(identifier);
  };

  return (
    <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2 border-b border-[#E2E6EC] pb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B48228]">
          Traçabilité publique
        </p>
        <h1 className="text-3xl font-serif font-semibold text-[#0F1C2E]">
          Suivi public de dossier TRACK
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
          Saisissez le numéro unique d’un dossier (format <span className="font-mono text-[#0F1C2E]">ARMP-CL-YYYY-PROV-NNNNNN</span> ou référence historique <span className="font-mono text-[#0F1C2E]">CL-RDC-…</span>) ou le jeton issu de son QR code. Seules les étapes publiques validées sont affichées.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Ex. ARMP-CL-2027-KIN-000001 ou CL-RDC-2026-KIN-0001"
            className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0F2B5B]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F2B5B] hover:bg-[#0B2044] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Recherche…' : 'Vérifier le dossier'}
        </button>
      </form>

      {samples.length > 0 && !result && (
        <div className="space-y-2">
          <p className="text-xs text-[#64748B]">Références de démonstration disponibles :</p>
          <div className="flex flex-wrap gap-2">
            {samples.map((s) => (
              <button
                key={s.trackingNumber}
                type="button"
                onClick={() => {
                  setIdentifier(s.trackingNumber);
                  lookup(s.trackingNumber);
                }}
                className="px-3 py-1.5 text-xs font-mono bg-white border border-[#CBD5E1] hover:border-[#143A68] rounded-md text-[#0F1C2E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {s.trackingNumber}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-white border border-red-200 rounded-lg p-5 text-sm text-red-800">
          {error}
        </div>
      )}

      {result && (
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 sm:p-8 space-y-8">
          <div className="flex flex-col md:flex-row justify-between gap-6 pb-6 border-b border-[#E2E6EC]">
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">Numéro unique TRACK</p>
              <h2 className="text-2xl font-mono font-semibold text-[#0F1C2E]">
                {result.trackingNumber}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                <span>{result.contractType === 'PPP' ? 'Contrat PPP' : 'Marché public'}</span>
                <span aria-hidden="true">·</span>
                <span>{result.provinceName}</span>
                <span aria-hidden="true">·</span>
                <span>{result.sectorName}</span>
                {result.isIllustrative && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#9C6B1F]">Dossier illustratif de préproduction</span>
                  </>
                )}
              </div>
              <div className="pt-2 flex flex-wrap gap-6 text-sm">
                <div>
                  <span className="block text-xs text-[#64748B]">Statut courant</span>
                  <span className="font-semibold text-[#143A68]">
                    {CASE_STATUS_LABELS[result.status] ?? result.status}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-[#64748B]">Niveau de donnée</span>
                  <span className="font-semibold text-[#0F1C2E]">
                    {MATURITY_LABELS[result.dataMaturity] ?? result.dataMaturity}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start md:items-center gap-2 shrink-0">
              <div className="p-2 bg-white border border-[#E2E6EC] rounded-lg">
                <img
                  src={result.qrDataUrl}
                  alt={`QR code public TRACK ${result.trackingNumber}`}
                  className="w-28 h-28"
                />
              </div>
              <p className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                <QrCode className="w-3.5 h-3.5" />
                QR public sans donnée sensible
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#0F1C2E] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#143A68]" />
              Chronologie publique des étapes
            </h3>
            <ol className="divide-y divide-[#E2E6EC] border-t border-b border-[#E2E6EC]">
              {result.events.map((ev) => (
                <li key={ev.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[#0F1C2E]">{ev.publicLabel}</p>
                    <p className="text-xs text-[#64748B]">{ev.actorLabel}</p>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#475569] whitespace-nowrap">
                    {formatDateTimeFr(ev.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
