import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  CarouselSettings,
  CatalogItem,
  ContentImport,
  MediaAsset,
  Province,
  Sector,
} from '../types.ts';
import {
  DOCUMENTED_STATUS_LABELS,
  formatDateFr,
  formatUsd,
  GALLERY_CATEGORIES,
  IMPORT_STATUS_LABELS,
  MARKET_TYPE_LABELS,
  MEDIA_SOURCE_LABELS,
  ROLE_LABELS,
} from '../lib/domain.ts';

interface AdminModernizationPanelProps {
  provinces: Province[];
  sectors: Sector[];
  users: any[];
  canWrite: boolean;
  onNotify: (tone: 'ok' | 'err', text: string) => void;
  onRefreshAdmin: () => void;
}

type AdminSubTab = 'media' | 'catalog' | 'imports' | 'roles';

export function AdminModernizationPanel({
  provinces,
  sectors,
  users,
  canWrite,
  onNotify,
  onRefreshAdmin,
}: AdminModernizationPanelProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('media');

  // Media & Carousel state
  const [mediaItems, setMediaItems] = useState<MediaAsset[]>([]);
  const [carouselCfg, setCarouselCfg] = useState<CarouselSettings>({
    autoPlayEnabled: true,
    intervalSeconds: 6,
  });
  const [mediaForm, setMediaForm] = useState({
    collection: 'ARMP_OFFICIEL',
    sourceType: 'OFFICIEL_ARMP',
    category: 'Activités institutionnelles',
    title: '',
    caption: '',
    imageUrl: '',
    sourceName: 'ARMP RDC',
    sourceUrl: 'https://armp-rdc.cd/',
    credit: '',
    photoDate: new Date().toISOString().slice(0, 10),
    provinceId: '',
    sectorId: '',
    isCarousel: false,
    displayOrder: '10',
  });

  // Catalog state
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [catalogForm, setCatalogForm] = useState({
    reference: '',
    title: '',
    contractingAuthority: '',
    awardeeName: '',
    marketType: 'TRAVAUX',
    documentedStatus: 'APPEL_OFFRES',
    provinceId: '',
    sectorId: '',
    publishedDate: new Date().toISOString().slice(0, 10),
    publishedAmountUsd: '',
    summary: '',
    officialSourceUrl: 'https://armp-rdc.cd/',
    pdfFileName: '',
    pdfBase64: '',
    isIllustrative: false,
  });

  // Imports state
  const [imports, setImports] = useState<ContentImport[]>([]);
  const [importForm, setImportForm] = useState({
    sourcePlatform: 'armp-rdc.cd',
    sourceUrl: 'https://armp-rdc.cd/',
    contentType: 'COMMUNIQUE',
    title: '',
    summary: '',
    publishedDate: new Date().toISOString().slice(0, 10),
  });

  // Roles edit state
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedProvinceId, setSelectedProvinceId] = useState<string>('');

  const loadMedia = useCallback(async () => {
    const res = await authFetch('/api/admin/media');
    if (res.ok) {
      const j = await res.json();
      setMediaItems(j.items ?? []);
      if (j.settings) setCarouselCfg(j.settings);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    const res = await fetch('/api/public/catalog');
    if (res.ok) {
      const j = await res.json();
      setCatalogItems(j.items ?? []);
    }
  }, []);

  const loadImports = useCallback(async () => {
    const res = await authFetch('/api/admin/imports');
    if (res.ok) {
      const j = await res.json();
      setImports(j.items ?? []);
    }
  }, []);

  useEffect(() => {
    loadMedia();
    loadCatalog();
    loadImports();
  }, [loadMedia, loadCatalog, loadImports]);

  const saveCarouselSettings = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/carousel-settings', {
      method: 'PATCH',
      body: JSON.stringify({
        autoPlayEnabled: carouselCfg.autoPlayEnabled,
        intervalSeconds: Number(carouselCfg.intervalSeconds) || 6,
      }),
    });
    const j = await res.json();
    if (!res.ok) return onNotify('err', j.error ?? 'Échec.');
    setCarouselCfg(j.settings);
    onNotify('ok', 'Paramètres du carrousel enregistrés.');
  };

  const handleImageFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      return onNotify('err', 'Formats image acceptés : PNG ou JPEG.');
    }
    if (file.size > 1_400_000) {
      return onNotify('err', 'Image trop volumineuse (max 1,4 Mo).');
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMediaForm((prev) => ({ ...prev, imageUrl: String(reader.result ?? '') }));
    };
    reader.readAsDataURL(file);
  };

  const submitMedia = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/media', {
      method: 'POST',
      body: JSON.stringify({
        ...mediaForm,
        provinceId: mediaForm.provinceId ? Number(mediaForm.provinceId) : null,
        sectorId: mediaForm.sectorId ? Number(mediaForm.sectorId) : null,
        displayOrder: Number(mediaForm.displayOrder) || 10,
      }),
    });
    const j = await res.json();
    if (!res.ok) return onNotify('err', j.error ?? 'Échec d’ajout du média.');
    onNotify('ok', 'Média enregistré dans la photothèque.');
    setMediaForm((prev) => ({ ...prev, title: '', caption: '', imageUrl: '', credit: '' }));
    loadMedia();
  };

  const patchMedia = async (id: number, payload: Record<string, unknown>) => {
    const res = await authFetch(`/api/admin/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      onNotify('ok', 'Média mis à jour.');
      loadMedia();
    }
  };

  const deleteMedia = async (id: number) => {
    const res = await authFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
    if (res.ok) {
      onNotify('ok', 'Média supprimé.');
      loadMedia();
    }
  };

  const handleCatalogPdf = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      return onNotify('err', 'Seuls les fichiers PDF sont acceptés.');
    }
    if (file.size > 1_500_000) {
      return onNotify('err', 'PDF trop volumineux (max 1,5 Mo).');
    }
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result ?? '');
      const base64 = s.includes(',') ? s.split(',')[1] : s;
      setCatalogForm((prev) => ({ ...prev, pdfFileName: file.name, pdfBase64: base64 }));
    };
    reader.readAsDataURL(file);
  };

  const submitCatalog = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/catalog', {
      method: 'POST',
      body: JSON.stringify({
        ...catalogForm,
        provinceId: catalogForm.provinceId ? Number(catalogForm.provinceId) : null,
        sectorId: catalogForm.sectorId ? Number(catalogForm.sectorId) : null,
        publishedAmountUsd: catalogForm.publishedAmountUsd === '' ? null : Number(catalogForm.publishedAmountUsd),
      }),
    });
    const j = await res.json();
    if (!res.ok) return onNotify('err', j.error ?? 'Échec de publication.');
    onNotify('ok', 'Entrée publiée dans le catalogue des marchés.');
    setCatalogForm((prev) => ({
      ...prev,
      reference: '',
      title: '',
      contractingAuthority: '',
      awardeeName: '',
      publishedAmountUsd: '',
      summary: '',
      pdfFileName: '',
      pdfBase64: '',
    }));
    loadCatalog();
  };

  const deleteCatalog = async (id: number) => {
    const res = await authFetch(`/api/admin/catalog/${id}`, { method: 'DELETE' });
    if (res.ok) {
      onNotify('ok', 'Entrée retirée du catalogue.');
      loadCatalog();
    }
  };

  const submitImport = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/imports', {
      method: 'POST',
      body: JSON.stringify(importForm),
    });
    const j = await res.json();
    if (!res.ok) return onNotify('err', j.error ?? 'Échec d’enregistrement.');
    onNotify('ok', 'Contenu ajouté dans la file de curation humaine.');
    setImportForm((prev) => ({ ...prev, title: '', summary: '' }));
    loadImports();
  };

  const transitionImport = async (id: number, status: string) => {
    const res = await authFetch(`/api/admin/imports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reviewNote: `Transition vers ${status} depuis le centre d’administration.` }),
    });
    const j = await res.json();
    if (!res.ok) return onNotify('err', j.error ?? 'Transition refusée.');
    onNotify('ok', `Statut mis à jour : ${IMPORT_STATUS_LABELS[status] ?? status}.`);
    loadImports();
  };

  const startEditRoles = (u: any) => {
    setEditingUserId(u.id);
    setSelectedRoles(u.roles ?? ['PUBLIC_USER']);
    setSelectedProvinceId(u.provinceId ? String(u.provinceId) : '');
  };

  const saveUserRoles = async (userId: number) => {
    if (selectedRoles.length === 0) return onNotify('err', 'Sélectionnez au moins un rôle.');
    const res = await authFetch(`/api/admin/users/${userId}/roles`, {
      method: 'POST',
      body: JSON.stringify({
        roleCodes: selectedRoles,
        provinceId: selectedProvinceId ? Number(selectedProvinceId) : null,
      }),
    });
    const j = await res.json();
    if (!res.ok) return onNotify('err', j.error ?? 'Échec de mise à jour des rôles.');
    onNotify('ok', 'Rôles et périmètre provincial enregistrés.');
    setEditingUserId(null);
    onRefreshAdmin();
  };

  const allRoleCodes = Object.keys(ROLE_LABELS);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 border border-[#E2E6EC] bg-white rounded-lg p-1">
        {[
          { id: 'media', label: 'Carrousel & Photothèque' },
          { id: 'catalog', label: 'Catalogue des marchés' },
          { id: 'imports', label: 'Curation & Imports ARMP' },
          { id: 'roles', label: 'Attribution des rôles RBAC' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as AdminSubTab)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-[#0F2B5B] text-white'
                : 'text-[#475569] hover:text-[#0F1C2E] hover:bg-[#F8F9FB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* MEDIA & CAROUSEL */}
      {subTab === 'media' && (
        <div className="space-y-6">
          {canWrite && (
            <form
              onSubmit={saveCarouselSettings}
              className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#0F1C2E]">Réglages du carrousel d’accueil</p>
                <p className="text-xs text-[#64748B]">Défilement automatique et durée d’affichage par diapositive (3 à 30 s).</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carouselCfg.autoPlayEnabled}
                    onChange={(e) => setCarouselCfg({ ...carouselCfg, autoPlayEnabled: e.target.checked })}
                  />
                  Défilement automatique
                </label>
                <label className="inline-flex items-center gap-2">
                  <span>Durée (s)</span>
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={carouselCfg.intervalSeconds}
                    onChange={(e) => setCarouselCfg({ ...carouselCfg, intervalSeconds: Number(e.target.value) })}
                    className="w-16 px-2 py-1 font-mono border border-[#CBD5E1] rounded"
                  />
                </label>
                <button type="submit" className="px-3.5 py-1.5 font-semibold text-white bg-[#0F2B5B] rounded-md cursor-pointer">
                  Enregistrer
                </button>
              </div>
            </form>
          )}

          {canWrite && (
            <form onSubmit={submitMedia} className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#0F1C2E] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#0F2B5B]" />
                Ajouter une photographie (officielle ARMP ou illustrative)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <select value={mediaForm.collection} onChange={(e) => setMediaForm({ ...mediaForm, collection: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="ARMP_OFFICIEL">Photothèque ARMP</option>
                  <option value="CONTENU_LOCAL">Galerie Contenu Local</option>
                </select>
                <select value={mediaForm.sourceType} onChange={(e) => setMediaForm({ ...mediaForm, sourceType: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="OFFICIEL_ARMP">Officielle ARMP vérifiée</option>
                  <option value="ILLUSTRATIF">Visuel illustratif</option>
                  <option value="PREUVE_DOCUMENTAIRE">Preuve documentaire</option>
                </select>
                <select value={mediaForm.category} onChange={(e) => setMediaForm({ ...mediaForm, category: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input required placeholder="Titre de la photo" value={mediaForm.title} onChange={(e) => setMediaForm({ ...mediaForm, title: e.target.value })} className="sm:col-span-2 px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input type="date" value={mediaForm.photoDate} onChange={(e) => setMediaForm({ ...mediaForm, photoDate: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input placeholder="Source (ex. ARMP RDC)" value={mediaForm.sourceName} onChange={(e) => setMediaForm({ ...mediaForm, sourceName: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input placeholder="Crédit photographique" value={mediaForm.credit} onChange={(e) => setMediaForm({ ...mediaForm, credit: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input placeholder="URL source (https://…)" value={mediaForm.sourceUrl} onChange={(e) => setMediaForm({ ...mediaForm, sourceUrl: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <select value={mediaForm.provinceId} onChange={(e) => setMediaForm({ ...mediaForm, provinceId: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="">Province (nationale)</option>
                  {provinces.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
                </select>
                <select value={mediaForm.sectorId} onChange={(e) => setMediaForm({ ...mediaForm, sectorId: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="">Secteur (transversal)</option>
                  {sectors.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                </select>
                <input type="number" min={1} max={999} placeholder="Ordre" value={mediaForm.displayOrder} onChange={(e) => setMediaForm({ ...mediaForm, displayOrder: e.target.value })} className="px-2.5 py-2 font-mono border border-[#CBD5E1] rounded-md" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs items-center">
                <input
                  required
                  placeholder="URL image (https://…) ou charger un fichier PNG/JPEG"
                  value={mediaForm.imageUrl}
                  onChange={(e) => setMediaForm({ ...mediaForm, imageUrl: e.target.value })}
                  className="lg:col-span-2 px-2.5 py-2 border border-[#CBD5E1] rounded-md"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold text-[#0F2B5B] border border-[#0F2B5B] rounded-md cursor-pointer hover:bg-[#0F2B5B] hover:text-white transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Importer PNG/JPEG
                  <input type="file" accept="image/png,image/jpeg" onChange={handleImageFile} className="hidden" />
                </label>
              </div>

              <textarea
                rows={2}
                placeholder="Légende descriptive…"
                value={mediaForm.caption}
                onChange={(e) => setMediaForm({ ...mediaForm, caption: e.target.value })}
                className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-md"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mediaForm.isCarousel}
                    onChange={(e) => setMediaForm({ ...mediaForm, isCarousel: e.target.checked })}
                  />
                  Afficher dans le carrousel principal de l’accueil
                </label>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2B5B] rounded-md cursor-pointer">
                  Enregistrer le média
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3 overflow-x-auto">
            <h3 className="text-sm font-semibold text-[#0F1C2E]">Médiathèque enregistrée ({mediaItems.length})</h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-[#475569]">
                  <th className="py-2 pr-3">Aperçu & Titre</th>
                  <th className="py-2 pr-3">Nature</th>
                  <th className="py-2 pr-3">Ordre</th>
                  <th className="py-2 pr-3">Carrousel</th>
                  {canWrite && <th className="py-2 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {mediaItems.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 flex items-center gap-3 min-w-[220px]">
                      <img src={m.imageUrl} alt={m.title} className="w-12 h-9 object-cover rounded border border-[#E2E6EC] shrink-0" />
                      <div>
                        <p className="font-semibold text-[#0F1C2E]">{m.title}</p>
                        <p className="text-[11px] text-[#64748B]">{m.category} · {formatDateFr(m.photoDate)}</p>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[#475569]">{MEDIA_SOURCE_LABELS[m.sourceType] ?? m.sourceType}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">{m.displayOrder}</td>
                    <td className="py-2.5 pr-3">
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => patchMedia(m.id, { isCarousel: !m.isCarousel })}
                          className={`text-xs font-semibold cursor-pointer ${m.isCarousel ? 'text-emerald-800' : 'text-[#64748B]'}`}
                        >
                          {m.isCarousel ? 'Inclus' : 'Exclu'}
                        </button>
                      ) : (
                        <span>{m.isCarousel ? 'Inclus' : 'Exclu'}</span>
                      )}
                    </td>
                    {canWrite && (
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          aria-label="Monter"
                          onClick={() => patchMedia(m.id, { displayOrder: Math.max(1, m.displayOrder - 1) })}
                          className="p-1 text-[#475569] hover:text-[#0F2B5B] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          aria-label="Descendre"
                          onClick={() => patchMedia(m.id, { displayOrder: Math.min(999, m.displayOrder + 1) })}
                          className="p-1 text-[#475569] hover:text-[#0F2B5B] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          aria-label="Supprimer"
                          onClick={() => deleteMedia(m.id)}
                          className="p-1 text-red-700 hover:text-red-900 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PROCUREMENT CATALOG */}
      {subTab === 'catalog' && (
        <div className="space-y-6">
          {canWrite && (
            <form onSubmit={submitCatalog} className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#0F1C2E]">Publier une entrée au catalogue des marchés</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <input required placeholder="Référence (ex. AAO-2027-KIN-001)" value={catalogForm.reference} onChange={(e) => setCatalogForm({ ...catalogForm, reference: e.target.value })} className="px-2.5 py-2 font-mono border border-[#CBD5E1] rounded-md" />
                <input required placeholder="Objet du marché / document" value={catalogForm.title} onChange={(e) => setCatalogForm({ ...catalogForm, title: e.target.value })} className="sm:col-span-2 px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input required placeholder="Autorité contractante" value={catalogForm.contractingAuthority} onChange={(e) => setCatalogForm({ ...catalogForm, contractingAuthority: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input placeholder="Attributaire (si publié)" value={catalogForm.awardeeName} onChange={(e) => setCatalogForm({ ...catalogForm, awardeeName: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input type="number" min="0" placeholder="Montant publié USD (vide = Non publié)" value={catalogForm.publishedAmountUsd} onChange={(e) => setCatalogForm({ ...catalogForm, publishedAmountUsd: e.target.value })} className="px-2.5 py-2 font-mono border border-[#CBD5E1] rounded-md" />
                <select value={catalogForm.marketType} onChange={(e) => setCatalogForm({ ...catalogForm, marketType: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  {Object.entries(MARKET_TYPE_LABELS).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                </select>
                <select value={catalogForm.documentedStatus} onChange={(e) => setCatalogForm({ ...catalogForm, documentedStatus: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  {Object.entries(DOCUMENTED_STATUS_LABELS).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
                </select>
                <input type="date" required value={catalogForm.publishedDate} onChange={(e) => setCatalogForm({ ...catalogForm, publishedDate: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <select value={catalogForm.provinceId} onChange={(e) => setCatalogForm({ ...catalogForm, provinceId: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="">Province (nationale)</option>
                  {provinces.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
                </select>
                <select value={catalogForm.sectorId} onChange={(e) => setCatalogForm({ ...catalogForm, sectorId: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="">Secteur (transversal)</option>
                  {sectors.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                </select>
                <input placeholder="URL source officielle" value={catalogForm.officialSourceUrl} onChange={(e) => setCatalogForm({ ...catalogForm, officialSourceUrl: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
              </div>
              <textarea rows={2} placeholder="Résumé factuel…" value={catalogForm.summary} onChange={(e) => setCatalogForm({ ...catalogForm, summary: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-md" />
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-[#0F2B5B] border border-[#0F2B5B] rounded-md cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {catalogForm.pdfFileName || 'Joindre PDF (optionnel)'}
                    <input type="file" accept="application/pdf" onChange={handleCatalogPdf} className="hidden" />
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={catalogForm.isIllustrative} onChange={(e) => setCatalogForm({ ...catalogForm, isIllustrative: e.target.checked })} />
                    Marquer comme illustratif
                  </label>
                </div>
                <button type="submit" className="px-4 py-2 font-semibold text-white bg-[#0F2B5B] rounded-md cursor-pointer">
                  Publier au catalogue
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 overflow-x-auto space-y-3">
            <h3 className="text-sm font-semibold text-[#0F1C2E]">Entrées publiées ({catalogItems.length})</h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-[#475569]">
                  <th className="py-2 pr-3">Référence</th>
                  <th className="py-2 pr-3">Objet & Statut</th>
                  <th className="py-2 pr-3 text-right">Montant publié</th>
                  {canWrite && <th className="py-2 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {catalogItems.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-mono whitespace-nowrap">{c.reference}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#0F1C2E]">{c.title}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {DOCUMENTED_STATUS_LABELS[c.documentedStatus] ?? c.documentedStatus} · {c.contractingAuthority}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums whitespace-nowrap">{formatUsd(c.publishedAmountUsd)}</td>
                    {canWrite && (
                      <td className="py-2.5 text-right">
                        <button type="button" onClick={() => deleteCatalog(c.id)} className="text-red-700 hover:underline cursor-pointer">
                          Supprimer
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONTENT IMPORTS / CURATION */}
      {subTab === 'imports' && (
        <div className="space-y-6">
          {canWrite && (
            <form onSubmit={submitImport} className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F1C2E]">Ajouter un élément officiel à modérer (dédoublonné par empreinte SHA-256)</h3>
              <p className="text-xs text-[#64748B]">
                Aucune publication externe n’est mise en ligne automatiquement. Chaque élément suit le circuit : importé → en vérification → validé → publié.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <input required placeholder="Plateforme (ex. armp-rdc.cd)" value={importForm.sourcePlatform} onChange={(e) => setImportForm({ ...importForm, sourcePlatform: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <select value={importForm.contentType} onChange={(e) => setImportForm({ ...importForm, contentType: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md">
                  <option value="COMMUNIQUE">Communiqué</option>
                  <option value="ACTUALITE">Actualité</option>
                  <option value="TEXTE_LEGAL">Texte légal</option>
                  <option value="MARCHE">Marché</option>
                  <option value="PHOTO">Photo</option>
                </select>
                <input type="date" value={importForm.publishedDate} onChange={(e) => setImportForm({ ...importForm, publishedDate: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
                <input required placeholder="URL officielle (https://…)" value={importForm.sourceUrl} onChange={(e) => setImportForm({ ...importForm, sourceUrl: e.target.value })} className="px-2.5 py-2 border border-[#CBD5E1] rounded-md" />
              </div>
              <input required placeholder="Titre officiel" value={importForm.title} onChange={(e) => setImportForm({ ...importForm, title: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-md" />
              <textarea rows={2} placeholder="Résumé factuel à vérifier…" value={importForm.summary} onChange={(e) => setImportForm({ ...importForm, summary: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-md" />
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2B5B] rounded-md cursor-pointer">
                Mettre en file de curation
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3 overflow-x-auto">
            <h3 className="text-sm font-semibold text-[#0F1C2E]">File de curation & validation humaine ({imports.length})</h3>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-[#475569]">
                  <th className="py-2 pr-3">Titre & Source</th>
                  <th className="py-2 pr-3">Statut</th>
                  {canWrite && <th className="py-2 text-right">Workflow</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {imports.map((imp) => (
                  <tr key={imp.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#0F1C2E]">{imp.title}</p>
                      <p className="text-[11px] text-[#64748B]">{imp.sourcePlatform} · {imp.contentType} · {formatDateFr(imp.publishedDate)}</p>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#0F2B5B] whitespace-nowrap">
                      {IMPORT_STATUS_LABELS[imp.status] ?? imp.status}
                    </td>
                    {canWrite && (
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        {imp.status !== 'VALIDE' && imp.status !== 'PUBLIE' && (
                          <button type="button" onClick={() => transitionImport(imp.id, 'VALIDE')} className="font-semibold text-[#0F2B5B] hover:underline cursor-pointer">
                            Valider
                          </button>
                        )}
                        {imp.status !== 'PUBLIE' && (
                          <button type="button" onClick={() => transitionImport(imp.id, 'PUBLIE')} className="font-semibold text-emerald-800 hover:underline cursor-pointer">
                            Publier
                          </button>
                        )}
                        {imp.status !== 'ARCHIVE' && (
                          <button type="button" onClick={() => transitionImport(imp.id, 'ARCHIVE')} className="text-[#64748B] hover:underline cursor-pointer">
                            Archiver
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RBAC ROLE ASSIGNMENT */}
      {subTab === 'roles' && (
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 overflow-x-auto space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F1C2E]">Gestion des 7+ profils RBAC et affectations provinciales</h3>
            <p className="text-xs text-[#64748B]">
              Chaque changement de rôle est tracé dans le journal d’audit de sécurité. Les auditeurs disposent d’un accès strictement en lecture seule.
            </p>
          </div>

          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-[#475569]">
                <th className="py-2 pr-3">Compte</th>
                <th className="py-2 pr-3">Rôles actifs</th>
                <th className="py-2 pr-3">Province</th>
                {canWrite && <th className="py-2 text-right">Modifier</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {users.map((u) => {
                const isEditing = editingUserId === u.id;
                const provName = provinces.find((p) => p.id === u.provinceId)?.name ?? 'Nationale';
                return (
                  <tr key={u.id} className="align-top">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#0F1C2E]">{u.fullName || '—'}</p>
                      <p className="text-[#64748B]">{u.email}</p>
                    </td>
                    <td className="py-3 pr-3">
                      {isEditing ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 py-1">
                          {allRoleCodes.map((code) => (
                            <label key={code} className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedRoles.includes(code)}
                                onChange={(e) => {
                                  setSelectedRoles((prev) =>
                                    e.target.checked ? [...prev, code] : prev.filter((r) => r !== code),
                                  );
                                }}
                              />
                              <span>{ROLE_LABELS[code]}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[#0F2B5B]">
                          {(u.roles ?? []).map((rc: string) => ROLE_LABELS[rc] ?? rc).join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      {isEditing ? (
                        <select
                          value={selectedProvinceId}
                          onChange={(e) => setSelectedProvinceId(e.target.value)}
                          className="px-2 py-1 border border-[#CBD5E1] rounded"
                        >
                          <option value="">Nationale (toutes)</option>
                          {provinces.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
                        </select>
                      ) : (
                        <span>{provName}</span>
                      )}
                    </td>
                    {canWrite && (
                      <td className="py-3 text-right whitespace-nowrap space-x-2">
                        {isEditing ? (
                          <>
                            <button type="button" onClick={() => saveUserRoles(u.id)} className="font-semibold text-emerald-800 hover:underline cursor-pointer">
                              Enregistrer
                            </button>
                            <button type="button" onClick={() => setEditingUserId(null)} className="text-[#64748B] hover:underline cursor-pointer">
                              Annuler
                            </button>
                          </>
                        ) : (
                          <button type="button" onClick={() => startEditRoles(u)} className="font-semibold text-[#0F2B5B] hover:underline cursor-pointer">
                            Configurer
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
