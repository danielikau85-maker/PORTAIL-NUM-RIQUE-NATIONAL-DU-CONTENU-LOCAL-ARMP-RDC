import type { Express, Request, Response } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  mediaAssets,
  carouselSettings,
  procurementCatalog,
  contentImports,
  portalPublications,
  provinces,
  sectors,
  companies,
  institutions,
  contracts,
  localContentCases,
  localContentDeclarations,
  inspections,
  decisions,
  declarationReceipts,
  auditLogs,
} from './src/db/schema.ts';
import { hasRole, isStaffRole, requireAnyRole, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

function isSafeImageUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith('/src/assets/') || s.startsWith('/assets/armp/')) return true;
  if (s.startsWith('data:image/png;base64,') || s.startsWith('data:image/jpeg;base64,')) return true;
  try {
    const u = new URL(s);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeHttpsUrlOrEmpty(raw: string): boolean {
  const s = raw.trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

async function audit(req: AuthRequest, action: string, entityType: string, entityId: string | number, metadata: Record<string, unknown> = {}) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: req.portalUser?.id ?? null,
      actorEmail: req.portalUser?.email ?? '',
      action,
      entityType,
      entityId: String(entityId),
      metadataJson: JSON.stringify(metadata),
    });
  } catch (err) {
    console.error('Audit error:', err);
  }
}

