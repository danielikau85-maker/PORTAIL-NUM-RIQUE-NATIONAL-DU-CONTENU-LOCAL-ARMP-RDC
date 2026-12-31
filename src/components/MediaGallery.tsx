import { useCallback, useEffect, useState } from 'react';
import { Calendar, Camera, ExternalLink, MapPin, X } from 'lucide-react';
import { formatDateFr, GALLERY_CATEGORIES, MEDIA_SOURCE_LABELS } from '../lib/domain.ts';
import type { MediaAsset, Province, Sector } from '../types.ts';

interface MediaGalleryProps {
  provinces: Province[];
  sectors: Sector[];
  initialTab?: 'ALL' | 'ARMP_OFFICIEL' | 'CONTENU_LOCAL';
}

export function MediaGallery({ provinces, sectors, initialTab = 'ALL' }: MediaGalleryProps) {
  const [collection, setCollection] = useState<'ALL' | 'ARMP_OFFICIEL' | 'CONTENU_LOCAL'>(initialTab);
  const [category, setCategory] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<MediaAsset | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (collection !== 'ALL') params.set('collection', collection);
      if (category) params.set('category', category);
      if (provinceId) params.set('provinceId', provinceId);
      if (sectorId) params.set('sectorId', sectorId);
      if (sourceType) params.set('sourceType', sourceType);

      const res = await fetch(`/api/public/media?${params.toString()}`);
      if (!res.ok) throw new Error('Erreur réseau');
      const json = await res.json();
      setItems(json.items ?? []);
    } catch {
      setError('Impossible de charger la photothèque pour le moment.');
    } finally {
      setLoading(false);
    }
  }, [collection, category, provinceId, sectorId, sourceType]);

  useEffect(() => {
    loadMedia();
  }, [loadMedia]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const resetFilters = () => {
    setCategory('');
    setProvinceId('');
    setSectorId('');
    setSourceType('');
  };

  const hasFilters = Boolean(category || provinceId || sectorId || sourceType);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#E2E6EC] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B48228]">
            Archives visuelles & valorisation nationale
          </p>
          <h1 className="text-3xl font-serif font-semibold text-[#0F1C2E]">
            Photothèque ARMP & Galerie du Contenu Local
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            La photothèque officielle regroupe des photographies publiées par l’ARMP RDC (source directe armp-rdc.cd, date et crédit conservés). Les visuels sectoriels de la galerie du contenu local restent explicitement identifiés comme illustratifs tant que des preuves de terrain validées n’y sont pas substituées.
          </p>
        </div>

        <div className="flex items-center gap-1 border border-[#E2E6EC] bg-white rounded-lg p-1 self-start lg:self-auto">
          {[
            { id: 'ALL', label: 'Toutes' },
            { id: 'ARMP_OFFICIEL', label: 'Photothèque ARMP' },
            { id: 'CONTENU_LOCAL', label: 'Galerie Contenu Local' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCollection(tab.id as typeof collection)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                collection === tab.id
                  ? 'bg-[#0F2B5B] text-white'
                  : 'text-[#475569] hover:text-[#0F1C2E] hover:bg-[#F8F9FB]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Thématique</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
          >
            <option value="">Toutes les thématiques</option>
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Province</span>
          <select
            value={provinceId}
            onChange={(e) => setProvinceId(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
          >
            <option value="">26 provinces (toutes)</option>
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
            className="w-full h-10 px-3 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
          >
            <option value="">Tous les secteurs</option>
            {sectors.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Nature de la source</span>
          <select
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-[#F8F9FB] border border-[#CBD5E1] rounded-md text-[#0F1C2E] focus:outline-none focus:border-[#0F2B5B]"
          >
            <option value="">Toutes les sources</option>
            <option value="OFFICIEL_ARMP">Officielle ARMP vérifiée</option>
            <option value="ILLUSTRATIF">Visuel illustratif</option>
            <option value="PREUVE_DOCUMENTAIRE">Preuve documentaire</option>
          </select>
        </label>

        <div className="flex items-center justify-between sm:justify-end gap-3 h-10">
          <span className="text-xs text-[#64748B] font-mono tabular-nums">
            {items.length} média{items.length > 1 ? 's' : ''}
          </span>
          {hasFilters && (
            <button
              onClick={resetFilters}
              className="text-xs font-semibold text-[#0F2B5B] hover:underline cursor-pointer"
            >
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-[#E2E6EC]" />
              <div className="p-4 space-y-2">
                <div className="h-3 bg-[#E2E6EC] rounded w-1/3" />
                <div className="h-4 bg-[#E2E6EC] rounded w-3/4" />
                <div className="h-3 bg-[#E2E6EC] rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-12 text-center space-y-2">
          <Camera className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="text-sm font-semibold text-[#0F1C2E]">Aucun média ne correspond à vos critères.</p>
          <p className="text-xs text-[#64748B]">
            Modifiez vos filtres ou revenez ultérieurement après publication de nouvelles archives officielles ARMP.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article
              key={item.id}
              className="group bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col hover:border-[#0F2B5B]/40 transition-colors"
            >
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="relative aspect-[4/3] overflow-hidden bg-[#0F1C2E] cursor-pointer text-left"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0F1C2E]/80 to-transparent" />
                <span className="absolute bottom-2.5 left-3 text-[11px] font-medium text-white/95 tracking-wide">
                  {item.sourceType === 'OFFICIEL_ARMP'
                    ? 'Officiel ARMP'
                    : item.sourceType === 'PREUVE_DOCUMENTAIRE'
                      ? 'Preuve documentaire'
                      : 'Illustratif — préproduction'}
                </span>
              </button>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#B48228]">
                    {item.category}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="text-left text-base font-serif font-semibold text-[#0F1C2E] hover:text-[#0F2B5B] cursor-pointer"
                  >
                    {item.title}
                  </button>
                  <p className="text-xs text-[#475569] leading-relaxed line-clamp-2">{item.caption}</p>
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {item.provinceName || 'Couverture nationale'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Calendar className="w-3 h-3" />
                    {formatDateFr(item.photoDate)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1C2E]/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
        >
          <div
            className="bg-white rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lg:col-span-7 bg-[#0F1C2E] flex items-center justify-center max-h-[70vh]">
              <img src={selected.imageUrl} alt={selected.title} className="w-full h-full object-contain" />
            </div>

            <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6 max-h-[70vh] overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B48228]">
                      {selected.collection === 'ARMP_OFFICIEL' ? 'Photothèque ARMP' : 'Galerie Contenu Local'} · {selected.category}
                    </p>
                    <h2 className="text-xl font-serif font-semibold text-[#0F1C2E]">{selected.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Fermer"
                    className="p-1.5 text-[#64748B] hover:text-[#0F1C2E] rounded-md cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-sm text-[#334155] leading-relaxed">{selected.caption}</p>

                <dl className="border-t border-[#E2E6EC] pt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#64748B]">Nature éditoriale</dt>
                    <dd className="font-semibold text-[#0F1C2E] text-right">
                      {MEDIA_SOURCE_LABELS[selected.sourceType] ?? selected.sourceType}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#64748B]">Source</dt>
                    <dd className="text-[#0F1C2E] text-right">{selected.sourceName || 'Non renseignée'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#64748B]">Crédit</dt>
                    <dd className="text-[#0F1C2E] text-right">{selected.credit || '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#64748B]">Date</dt>
                    <dd className="font-mono text-[#0F1C2E] tabular-nums">{formatDateFr(selected.photoDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#64748B]">Province</dt>
                    <dd className="text-[#0F1C2E] text-right">{selected.provinceName || 'Nationale'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#64748B]">Secteur</dt>
                    <dd className="text-[#0F1C2E] text-right">{selected.sectorName || 'Transversal'}</dd>
                  </div>
                </dl>
              </div>

              <div className="pt-4 border-t border-[#E2E6EC] flex items-center justify-between gap-3">
                {selected.sourceUrl ? (
                  <a
                    href={selected.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2B5B] hover:underline"
                  >
                    Consulter la source
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-[11px] text-[#64748B]">Aucun lien externe vérifié rattaché</span>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2B5B] hover:bg-[#0B2044] rounded-md cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