export function registerModernizationRoutes(app: Express) {
  // ============================================================
  // 1. PUBLIC MEDIA, CAROUSEL & LOCAL CONTENT GALLERY
  // ============================================================
  app.get('/api/public/media', async (req: Request, res: Response) => {
    try {
      const collection = typeof req.query.collection === 'string' ? req.query.collection : '';
      const category = typeof req.query.category === 'string' ? req.query.category : '';
      const sourceType = typeof req.query.sourceType === 'string' ? req.query.sourceType : '';
      const provinceId = req.query.provinceId ? Number(req.query.provinceId) : null;
      const sectorId = req.query.sectorId ? Number(req.query.sectorId) : null;

      const filters = [eq(mediaAssets.isPublished, true)];
      if (collection && ['ARMP_OFFICIEL', 'CONTENU_LOCAL'].includes(collection)) {
        filters.push(eq(mediaAssets.collection, collection));
      }
      if (category) filters.push(eq(mediaAssets.category, category));
      if (sourceType && ['OFFICIEL_ARMP', 'ILLUSTRATIF', 'PREUVE_DOCUMENTAIRE'].includes(sourceType)) {
        filters.push(eq(mediaAssets.sourceType, sourceType));
      }
      if (provinceId && Number.isFinite(provinceId)) filters.push(eq(mediaAssets.provinceId, provinceId));
      if (sectorId && Number.isFinite(sectorId)) filters.push(eq(mediaAssets.sectorId, sectorId));

      const [settingsRows, carouselRows, galleryRows] = await Promise.all([
        db.select().from(carouselSettings).limit(1),
        db
          .select({
            asset: mediaAssets,
            provinceName: provinces.name,
            sectorName: sectors.name,
          })
          .from(mediaAssets)
          .leftJoin(provinces, eq(mediaAssets.provinceId, provinces.id))
          .leftJoin(sectors, eq(mediaAssets.sectorId, sectors.id))
          .where(and(eq(mediaAssets.isPublished, true), eq(mediaAssets.isCarousel, true)))
          .orderBy(asc(mediaAssets.displayOrder), desc(mediaAssets.createdAt)),
        db
          .select({
            asset: mediaAssets,
            provinceName: provinces.name,
            sectorName: sectors.name,
          })
          .from(mediaAssets)
          .leftJoin(provinces, eq(mediaAssets.provinceId, provinces.id))
          .leftJoin(sectors, eq(mediaAssets.sectorId, sectors.id))
          .where(and(...filters))
          .orderBy(asc(mediaAssets.displayOrder), desc(mediaAssets.createdAt)),
      ]);

      res.json({
        settings: settingsRows[0] ?? { autoPlayEnabled: true, intervalSeconds: 6 },
        carousel: carouselRows.map((r) => ({ ...r.asset, provinceName: r.provinceName ?? '', sectorName: r.sectorName ?? '' })),
        items: galleryRows.map((r) => ({ ...r.asset, provinceName: r.provinceName ?? '', sectorName: r.sectorName ?? '' })),
      });
    } catch (error) {
      console.error('Public media error:', error);
      res.status(500).json({ error: 'Impossible de charger la photothèque.' });
    }
  });

  // ============================================================
  // 2. PUBLIC PROCUREMENT CATALOG (Marchés publics & Contrats)
  // ============================================================
  app.get('/api/public/catalog', async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const marketType = typeof req.query.marketType === 'string' ? req.query.marketType : '';
      const documentedStatus = typeof req.query.documentedStatus === 'string' ? req.query.documentedStatus : '';
      const provinceId = req.query.provinceId ? Number(req.query.provinceId) : null;
      const sectorId = req.query.sectorId ? Number(req.query.sectorId) : null;
      const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';

      const filters = [eq(procurementCatalog.isPublished, true)];
      if (q) {
        filters.push(
          or(
            ilike(procurementCatalog.reference, `%${q}%`),
            ilike(procurementCatalog.title, `%${q}%`),
            ilike(procurementCatalog.contractingAuthority, `%${q}%`),
            ilike(procurementCatalog.awardeeName, `%${q}%`),
          )!,
        );
      }
      if (marketType) filters.push(eq(procurementCatalog.marketType, marketType));
      if (documentedStatus) filters.push(eq(procurementCatalog.documentedStatus, documentedStatus));
      if (provinceId && Number.isFinite(provinceId)) filters.push(eq(procurementCatalog.provinceId, provinceId));
      if (sectorId && Number.isFinite(sectorId)) filters.push(eq(procurementCatalog.sectorId, sectorId));
      if (year && /^\d{4}$/.test(year)) {
        filters.push(ilike(procurementCatalog.publishedDate, `${year}%`));
      }

      const rows = await db
        .select({
          id: procurementCatalog.id,
          reference: procurementCatalog.reference,
          title: procurementCatalog.title,
          contractingAuthority: procurementCatalog.contractingAuthority,
          awardeeName: procurementCatalog.awardeeName,
          marketType: procurementCatalog.marketType,
          documentedStatus: procurementCatalog.documentedStatus,
          provinceId: procurementCatalog.provinceId,
          provinceName: provinces.name,
          sectorId: procurementCatalog.sectorId,
          sectorName: sectors.name,
          publishedDate: procurementCatalog.publishedDate,
          publishedAmountUsd: procurementCatalog.publishedAmountUsd,
          summary: procurementCatalog.summary,
          pdfFileName: procurementCatalog.pdfFileName,
          hasPdf: sql<boolean>`length(coalesce(${procurementCatalog.pdfBase64}, '')) > 0`,
          officialSourceUrl: procurementCatalog.officialSourceUrl,
          isIllustrative: procurementCatalog.isIllustrative,
        })
        .from(procurementCatalog)
        .leftJoin(provinces, eq(procurementCatalog.provinceId, provinces.id))
        .leftJoin(sectors, eq(procurementCatalog.sectorId, sectors.id))
        .where(and(...filters))
        .orderBy(desc(procurementCatalog.publishedDate), desc(procurementCatalog.createdAt))
        .limit(120);

      res.json({ items: rows });
    } catch (error) {
      console.error('Catalog error:', error);
      res.status(500).json({ error: 'Impossible de charger le catalogue des marchés.' });
    }
  });

  app.get('/api/public/catalog/:id/pdf', async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const [row] = await db
      .select({
        pdfFileName: procurementCatalog.pdfFileName,
        pdfBase64: procurementCatalog.pdfBase64,
        isPublished: procurementCatalog.isPublished,
      })
      .from(procurementCatalog)
      .where(eq(procurementCatalog.id, id));
    if (!row || !row.isPublished || !row.pdfBase64) {
      res.status(404).json({ error: 'Document PDF non disponible.' });
      return;
    }
    const buf = Buffer.from(row.pdfBase64, 'base64');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(row.pdfFileName || 'document-armp.pdf')}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  });

  // ============================================================
  // 3. ENHANCED NATIONAL DASHBOARD (Year + 4 Maturity Tiers + Institutions Count)
  // ============================================================
  app.get('/api/public/dashboard-v2', async (req: Request, res: Response) => {
    try {
      const provinceId = req.query.provinceId ? Number(req.query.provinceId) : undefined;
      const sectorId = req.query.sectorId ? Number(req.query.sectorId) : undefined;
      const year = typeof req.query.year === 'string' && /^\d{4}$/.test(req.query.year) ? Number(req.query.year) : undefined;

      const compFilters = [];
      const instFilters = [];
      const caseFilters = [];
      if (provinceId && Number.isFinite(provinceId)) {
        compFilters.push(eq(companies.provinceId, provinceId));
        instFilters.push(eq(institutions.provinceId, provinceId));
        caseFilters.push(eq(localContentCases.provinceId, provinceId));
      }
      if (sectorId && Number.isFinite(sectorId)) {
        compFilters.push(eq(companies.sectorId, sectorId));
        caseFilters.push(eq(localContentCases.sectorId, sectorId));
      }

      const [allCompanies, allInstitutions, allCasesRaw, catalogCountRow] = await Promise.all([
        compFilters.length ? db.select().from(companies).where(and(...compFilters)) : db.select().from(companies),
        instFilters.length ? db.select({ id: institutions.id }).from(institutions).where(and(...instFilters)) : db.select({ id: institutions.id }).from(institutions),
        db
          .select({
            caseRow: localContentCases,
            contract: contracts,
            provinceName: provinces.name,
            sectorName: sectors.name,
          })
          .from(localContentCases)
          .innerJoin(contracts, eq(localContentCases.contractId, contracts.id))
          .innerJoin(provinces, eq(localContentCases.provinceId, provinces.id))
          .innerJoin(sectors, eq(localContentCases.sectorId, sectors.id))
          .where(caseFilters.length ? and(...caseFilters) : undefined),
        db.select({ count: sql<number>`count(*)::int` }).from(procurementCatalog).where(eq(procurementCatalog.isPublished, true)),
      ]);

      const allCases = year
        ? allCasesRaw.filter((c) => new Date(c.caseRow.openedAt).getFullYear() === year)
        : allCasesRaw;

      const caseIds = allCases.map((c) => c.caseRow.id);
      const [allDecls, allInspections, allDecisions] = await Promise.all([
        caseIds.length ? db.select().from(localContentDeclarations).where(inArray(localContentDeclarations.caseId, caseIds)) : [],
        caseIds.length ? db.select({ id: inspections.id }).from(inspections).where(inArray(inspections.caseId, caseIds)) : [],
        caseIds.length ? db.select({ id: decisions.id }).from(decisions).where(inArray(decisions.caseId, caseIds)) : [],
      ]);

      const latestDeclByCase = new Map<number, typeof localContentDeclarations.$inferSelect>();
      for (const d of allDecls) {
        if (d.isDraft) continue;
        const prev = latestDeclByCase.get(d.caseId);
        if (!prev || d.version >= prev.version) latestDeclByCase.set(d.caseId, d);
      }

      const maturityBreakdown = {
        DECLAREE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0 },
        CONTROLEE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0 },
        VALIDEE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0 },
        PUBLIABLE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0 },
      };

      const byProvinceMap = new Map<string, { name: string; cases: number; jobs: number; procurementUsd: number }>();
      const bySectorMap = new Map<string, { name: string; cases: number; jobs: number; procurementUsd: number }>();
      let marchesCount = 0;
      let pppCount = 0;
      let pendingCases = 0;
      let closedCases = 0;
      let nationalJobs = 0;
      let trainingHours = 0;
      let localSuppliers = 0;
      let localSubcontractors = 0;
      let totalProcurementUsd = 0;

      for (const item of allCases) {
        const decl = latestDeclByCase.get(item.caseRow.id);
        if (item.contract.contractType === 'PPP') pppCount += 1;
        else marchesCount += 1;
        if (['CLOTURE', 'ARCHIVE'].includes(item.caseRow.status)) closedCases += 1;
        else if (!item.caseRow.status.startsWith('DECIDE_')) pendingCases += 1;

        const jobs = decl?.localEmploymentCount ?? 0;
        const th = decl?.trainingHours ?? 0;
        const proc = Number(decl?.localProcurementAmountUsd ?? 0);

        nationalJobs += jobs;
        trainingHours += th;
        localSuppliers += decl?.localSuppliersCount ?? 0;
        localSubcontractors += decl?.localSubcontractorsCount ?? 0;
        totalProcurementUsd += proc;

        const mKey = (item.caseRow.dataMaturity as 'DECLAREE' | 'CONTROLEE' | 'VALIDEE') || 'DECLAREE';
        maturityBreakdown[mKey].cases += 1;
        maturityBreakdown[mKey].jobs += jobs;
        maturityBreakdown[mKey].trainingHours += th;
        maturityBreakdown[mKey].procurementUsd += proc;

        if (item.caseRow.dataMaturity === 'VALIDEE' && item.caseRow.isPublishedOpportunity) {
          maturityBreakdown.PUBLIABLE.cases += 1;
          maturityBreakdown.PUBLIABLE.jobs += jobs;
          maturityBreakdown.PUBLIABLE.trainingHours += th;
          maturityBreakdown.PUBLIABLE.procurementUsd += proc;
        }

        const pe = byProvinceMap.get(item.provinceName) ?? { name: item.provinceName, cases: 0, jobs: 0, procurementUsd: 0 };
        pe.cases += 1;
        pe.jobs += jobs;
        pe.procurementUsd += proc;
        byProvinceMap.set(item.provinceName, pe);

        const se = bySectorMap.get(item.sectorName) ?? { name: item.sectorName, cases: 0, jobs: 0, procurementUsd: 0 };
        se.cases += 1;
        se.jobs += jobs;
        se.procurementUsd += proc;
        bySectorMap.set(item.sectorName, se);
      }

      const availableYears = Array.from(new Set(allCasesRaw.map((c) => new Date(c.caseRow.openedAt).getFullYear()))).sort((a, b) => b - a);

      res.json({
        kpis: {
          companiesRegistered: allCompanies.length,
          companiesVerified: allCompanies.filter((c) => c.verificationStatus === 'VERIFIEE').length,
          institutionsRegistered: allInstitutions.length,
          catalogCount: catalogCountRow[0]?.count ?? 0,
          casesTotal: allCases.length,
          marchesPublics: marchesCount,
          contratsPpp: pppCount,
          declarationsCount: allDecls.filter((d) => !d.isDraft).length,
          nationalJobs,
          trainingHours,
          localSuppliers,
          localSubcontractors,
          totalProcurementUsd,
          inspectionsCount: allInspections.length,
          decisionsCount: allDecisions.length,
          pendingCases,
          closedCases,
        },
        maturityBreakdown,
        byProvince: Array.from(byProvinceMap.values()).sort((a, b) => b.cases - a.cases),
        bySector: Array.from(bySectorMap.values()).sort((a, b) => b.procurementUsd - a.procurementUsd),
        availableYears: availableYears.length ? availableYears : [new Date().getFullYear()],
        hasIllustrativeData: allCases.some((c) => c.caseRow.isIllustrative) || allCompanies.some((c) => c.isIllustrative),
      });
    } catch (error) {
      console.error('Dashboard v2 error:', error);
      res.status(500).json({ error: 'Erreur lors du calcul des statistiques.' });
    }
  });

  // ============================================================
  // 4. DECLARATION RECEIPTS (Accusés de réception)
  // ============================================================
  app.get('/api/cases/:id/receipts', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
    if (!caseRow) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    if (!isStaffRole(req.portalUser) && caseRow.openedByUserId !== req.portalUser!.id) {
      const [inst] = await db.select({ ownerUserId: institutions.ownerUserId }).from(institutions).where(eq(institutions.id, caseRow.institutionId));
      if (!inst || inst.ownerUserId !== req.portalUser!.id) {
        res.status(403).json({ error: 'Accès refusé.' });
        return;
      }
    }
    const rows = await db
      .select()
      .from(declarationReceipts)
      .where(eq(declarationReceipts.caseId, id))
      .orderBy(desc(declarationReceipts.issuedAt));
    res.json({ receipts: rows });
  });

  // ============================================================
  // 5. ADMIN: CAROUSEL, PHOTOTHÈQUE ARMP & GALLERY MANAGEMENT
  // ============================================================
  app.get('/api/admin/media', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN', 'PROVINCIAL_ADMIN', 'AUDITOR']), async (_req, res) => {
    const [settingsRows, items] = await Promise.all([
      db.select().from(carouselSettings).limit(1),
      db
        .select({ asset: mediaAssets, provinceName: provinces.name, sectorName: sectors.name })
        .from(mediaAssets)
        .leftJoin(provinces, eq(mediaAssets.provinceId, provinces.id))
        .leftJoin(sectors, eq(mediaAssets.sectorId, sectors.id))
        .orderBy(asc(mediaAssets.displayOrder), desc(mediaAssets.createdAt)),
    ]);
    res.json({
      settings: settingsRows[0] ?? { autoPlayEnabled: true, intervalSeconds: 6 },
      items: items.map((r) => ({ ...r.asset, provinceName: r.provinceName ?? '', sectorName: r.sectorName ?? '' })),
    });
  });

  app.post('/api/admin/media', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      collection: z.enum(['ARMP_OFFICIEL', 'CONTENU_LOCAL']),
      sourceType: z.enum(['OFFICIEL_ARMP', 'ILLUSTRATIF', 'PREUVE_DOCUMENTAIRE']),
      category: z.string().min(2).max(120),
      title: z.string().min(3).max(200),
      caption: z.string().max(600).optional().default(''),
      imageUrl: z.string().min(5).max(2_200_000),
      sourceName: z.string().max(160).optional().default(''),
      sourceUrl: z.string().max(400).optional().default(''),
      credit: z.string().max(200).optional().default(''),
      photoDate: z.string().max(30).optional().default(''),
      provinceId: z.coerce.number().int().positive().optional().nullable(),
      sectorId: z.coerce.number().int().positive().optional().nullable(),
      isCarousel: z.boolean().optional().default(false),
      displayOrder: z.coerce.number().int().min(1).max(999).optional().default(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données média invalides.' });
      return;
    }
    if (!isSafeImageUrl(parsed.data.imageUrl)) {
      res.status(400).json({ error: 'URL image non autorisée (HTTPS ou image locale PNG/JPEG uniquement).' });
      return;
    }
    if (!isSafeHttpsUrlOrEmpty(parsed.data.sourceUrl)) {
      res.status(400).json({ error: 'URL source invalide.' });
      return;
    }
    const [created] = await db
      .insert(mediaAssets)
      .values({ ...parsed.data, provinceId: parsed.data.provinceId ?? null, sectorId: parsed.data.sectorId ?? null, uploadedByUserId: req.portalUser!.id })
      .returning();
    await audit(req, 'MEDIA_ADDED', 'media_assets', created.id, { collection: created.collection, sourceType: created.sourceType });
    res.status(201).json({ item: created });
  });

  app.patch('/api/admin/media/:id', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    const schema = z.object({
      title: z.string().min(3).max(200).optional(),
      caption: z.string().max(600).optional(),
      isCarousel: z.boolean().optional(),
      displayOrder: z.coerce.number().int().min(1).max(999).optional(),
      isPublished: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isFinite(id) || !parsed.success) {
      res.status(400).json({ error: 'Paramètres invalides.' });
      return;
    }
    const [updated] = await db.update(mediaAssets).set(parsed.data).where(eq(mediaAssets.id, id)).returning();
    await audit(req, 'MEDIA_UPDATED', 'media_assets', id, parsed.data);
    res.json({ item: updated });
  });

  app.delete('/api/admin/media/:id', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
    await audit(req, 'MEDIA_DELETED', 'media_assets', id);
    res.json({ ok: true });
  });

  app.patch('/api/admin/carousel-settings', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      autoPlayEnabled: z.boolean(),
      intervalSeconds: z.coerce.number().int().min(3).max(30),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Durée invalide (3 à 30 secondes).' });
      return;
    }
    const existing = await db.select().from(carouselSettings).limit(1);
    let saved;
    if (existing[0]) {
      const [u] = await db
        .update(carouselSettings)
        .set({ ...parsed.data, updatedByUserId: req.portalUser!.id, updatedAt: new Date() })
        .where(eq(carouselSettings.id, existing[0].id))
        .returning();
      saved = u;
    } else {
      const [c] = await db
        .insert(carouselSettings)
        .values({ ...parsed.data, updatedByUserId: req.portalUser!.id })
        .returning();
      saved = c;
    }
    await audit(req, 'CAROUSEL_SETTINGS_UPDATED', 'carousel_settings', saved.id, parsed.data);
    res.json({ settings: saved });
  });

  // ============================================================
  // 6. ADMIN: PROCUREMENT CATALOG MANAGEMENT
  // ============================================================
  app.post('/api/admin/catalog', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY']), async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      reference: z.string().min(3).max(80),
      title: z.string().min(4).max(240),
      contractingAuthority: z.string().min(2).max(200),
      awardeeName: z.string().max(200).optional().default(''),
      marketType: z.enum(['TRAVAUX', 'FOURNITURES', 'SERVICES', 'PRESTATIONS_INTELLECTUELLES', 'PPP']),
      documentedStatus: z.enum(['APPEL_OFFRES', 'ATTRIBUTION', 'CONTRAT_SIGNE', 'EN_EXECUTION', 'AVENANT', 'PV', 'PPP', 'RAPPORT', 'DECISION']),
      provinceId: z.coerce.number().int().positive().optional().nullable(),
      sectorId: z.coerce.number().int().positive().optional().nullable(),
      publishedDate: z.string().min(4).max(20),
      publishedAmountUsd: z.union([z.coerce.number().min(0), z.literal(''), z.null()]).optional(),
      summary: z.string().max(1500).optional().default(''),
      officialSourceUrl: z.string().max(400).optional().default(''),
      pdfFileName: z.string().max(180).optional().default(''),
      pdfBase64: z.string().max(2_200_000).optional().default(''),
      isIllustrative: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Données du marché invalides.' });
      return;
    }
    if (!isSafeHttpsUrlOrEmpty(parsed.data.officialSourceUrl)) {
      res.status(400).json({ error: 'Lien source officiel invalide.' });
      return;
    }
    const amt =
      parsed.data.publishedAmountUsd === '' || parsed.data.publishedAmountUsd === null || parsed.data.publishedAmountUsd === undefined
        ? null
        : Number(parsed.data.publishedAmountUsd).toFixed(2);
    try {
      const [created] = await db
        .insert(procurementCatalog)
        .values({
          reference: parsed.data.reference,
          title: parsed.data.title,
          contractingAuthority: parsed.data.contractingAuthority,
          awardeeName: parsed.data.awardeeName,
          marketType: parsed.data.marketType,
          documentedStatus: parsed.data.documentedStatus,
          provinceId: parsed.data.provinceId ?? null,
          sectorId: parsed.data.sectorId ?? null,
          publishedDate: parsed.data.publishedDate,
          publishedAmountUsd: amt,
          summary: parsed.data.summary,
          officialSourceUrl: parsed.data.officialSourceUrl,
          pdfFileName: parsed.data.pdfFileName ? path.basename(parsed.data.pdfFileName) : '',
          pdfBase64: parsed.data.pdfBase64,
          isIllustrative: parsed.data.isIllustrative,
          createdByUserId: req.portalUser!.id,
        })
        .returning();
      await audit(req, 'CATALOG_ENTRY_CREATED', 'procurement_catalog', created.id, { reference: created.reference });
      res.status(201).json({ item: { ...created, pdfBase64: undefined } });
    } catch {
      res.status(409).json({ error: 'Cette référence de marché existe déjà.' });
    }
  });

  app.delete('/api/admin/catalog/:id', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    await db.delete(procurementCatalog).where(eq(procurementCatalog.id, id));
    await audit(req, 'CATALOG_ENTRY_DELETED', 'procurement_catalog', id);
    res.json({ ok: true });
  });

  // ============================================================
  // 7. ADMIN: CONTENT IMPORTS & HUMAN MODERATION CENTER
  // ============================================================
  app.get('/api/admin/imports', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'AUDITOR']), async (_req, res) => {
    const rows = await db.select().from(contentImports).orderBy(desc(contentImports.createdAt)).limit(100);
    res.json({ items: rows });
  });

  app.post('/api/admin/imports', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res: Response) => {
    const schema = z.object({
      sourcePlatform: z.string().min(2).max(100).default('armp-rdc.cd'),
      sourceUrl: z.string().min(8).max(400),
      contentType: z.enum(['MARCHE', 'ACTUALITE', 'COMMUNIQUE', 'PHOTO', 'TEXTE_LEGAL']),
      title: z.string().min(4).max(240),
      summary: z.string().max(1000).optional().default(''),
      publishedDate: z.string().max(20).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !isSafeHttpsUrlOrEmpty(parsed.data.sourceUrl)) {
      res.status(400).json({ error: 'Données d’importation ou URL source invalides.' });
      return;
    }
    const normalizedKey = `${parsed.data.sourcePlatform.toLowerCase()}|${parsed.data.sourceUrl.trim().toLowerCase()}|${parsed.data.title.trim().toLowerCase()}`;
    const dedupHash = crypto.createHash('sha256').update(normalizedKey).digest('hex');

    const [dup] = await db.select({ id: contentImports.id }).from(contentImports).where(eq(contentImports.dedupHash, dedupHash));
    if (dup) {
      res.status(409).json({ error: 'Doublon détecté : ce contenu est déjà enregistré dans la file de curation.' });
      return;
    }
    const [created] = await db
      .insert(contentImports)
      .values({
        ...parsed.data,
        dedupHash,
        rawPayloadJson: JSON.stringify(parsed.data),
        status: 'IMPORTE',
      })
      .returning();
    await audit(req, 'CONTENT_IMPORT_QUEUED', 'content_imports', created.id, { sourceUrl: created.sourceUrl });
    res.status(201).json({ item: created });
  });

  app.patch('/api/admin/imports/:id', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY']), async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    const schema = z.object({
      status: z.enum(['IMPORTE', 'EN_VERIFICATION', 'VALIDE', 'PUBLIE', 'ARCHIVE', 'ERREUR']),
      reviewNote: z.string().max(600).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isFinite(id) || !parsed.success) {
      res.status(400).json({ error: 'Transition invalide.' });
      return;
    }
    const [existing] = await db.select().from(contentImports).where(eq(contentImports.id, id));
    if (!existing) {
      res.status(404).json({ error: 'Élément introuvable.' });
      return;
    }
    // Enforce human validation before publication
    if (parsed.data.status === 'PUBLIE' && !hasRole(req.portalUser, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY')) {
      res.status(403).json({ error: 'Seule une autorité habilitée peut publier un contenu importé.' });
      return;
    }
    const [updated] = await db
      .update(contentImports)
      .set({
        status: parsed.data.status,
        reviewNote: parsed.data.reviewNote,
        reviewedByUserId: req.portalUser!.id,
        reviewedAt: new Date(),
      })
      .where(eq(contentImports.id, id))
      .returning();

    if (parsed.data.status === 'PUBLIE' && existing.status !== 'PUBLIE') {
      if (existing.contentType === 'ACTUALITE' || existing.contentType === 'COMMUNIQUE' || existing.contentType === 'TEXTE_LEGAL') {
        await db.insert(portalPublications).values({
          kind: existing.contentType === 'TEXTE_LEGAL' ? 'TEXTE_REGLEMENTAIRE' : existing.contentType,
          title: existing.title,
          summary: existing.summary || existing.title,
          content: `${existing.summary || existing.title}\n\nSource officielle : ${existing.sourceUrl}`,
          referenceCode: `IMP-${existing.id}`,
          publishedDate: existing.publishedDate || new Date().toISOString().slice(0, 10),
          mediaLabel: existing.sourcePlatform,
          isIllustrative: false,
          isPublished: true,
        });
      }
    }
    await audit(req, `CONTENT_IMPORT_${parsed.data.status}`, 'content_imports', id, { note: parsed.data.reviewNote });
    res.json({ item: updated });
  });
}
