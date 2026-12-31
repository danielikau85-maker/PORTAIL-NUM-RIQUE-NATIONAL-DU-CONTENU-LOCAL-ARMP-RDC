import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import QRCode from 'qrcode';
import { z } from 'zod';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  provinces,
  sectors,
  roles,
  userRoles,
  organizations,
  users,
  companies,
  institutions,
  contracts,
  localContentCases,
  localContentDeclarations,
  localContentCommitments,
  suppliers,
  subcontractors,
  employees,
  trainingPrograms,
  evidenceDocuments,
  reviews,
  inspections,
  decisions,
  certifications,
  trackingEvents,
  notifications,
  auditLogs,
  regulatoryRules,
  opportunities,
  portalPublications,
  contactMessages,
  declarationReceipts,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import { ensureModernizationSeed } from './src/db/seed-modernization.ts';
import { registerModernizationRoutes } from './server-modernization.ts';
import {
  hasRole,
  isAuditorOnly,
  isBootstrapSuperAdminEmail,
  isDecisionRole,
  isStaffRole,
  requireAnyRole,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Security headers baseline (iframe-compatible & Firebase Auth popup-safe)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps || process.env['NODE_ENV'] === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Block direct requests to dotfiles or server source paths
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.includes('/.env') ||
    p.includes('/.git') ||
    p === '/server.ts' ||
    p === '/server-modernization.ts' ||
    p.startsWith('/src/db/') ||
    p.startsWith('/src/middleware/')
  ) {
    res.status(404).end();
    return;
  }
  next();
});

// Simple bounded in-memory rate limiter with automatic expiry sweep
const rateBucket = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_KEYS = 5000;
function checkRateLimit(key: string, maxPerMin: number): boolean {
  const now = Date.now();
  if (rateBucket.size > MAX_RATE_KEYS) {
    for (const [k, v] of rateBucket.entries()) {
      if (now > v.resetAt) rateBucket.delete(k);
    }
    if (rateBucket.size > MAX_RATE_KEYS) rateBucket.clear();
  }
  const entry = rateBucket.get(key);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

// Public minimal health check (zero secrets, zero internal host/DB details)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Rate limit public TRACK lookup to discourage bulk enumeration
app.use('/api/public/track', (req, res, next) => {
  const key = req.ip ?? 'anon';
  if (!checkRateLimit(`track:${key}`, 60)) {
    res.status(429).json({ error: 'Trop de vérifications successives. Patientez une minute.' });
    return;
  }
  next();
});

// Helper: lazy seed on first API call (no eager startup DB probe)
app.use('/api', async (_req, _res, next) => {
  try {
    await ensureSeedData();
    await ensureModernizationSeed();
  } catch (err) {
    console.error('Seed check error:', err);
  }
  next();
});

async function writeAudit(params: {
  actorUserId?: number | null;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? '',
      action: params.action,
      entityType: params.entityType,
      entityId: String(params.entityId ?? ''),
      metadataJson: JSON.stringify(params.metadata ?? {}),
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}

async function notifyUser(params: {
  userId: number | null | undefined;
  caseId?: number | null;
  title: string;
  message: string;
}) {
  if (!params.userId) return;
  try {
    await db.insert(notifications).values({
      userId: params.userId,
      caseId: params.caseId ?? null,
      channel: 'INTERNE',
      title: params.title,
      message: params.message,
      deliveryStatus: 'DELIVREE',
    });
  } catch (err) {
    console.error('Notification error:', err);
  }
}

async function addTrackingEvent(params: {
  caseId: number;
  trackingNumber: string;
  actorUserId?: number | null;
  actorLabel: string;
  eventType: string;
  publicLabel: string;
  internalDetail?: string;
  isPublicSafe?: boolean;
}) {
  await db.insert(trackingEvents).values({
    caseId: params.caseId,
    trackingNumber: params.trackingNumber,
    actorUserId: params.actorUserId ?? null,
    actorLabel: params.actorLabel,
    eventType: params.eventType,
    publicLabel: params.publicLabel,
    internalDetail: params.internalDetail ?? '',
    isPublicSafe: params.isPublicSafe ?? true,
  });
}

async function canAccessCase(user: NonNullable<AuthRequest['portalUser']>, caseRow: typeof localContentCases.$inferSelect): Promise<boolean> {
  if (hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'AUDITOR')) return true;
  if (hasRole(user, 'PROVINCIAL_ADMIN')) {
    return user.provinceId === null || caseRow.provinceId === user.provinceId;
  }
  if (hasRole(user, 'INSTRUCTOR_AGENT', 'CONTROLLER_AGENT')) {
    return caseRow.assignedAgentId === user.id || caseRow.assignedAgentId === null;
  }
  if (caseRow.openedByUserId === user.id) return true;

  if (caseRow.institutionId) {
    const [inst] = await db.select({ ownerUserId: institutions.ownerUserId }).from(institutions).where(eq(institutions.id, caseRow.institutionId));
    if (inst && inst.ownerUserId === user.id) return true;
  }
  if (caseRow.companyId) {
    const [comp] = await db.select({ ownerUserId: companies.ownerUserId }).from(companies).where(eq(companies.id, caseRow.companyId));
    if (comp && comp.ownerUserId === user.id) return true;
  }
  return false;
}

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'text/csv',
]);

async function buildDashboardStats(provinceId?: number, sectorId?: number) {
  const compFilters = [];
  const caseFilters = [];
  if (provinceId) {
    compFilters.push(eq(companies.provinceId, provinceId));
    caseFilters.push(eq(localContentCases.provinceId, provinceId));
  }
  if (sectorId) {
    compFilters.push(eq(companies.sectorId, sectorId));
    caseFilters.push(eq(localContentCases.sectorId, sectorId));
  }

  const allCompanies = compFilters.length
    ? await db.select().from(companies).where(and(...compFilters))
    : await db.select().from(companies);

  const allCases = caseFilters.length
    ? await db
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
        .where(and(...caseFilters))
    : await db
        .select({
          caseRow: localContentCases,
          contract: contracts,
          provinceName: provinces.name,
          sectorName: sectors.name,
        })
        .from(localContentCases)
        .innerJoin(contracts, eq(localContentCases.contractId, contracts.id))
        .innerJoin(provinces, eq(localContentCases.provinceId, provinces.id))
        .innerJoin(sectors, eq(localContentCases.sectorId, sectors.id));

  const caseIds = allCases.map((c) => c.caseRow.id);
  const allDecls = caseIds.length
    ? await db.select().from(localContentDeclarations).where(inArray(localContentDeclarations.caseId, caseIds))
    : [];
  const allInspections = caseIds.length
    ? await db.select({ id: inspections.id }).from(inspections).where(inArray(inspections.caseId, caseIds))
    : [];
  const allDecisions = caseIds.length
    ? await db.select({ id: decisions.id }).from(decisions).where(inArray(decisions.caseId, caseIds))
    : [];

  // Latest declaration per case
  const latestDeclByCase = new Map<number, typeof localContentDeclarations.$inferSelect>();
  for (const d of allDecls) {
    const prev = latestDeclByCase.get(d.caseId);
    if (!prev || d.version >= prev.version) latestDeclByCase.set(d.caseId, d);
  }

  const maturityBreakdown = {
    DECLAREE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0, subcontractingUsd: 0 },
    CONTROLEE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0, subcontractingUsd: 0 },
    VALIDEE: { cases: 0, jobs: 0, trainingHours: 0, procurementUsd: 0, subcontractingUsd: 0 },
  };

  let nationalJobs = 0;
  let trainingHours = 0;
  let localSuppliers = 0;
  let localSubcontractors = 0;
  let marchesCount = 0;
  let pppCount = 0;
  let pendingCases = 0;
  let totalProcurementUsd = 0;

  const byProvinceMap = new Map<string, { name: string; cases: number; jobs: number; procurementUsd: number }>();
  const bySectorMap = new Map<string, { name: string; cases: number; jobs: number; procurementUsd: number }>();

  for (const item of allCases) {
    const m = (item.caseRow.dataMaturity as keyof typeof maturityBreakdown) || 'DECLAREE';
    const decl = latestDeclByCase.get(item.caseRow.id);
    if (item.contract.contractType === 'PPP') pppCount += 1;
    else marchesCount += 1;
    if (['OUVERT', 'DECLARATION_SOUMISE', 'EN_INSTRUCTION', 'EN_VERIFICATION', 'COMPLEMENT_REQUIS'].includes(item.caseRow.status)) {
      pendingCases += 1;
    }

    const jobs = decl?.localEmploymentCount ?? 0;
    const th = decl?.trainingHours ?? 0;
    const proc = Number(decl?.localProcurementAmountUsd ?? 0);
    const sub = Number(decl?.subcontractingAmountUsd ?? 0);

    nationalJobs += jobs;
    trainingHours += th;
    localSuppliers += decl?.localSuppliersCount ?? 0;
    localSubcontractors += decl?.localSubcontractorsCount ?? 0;
    totalProcurementUsd += proc;

    const bucket = maturityBreakdown[m] ?? maturityBreakdown.DECLAREE;
    bucket.cases += 1;
    bucket.jobs += jobs;
    bucket.trainingHours += th;
    bucket.procurementUsd += proc;
    bucket.subcontractingUsd += sub;

    const pEntry = byProvinceMap.get(item.provinceName) ?? { name: item.provinceName, cases: 0, jobs: 0, procurementUsd: 0 };
    pEntry.cases += 1;
    pEntry.jobs += jobs;
    pEntry.procurementUsd += proc;
    byProvinceMap.set(item.provinceName, pEntry);

    const sEntry = bySectorMap.get(item.sectorName) ?? { name: item.sectorName, cases: 0, jobs: 0, procurementUsd: 0 };
    sEntry.cases += 1;
    sEntry.jobs += jobs;
    sEntry.procurementUsd += proc;
    bySectorMap.set(item.sectorName, sEntry);
  }

  return {
    kpis: {
      companiesRegistered: allCompanies.length,
      companiesVerified: allCompanies.filter((c) => c.verificationStatus === 'VERIFIEE').length,
      casesTotal: allCases.length,
      marchesPublics: marchesCount,
      contratsPpp: pppCount,
      declarationsCount: allDecls.length,
      nationalJobs,
      trainingHours,
      localSuppliers,
      localSubcontractors,
      totalProcurementUsd,
      inspectionsCount: allInspections.length,
      decisionsCount: allDecisions.length,
      pendingCases,
    },
    maturityBreakdown,
    byProvince: Array.from(byProvinceMap.values()).sort((a, b) => b.cases - a.cases),
    bySector: Array.from(bySectorMap.values()).sort((a, b) => b.procurementUsd - a.procurementUsd),
    hasIllustrativeData: allCases.some((c) => c.caseRow.isIllustrative) || allCompanies.some((c) => c.isIllustrative),
  };
}

// ============================================================
// PUBLIC ENDPOINTS (No confidential data exposed)
// ============================================================

app.get('/api/public/bootstrap', async (_req, res) => {
  try {
    const [provList, secList, pubList, rulesList, dashboard] = await Promise.all([
      db.select().from(provinces).orderBy(provinces.id),
      db.select().from(sectors).orderBy(sectors.name),
      db.select().from(portalPublications).where(eq(portalPublications.isPublished, true)).orderBy(desc(portalPublications.publishedDate)),
      db.select({
        code: regulatoryRules.code,
        title: regulatoryRules.title,
        referenceLaw: regulatoryRules.referenceLaw,
        category: regulatoryRules.category,
        valueText: regulatoryRules.valueText,
        isLegalValidated: regulatoryRules.isLegalValidated,
        validationNote: regulatoryRules.validationNote,
      }).from(regulatoryRules).orderBy(regulatoryRules.id),
      buildDashboardStats(),
    ]);

    res.json({
      provinces: provList,
      sectors: secList,
      publications: pubList,
      regulatoryRules: rulesList,
      stats: dashboard,
    });
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Impossible de charger les référentiels publics.' });
  }
});

app.get('/api/public/dashboard', async (req, res) => {
  try {
    const provinceId = req.query.provinceId ? Number(req.query.provinceId) : undefined;
    const sectorId = req.query.sectorId ? Number(req.query.sectorId) : undefined;
    const stats = await buildDashboardStats(
      provinceId && Number.isFinite(provinceId) ? provinceId : undefined,
      sectorId && Number.isFinite(sectorId) ? sectorId : undefined,
    );
    res.json(stats);
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Erreur lors du calcul des indicateurs.' });
  }
});

app.get('/api/public/registry', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const provinceId = req.query.provinceId ? Number(req.query.provinceId) : null;
    const sectorId = req.query.sectorId ? Number(req.query.sectorId) : null;
    const status = typeof req.query.status === 'string' ? req.query.status : null;

    const filters = [];
    if (q) {
      filters.push(
        or(
          ilike(companies.legalName, `%${q}%`),
          ilike(companies.specialties, `%${q}%`),
          ilike(companies.city, `%${q}%`),
        ),
      );
    }
    if (provinceId && Number.isFinite(provinceId)) filters.push(eq(companies.provinceId, provinceId));
    if (sectorId && Number.isFinite(sectorId)) filters.push(eq(companies.sectorId, sectorId));
    if (status && ['VERIFIEE', 'EN_VERIFICATION', 'SOUMISE'].includes(status)) {
      filters.push(eq(companies.verificationStatus, status));
    }

    // Strict public projection: NO NIF, ID Nat, RCCM or private review notes
    const rows = await db
      .select({
        id: companies.id,
        legalName: companies.legalName,
        legalForm: companies.legalForm,
        city: companies.city,
        provinceId: companies.provinceId,
        provinceName: provinces.name,
        sectorId: companies.sectorId,
        sectorName: sectors.name,
        specialties: companies.specialties,
        employeeCount: companies.employeeCount,
        verificationStatus: companies.verificationStatus,
        isIllustrative: companies.isIllustrative,
      })
      .from(companies)
      .innerJoin(provinces, eq(companies.provinceId, provinces.id))
      .innerJoin(sectors, eq(companies.sectorId, sectors.id))
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(companies.updatedAt))
      .limit(100);

    res.json({ companies: rows });
  } catch (error) {
    console.error('Public registry error:', error);
    res.status(500).json({ error: 'Impossible de charger le registre public.' });
  }
});

app.get('/api/public/opportunities', async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const provinceId = req.query.provinceId ? Number(req.query.provinceId) : null;
    const sectorId = req.query.sectorId ? Number(req.query.sectorId) : null;

    const filters = [eq(opportunities.status, 'PUBLIEE')];
    if (q) filters.push(or(ilike(opportunities.title, `%${q}%`), ilike(opportunities.description, `%${q}%`))!);
    if (provinceId && Number.isFinite(provinceId)) filters.push(eq(opportunities.provinceId, provinceId));
    if (sectorId && Number.isFinite(sectorId)) filters.push(eq(opportunities.sectorId, sectorId));

    const rows = await db
      .select({
        id: opportunities.id,
        reference: opportunities.reference,
        title: opportunities.title,
        sectorId: opportunities.sectorId,
        sectorName: sectors.name,
        provinceId: opportunities.provinceId,
        provinceName: provinces.name,
        issuingAuthority: opportunities.issuingAuthority,
        description: opportunities.description,
        informationDeadline: opportunities.informationDeadline,
        officialSourceNote: opportunities.officialSourceNote,
        isIllustrative: opportunities.isIllustrative,
        createdAt: opportunities.createdAt,
      })
      .from(opportunities)
      .innerJoin(sectors, eq(opportunities.sectorId, sectors.id))
      .innerJoin(provinces, eq(opportunities.provinceId, provinces.id))
      .where(and(...filters))
      .orderBy(desc(opportunities.createdAt));

    res.json({ opportunities: rows });
  } catch (error) {
    console.error('Opportunities error:', error);
    res.status(500).json({ error: 'Impossible de charger les opportunités.' });
  }
});

app.get('/api/public/track/:identifier', async (req, res) => {
  try {
    const raw = String(req.params.identifier ?? '').trim();
    if (!raw || raw.length > 80) {
      res.status(400).json({ error: 'Numéro de suivi invalide.' });
      return;
    }

    const [found] = await db
      .select({
        id: localContentCases.id,
        trackingNumber: localContentCases.trackingNumber,
        publicQrToken: localContentCases.publicQrToken,
        status: localContentCases.status,
        dataMaturity: localContentCases.dataMaturity,
        summaryPublic: localContentCases.summaryPublic,
        isIllustrative: localContentCases.isIllustrative,
        openedAt: localContentCases.openedAt,
        updatedAt: localContentCases.updatedAt,
        provinceName: provinces.name,
        sectorName: sectors.name,
        contractType: contracts.contractType,
      })
      .from(localContentCases)
      .innerJoin(contracts, eq(localContentCases.contractId, contracts.id))
      .innerJoin(provinces, eq(localContentCases.provinceId, provinces.id))
      .innerJoin(sectors, eq(localContentCases.sectorId, sectors.id))
      .where(or(eq(localContentCases.trackingNumber, raw.toUpperCase()), eq(localContentCases.publicQrToken, raw)));

    if (!found) {
      res.status(404).json({ error: 'Aucun dossier ne correspond à cette référence TRACK.' });
      return;
    }

    // Strict public-safe events ONLY (never internal details, user emails, or private financials)
    const events = await db
      .select({
        id: trackingEvents.id,
        eventType: trackingEvents.eventType,
        publicLabel: trackingEvents.publicLabel,
        actorLabel: trackingEvents.actorLabel,
        createdAt: trackingEvents.createdAt,
      })
      .from(trackingEvents)
      .where(and(eq(trackingEvents.caseId, found.id), eq(trackingEvents.isPublicSafe, true)))
      .orderBy(trackingEvents.createdAt);

    const qrDataUrl = await QRCode.toDataURL(`TRACK:${found.publicQrToken}`, {
      width: 220,
      margin: 1,
      color: { dark: '#0F1C2E', light: '#FFFFFF' },
    });

    res.json({
      tracking: {
        trackingNumber: found.trackingNumber,
        status: found.status,
        dataMaturity: found.dataMaturity,
        provinceName: found.provinceName,
        sectorName: found.sectorName,
        contractType: found.contractType,
        summaryPublic: found.summaryPublic,
        isIllustrative: found.isIllustrative,
        openedAt: found.openedAt,
        updatedAt: found.updatedAt,
        events,
        qrDataUrl,
      },
    });
  } catch (error) {
    console.error('Public track error:', error);
    res.status(500).json({ error: 'Erreur lors de la consultation TRACK.' });
  }
});

app.get('/api/public/track-list', async (_req, res) => {
  try {
    const rows = await db
      .select({
        trackingNumber: localContentCases.trackingNumber,
        status: localContentCases.status,
        provinceName: provinces.name,
        contractType: contracts.contractType,
        isIllustrative: localContentCases.isIllustrative,
      })
      .from(localContentCases)
      .innerJoin(provinces, eq(localContentCases.provinceId, provinces.id))
      .innerJoin(contracts, eq(localContentCases.contractId, contracts.id))
      .orderBy(desc(localContentCases.openedAt))
      .limit(10);
    res.json({ samples: rows });
  } catch (error) {
    console.error('Track list error:', error);
    res.status(500).json({ error: 'Erreur de chargement.' });
  }
});

const contactSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(160),
  organization: z.string().max(160).optional().default(''),
  subject: z.string().min(3).max(180),
  message: z.string().min(10).max(2000),
});

app.post('/api/public/contact', async (req, res) => {
  const key = req.ip ?? 'anon';
  if (!checkRateLimit(`contact:${key}`, 10)) {
    res.status(429).json({ error: 'Trop de requêtes. Veuillez patienter une minute.' });
    return;
  }
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez renseigner tous les champs obligatoires correctement.' });
    return;
  }
  try {
    await db.insert(contactMessages).values(parsed.data);
    res.status(201).json({ ok: true, message: 'Votre demande a été enregistrée pour traitement.' });
  } catch (error) {
    console.error('Contact save error:', error);
    res.status(500).json({ error: 'Erreur lors de l’envoi du message.' });
  }
});

// ============================================================
// AUTHENTICATED USER & NOTIFICATIONS
// ============================================================

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.portalUser!;
    const [myCompanies, myInstitutions, unread] = await Promise.all([
      db.select().from(companies).where(eq(companies.ownerUserId, user.id)).orderBy(desc(companies.createdAt)),
      db.select().from(institutions).where(eq(institutions.ownerUserId, user.id)).orderBy(desc(institutions.createdAt)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(eq(notifications.userId, user.id), eq(notifications.isRead, false))),
    ]);

    res.json({
      user,
      companies: myCompanies,
      institutions: myInstitutions,
      unreadNotifications: unread[0]?.count ?? 0,
    });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Erreur de récupération du profil.' });
  }
});

const profilePatchSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(40).optional(),
  preferredLocale: z.enum(['fr', 'ln', 'sw', 'lua', 'kg']).optional(),
});

app.patch('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  const parsed = profilePatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de profil invalides.' });
    return;
  }
  try {
    const [updated] = await db
      .update(users)
      .set(parsed.data)
      .where(eq(users.id, req.portalUser!.id))
      .returning();
    res.json({ user: updated });
  } catch (error) {
    console.error('Profile patch error:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le profil.' });
  }
});

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.portalUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Notifications fetch error:', error);
    res.status(500).json({ error: 'Impossible de charger les notifications.' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, req.portalUser!.id)));
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, req.portalUser!.id));
  res.json({ ok: true });
});

// ============================================================
// COMPANIES SPACE (Registre national des entreprises)
// ============================================================

app.get('/api/companies', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.portalUser!;
    const staff = isStaffRole(user);
    const cond = !staff
      ? eq(companies.ownerUserId, user.id)
      : !hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'AUDITOR') &&
          hasRole(user, 'PROVINCIAL_ADMIN') &&
          user.provinceId
        ? eq(companies.provinceId, user.provinceId)
        : undefined;
    const rows = await db
      .select({
        company: companies,
        provinceName: provinces.name,
        sectorName: sectors.name,
      })
      .from(companies)
      .innerJoin(provinces, eq(companies.provinceId, provinces.id))
      .innerJoin(sectors, eq(companies.sectorId, sectors.id))
      .where(cond)
      .orderBy(desc(companies.updatedAt));

    res.json({
      companies: rows.map((r) => ({ ...r.company, provinceName: r.provinceName, sectorName: r.sectorName })),
    });
  } catch (error) {
    console.error('List companies error:', error);
    res.status(500).json({ error: 'Impossible de charger les entreprises.' });
  }
});

const companyCreateSchema = z.object({
  legalName: z.string().min(2).max(200),
  tradeName: z.string().max(160).optional().default(''),
  legalForm: z.string().min(2).max(40),
  rccm: z.string().min(3).max(80),
  idNat: z.string().min(3).max(80),
  nif: z.string().min(3).max(80),
  address: z.string().min(4).max(240),
  city: z.string().min(2).max(100),
  provinceId: z.coerce.number().int().positive(),
  sectorId: z.coerce.number().int().positive(),
  specialties: z.string().max(600).optional().default(''),
  employeeCount: z.coerce.number().int().min(0).max(500000).default(0),
  congoleseSharePct: z.coerce.number().min(0).max(100).default(0),
  technicalCapacity: z.string().max(1000).optional().default(''),
  equipmentSummary: z.string().max(1000).optional().default(''),
  referencesSummary: z.string().max(1000).optional().default(''),
  legalRepName: z.string().max(160).optional().default(''),
  legalRepTitle: z.string().max(120).optional().default(''),
  productionCapacity: z.string().max(600).optional().default(''),
  productsServices: z.string().max(800).optional().default(''),
});

app.post('/api/companies', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const parsed = companyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informations entreprise invalides ou incomplètes.' });
    return;
  }
  try {
    const user = req.portalUser!;
    const [org] = await db
      .insert(organizations)
      .values({
        name: parsed.data.legalName,
        orgType: 'COMPANY',
        provinceId: parsed.data.provinceId,
        email: user.email,
      })
      .returning();

    const [created] = await db
      .insert(companies)
      .values({
        ...parsed.data,
        congoleseSharePct: parsed.data.congoleseSharePct.toFixed(2),
        organizationId: org.id,
        ownerUserId: user.id,
        verificationStatus: 'SOUMISE', // Never auto-verified!
        isIllustrative: false,
      })
      .returning();

    if (!user.roles.includes('COMPANY_USER') && !isStaffRole(user)) {
      const [compRole] = await db.select().from(roles).where(eq(roles.code, 'COMPANY_USER'));
      if (compRole) {
        await db.insert(userRoles).values({ userId: user.id, roleId: compRole.id }).onConflictDoNothing();
      }
    }

    await notifyUser({
      userId: user.id,
      title: 'Dossier entreprise soumis',
      message: `Votre inscription pour « ${created.legalName} » a été enregistrée. Elle demeure soumise à vérification et ne constitue pas une certification.`,
    });

    await writeAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'COMPANY_REGISTERED',
      entityType: 'companies',
      entityId: created.id,
      metadata: { legalName: created.legalName, provinceId: created.provinceId },
    });

    res.status(201).json({ company: created });
  } catch (error) {
    console.error('Create company error:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer l’entreprise.' });
  }
});

const companyVerifySchema = z.object({
  verificationStatus: z.enum(['EN_VERIFICATION', 'COMPLEMENT_REQUIS', 'VERIFIEE', 'REJETEE']),
  verificationNote: z.string().min(3).max(1000),
});

app.patch(
  '/api/companies/:id/verify',
  requireAuth,
  requireAnyRole(['PROVINCIAL_ADMIN', 'INSTRUCTOR_AGENT', 'CONTROLLER_AGENT', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'ARMP_ADMIN', 'SUPER_ADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const parsed = companyVerifySchema.safeParse(req.body);
    if (!Number.isFinite(id) || !parsed.success) {
      res.status(400).json({ error: 'Paramètres de vérification invalides.' });
      return;
    }
    try {
      const user = req.portalUser!;
      const [existingComp] = await db.select({ provinceId: companies.provinceId }).from(companies).where(eq(companies.id, id));
      if (!existingComp) {
        res.status(404).json({ error: 'Entreprise introuvable.' });
        return;
      }
      if (
        !hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'INSTRUCTOR_AGENT', 'CONTROLLER_AGENT') &&
        hasRole(user, 'PROVINCIAL_ADMIN') &&
        user.provinceId &&
        existingComp.provinceId !== user.provinceId
      ) {
        res.status(403).json({ error: 'Cette entreprise ne relève pas de votre province d’affectation.' });
        return;
      }
      const [updated] = await db
        .update(companies)
        .set({
          verificationStatus: parsed.data.verificationStatus,
          verificationNote: parsed.data.verificationNote,
          verifiedByUserId: user.id,
          verifiedAt: parsed.data.verificationStatus === 'VERIFIEE' ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(companies.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Entreprise introuvable.' });
        return;
      }

      await notifyUser({
        userId: updated.ownerUserId,
        title: 'Mise à jour de vérification entreprise',
        message: `Statut de « ${updated.legalName} » : ${parsed.data.verificationStatus}. Motif : ${parsed.data.verificationNote}`,
      });

      await writeAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: `COMPANY_${parsed.data.verificationStatus}`,
        entityType: 'companies',
        entityId: id,
        metadata: { note: parsed.data.verificationNote },
      });

      res.json({ company: updated });
    } catch (error) {
      console.error('Verify company error:', error);
      res.status(500).json({ error: 'Erreur lors de la vérification.' });
    }
  },
);

// ============================================================
// INSTITUTIONS SPACE
// ============================================================

app.get('/api/institutions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.portalUser!;
    const staff = isStaffRole(user);
    const rows = await db
      .select({
        institution: institutions,
        provinceName: provinces.name,
      })
      .from(institutions)
      .innerJoin(provinces, eq(institutions.provinceId, provinces.id))
      .where(staff ? undefined : eq(institutions.ownerUserId, user.id))
      .orderBy(desc(institutions.updatedAt));

    res.json({
      institutions: rows.map((r) => ({ ...r.institution, provinceName: r.provinceName })),
    });
  } catch (error) {
    console.error('List institutions error:', error);
    res.status(500).json({ error: 'Impossible de charger les institutions.' });
  }
});

const institutionCreateSchema = z.object({
  name: z.string().min(3).max(200),
  acronym: z.string().max(40).optional().default(''),
  authorityType: z.enum(['MINISTERE', 'ETABLISSEMENT_PUBLIC', 'ENTREPRISE_PUBLIQUE', 'PROVINCE', 'ETD']),
  sigmapRefCode: z.string().max(60).optional().default(''),
  provinceId: z.coerce.number().int().positive(),
  address: z.string().min(4).max(240),
  representativeName: z.string().min(2).max(160),
  representativeTitle: z.string().max(120).optional().default(''),
  representativeEmail: z.string().email().max(160),
  representativePhone: z.string().max(40).optional().default(''),
});

app.post('/api/institutions', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const parsed = institutionCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Informations institution invalides.' });
    return;
  }
  try {
    const user = req.portalUser!;
    const [org] = await db
      .insert(organizations)
      .values({
        name: parsed.data.name,
        orgType: 'INSTITUTION',
        provinceId: parsed.data.provinceId,
        email: parsed.data.representativeEmail,
      })
      .returning();

    const [created] = await db
      .insert(institutions)
      .values({
        ...parsed.data,
        organizationId: org.id,
        ownerUserId: user.id,
        verificationStatus: 'SOUMISE',
        isIllustrative: false,
      })
      .returning();

    if (!user.roles.includes('INSTITUTION_USER') && !isStaffRole(user)) {
      const [instRole] = await db.select().from(roles).where(eq(roles.code, 'INSTITUTION_USER'));
      if (instRole) {
        await db.insert(userRoles).values({ userId: user.id, roleId: instRole.id }).onConflictDoNothing();
      }
    }

    await notifyUser({
      userId: user.id,
      title: 'Inscription institution enregistrée',
      message: `L’autorité contractante « ${created.name} » a été enregistrée. Vous pouvez désormais ouvrir des dossiers de contenu local par contrat.`,
    });

    await writeAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'INSTITUTION_REGISTERED',
      entityType: 'institutions',
      entityId: created.id,
    });

    res.status(201).json({ institution: created });
  } catch (error) {
    console.error('Create institution error:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer l’institution.' });
  }
});

// ============================================================
// LOCAL CONTENT CASES, DECLARATIONS & WORKFLOW
// ============================================================

app.get('/api/cases', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.portalUser!;
    const staff = isStaffRole(user);

    let allowedInstIds: number[] = [];
    let allowedCompIds: number[] = [];
    if (!staff) {
      const [myInsts, myComps] = await Promise.all([
        db.select({ id: institutions.id }).from(institutions).where(eq(institutions.ownerUserId, user.id)),
        db.select({ id: companies.id }).from(companies).where(eq(companies.ownerUserId, user.id)),
      ]);
      allowedInstIds = myInsts.map((i) => i.id);
      allowedCompIds = myComps.map((c) => c.id);
    }

    const scopeFilters = [];
    if (!staff) {
      const ownConds = [eq(localContentCases.openedByUserId, user.id)];
      if (allowedInstIds.length) ownConds.push(inArray(localContentCases.institutionId, allowedInstIds));
      if (allowedCompIds.length) ownConds.push(inArray(localContentCases.companyId, allowedCompIds));
      scopeFilters.push(or(...ownConds));
    } else if (
      !hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'AUDITOR') &&
      hasRole(user, 'PROVINCIAL_ADMIN') &&
      user.provinceId
    ) {
      scopeFilters.push(eq(localContentCases.provinceId, user.provinceId));
    } else if (
      !hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'AUDITOR', 'PROVINCIAL_ADMIN') &&
      hasRole(user, 'INSTRUCTOR_AGENT', 'CONTROLLER_AGENT')
    ) {
      scopeFilters.push(or(eq(localContentCases.assignedAgentId, user.id), sql`${localContentCases.assignedAgentId} IS NULL`));
    }

    const rows = await db
      .select({
        caseRow: localContentCases,
        contract: contracts,
        provinceName: provinces.name,
        sectorName: sectors.name,
        institutionName: institutions.name,
      })
      .from(localContentCases)
      .innerJoin(contracts, eq(localContentCases.contractId, contracts.id))
      .innerJoin(provinces, eq(localContentCases.provinceId, provinces.id))
      .innerJoin(sectors, eq(localContentCases.sectorId, sectors.id))
      .innerJoin(institutions, eq(localContentCases.institutionId, institutions.id))
      .where(scopeFilters.length ? and(...scopeFilters) : undefined)
      .orderBy(desc(localContentCases.updatedAt));

    res.json({
      cases: rows.map((r) => ({
        ...r.caseRow,
        contractReference: r.contract.reference,
        contractTitle: r.contract.title,
        contractType: r.contract.contractType,
        holderName: r.contract.holderName,
        estimatedValueUsd: r.contract.estimatedValueUsd,
        provinceName: r.provinceName,
        sectorName: r.sectorName,
        institutionName: r.institutionName,
      })),
    });
  } catch (error) {
    console.error('List cases error:', error);
    res.status(500).json({ error: 'Impossible de charger les dossiers.' });
  }
});

app.get('/api/cases/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Identifiant de dossier invalide.' });
    return;
  }
  try {
    const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
    if (!caseRow) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const allowed = await canAccessCase(req.portalUser!, caseRow);
    if (!allowed) {
      res.status(403).json({ error: 'Accès refusé à ce dossier.' });
      return;
    }

    const [
      contractRow,
      instRow,
      provRow,
      secRow,
      declRows,
      commitRows,
      supRows,
      subRows,
      empRows,
      trainRows,
      docRows,
      reviewRows,
      inspRows,
      decRows,
      certRows,
      trackRows,
    ] = await Promise.all([
      db.select().from(contracts).where(eq(contracts.id, caseRow.contractId)),
      db.select().from(institutions).where(eq(institutions.id, caseRow.institutionId)),
      db.select().from(provinces).where(eq(provinces.id, caseRow.provinceId)),
      db.select().from(sectors).where(eq(sectors.id, caseRow.sectorId)),
      db.select().from(localContentDeclarations).where(eq(localContentDeclarations.caseId, id)).orderBy(desc(localContentDeclarations.version)),
      db.select().from(localContentCommitments).where(eq(localContentCommitments.caseId, id)).orderBy(desc(localContentCommitments.createdAt)),
      db.select().from(suppliers).where(eq(suppliers.caseId, id)),
      db.select().from(subcontractors).where(eq(subcontractors.caseId, id)),
      db.select().from(employees).where(eq(employees.caseId, id)),
      db.select().from(trainingPrograms).where(eq(trainingPrograms.caseId, id)),
      db.select({
        id: evidenceDocuments.id,
        documentType: evidenceDocuments.documentType,
        fileName: evidenceDocuments.fileName,
        mimeType: evidenceDocuments.mimeType,
        fileSizeBytes: evidenceDocuments.fileSizeBytes,
        sha256Hash: evidenceDocuments.sha256Hash,
        verificationStatus: evidenceDocuments.verificationStatus,
        createdAt: evidenceDocuments.createdAt,
      }).from(evidenceDocuments).where(eq(evidenceDocuments.caseId, id)).orderBy(desc(evidenceDocuments.createdAt)),
      db.select({
        id: reviews.id,
        reviewType: reviews.reviewType,
        body: reviews.body,
        isResolved: reviews.isResolved,
        createdAt: reviews.createdAt,
        reviewerName: users.fullName,
        reviewerEmail: users.email,
      }).from(reviews).innerJoin(users, eq(reviews.reviewerUserId, users.id)).where(eq(reviews.caseId, id)).orderBy(desc(reviews.createdAt)),
      db.select({
        id: inspections.id,
        reportNumber: inspections.reportNumber,
        inspectionDate: inspections.inspectionDate,
        mode: inspections.mode,
        findings: inspections.findings,
        conclusion: inspections.conclusion,
        createdAt: inspections.createdAt,
        controllerName: users.fullName,
      }).from(inspections).innerJoin(users, eq(inspections.controllerUserId, users.id)).where(eq(inspections.caseId, id)).orderBy(desc(inspections.createdAt)),
      db.select({
        id: decisions.id,
        decisionType: decisions.decisionType,
        rationale: decisions.rationale,
        legalNotice: decisions.legalNotice,
        decidedAt: decisions.decidedAt,
        decidedByName: users.fullName,
      }).from(decisions).innerJoin(users, eq(decisions.decidedByUserId, users.id)).where(eq(decisions.caseId, id)).orderBy(desc(decisions.decidedAt)),
      db.select().from(certifications).where(eq(certifications.caseId, id)).orderBy(desc(certifications.issuedAt)),
      db.select().from(trackingEvents).where(eq(trackingEvents.caseId, id)).orderBy(trackingEvents.createdAt),
    ]);

    const qrDataUrl = await QRCode.toDataURL(`TRACK:${caseRow.publicQrToken}`, {
      width: 200,
      margin: 1,
      color: { dark: '#0F1C2E', light: '#FFFFFF' },
    });

    res.json({
      dossier: {
        ...caseRow,
        contract: contractRow[0],
        institution: instRow[0],
        provinceName: provRow[0]?.name ?? '',
        sectorName: secRow[0]?.name ?? '',
        declarations: declRows,
        commitments: commitRows,
        suppliers: supRows,
        subcontractors: subRows,
        employees: empRows,
        trainingPrograms: trainRows,
        documents: docRows,
        reviews: reviewRows,
        inspections: inspRows,
        decisions: decRows,
        certifications: certRows,
        trackingEvents: trackRows,
        qrDataUrl,
      },
    });
  } catch (error) {
    console.error('Get case error:', error);
    res.status(500).json({ error: 'Impossible de charger ce dossier.' });
  }
});

const openCaseSchema = z.object({
  institutionId: z.coerce.number().int().positive(),
  contractReference: z.string().min(3).max(80),
  contractTitle: z.string().min(4).max(240),
  contractType: z.enum(['MARCHE_PUBLIC', 'PPP']),
  holderCompanyId: z.coerce.number().int().positive().optional().nullable(),
  holderName: z.string().min(2).max(200),
  provinceId: z.coerce.number().int().positive(),
  sectorId: z.coerce.number().int().positive(),
  estimatedValueUsd: z.coerce.number().min(0).default(0),
  startDate: z.string().max(20).optional().default(''),
  endDate: z.string().max(20).optional().default(''),
  summaryPublic: z.string().max(400).optional().default(''),
});

app.post('/api/cases', requireAuth, async (req: AuthRequest, res) => {
  const user = req.portalUser!;
  if (isAuditorOnly(user)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const parsed = openCaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données d’ouverture de dossier invalides.' });
    return;
  }

  try {
    const [inst] = await db.select().from(institutions).where(eq(institutions.id, parsed.data.institutionId));
    if (!inst) {
      res.status(404).json({ error: 'Institution introuvable.' });
      return;
    }
    if (inst.ownerUserId !== user.id && !hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'PROVINCIAL_ADMIN')) {
      res.status(403).json({ error: 'Vous ne pouvez ouvrir un dossier que pour votre propre institution.' });
      return;
    }

    const [prov] = await db.select().from(provinces).where(eq(provinces.id, parsed.data.provinceId));
    const provCode = prov?.code ?? 'RDC';
    const year = new Date().getFullYear();
    const [{ count: existingCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(localContentCases)
      .where(eq(localContentCases.provinceId, parsed.data.provinceId));
    let seqCandidate = existingCount + 1;
    let trackingNumber = `ARMP-CL-${year}-${provCode}-${String(seqCandidate).padStart(6, '0')}`;
    const [dupTrack] = await db
      .select({ id: localContentCases.id })
      .from(localContentCases)
      .where(eq(localContentCases.trackingNumber, trackingNumber));
    if (dupTrack) {
      trackingNumber = `ARMP-CL-${year}-${provCode}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    }
    const publicQrToken = `qr-${crypto.randomBytes(10).toString('hex')}`;

    const [ctr] = await db
      .insert(contracts)
      .values({
        reference: parsed.data.contractReference,
        title: parsed.data.contractTitle,
        contractType: parsed.data.contractType,
        institutionId: inst.id,
        holderCompanyId: parsed.data.holderCompanyId ?? null,
        holderName: parsed.data.holderName,
        provinceId: parsed.data.provinceId,
        sectorId: parsed.data.sectorId,
        estimatedValueUsd: parsed.data.estimatedValueUsd.toFixed(2),
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        isIllustrative: false,
      })
      .returning();

    const [lc] = await db
      .insert(localContentCases)
      .values({
        trackingNumber,
        publicQrToken,
        contractId: ctr.id,
        institutionId: inst.id,
        companyId: parsed.data.holderCompanyId ?? null,
        provinceId: parsed.data.provinceId,
        sectorId: parsed.data.sectorId,
        openedByUserId: user.id,
        status: 'OUVERT',
        dataMaturity: 'DECLAREE',
        summaryPublic: parsed.data.summaryPublic || `Dossier de contenu local suivi (${provCode}).`,
        isIllustrative: false,
      })
      .returning();

    await addTrackingEvent({
      caseId: lc.id,
      trackingNumber,
      actorUserId: user.id,
      actorLabel: inst.acronym || inst.name,
      eventType: 'OUVERTURE',
      publicLabel: 'Ouverture officielle du dossier de contenu local',
      internalDetail: `Contrat ${ctr.reference}`,
      isPublicSafe: true,
    });

    await writeAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'CASE_OPENED',
      entityType: 'local_content_cases',
      entityId: lc.id,
      metadata: { trackingNumber, contractReference: ctr.reference },
    });

    res.status(201).json({ case: lc, contract: ctr });
  } catch (error) {
    console.error('Open case error:', error);
    res.status(500).json({ error: 'Impossible d’ouvrir le dossier (référence de contrat peut-être déjà existante).' });
  }
});

const declarationSchema = z.object({
  localEmploymentCount: z.coerce.number().int().min(0).default(0),
  nationalManagementCount: z.coerce.number().int().min(0).default(0),
  trainingBeneficiaries: z.coerce.number().int().min(0).default(0),
  trainingHours: z.coerce.number().int().min(0).default(0),
  localProcurementAmountUsd: z.coerce.number().min(0).default(0),
  subcontractingAmountUsd: z.coerce.number().min(0).default(0),
  localSuppliersCount: z.coerce.number().int().min(0).default(0),
  localSubcontractorsCount: z.coerce.number().int().min(0).default(0),
  congoleseParticipationPct: z.coerce.number().min(0).max(100).default(0),
  localPurchasesDetail: z.string().max(1500).optional().default(''),
  skillsTransferSummary: z.string().max(1500).optional().default(''),
  observations: z.string().max(1500).optional().default(''),
  isDraft: z.boolean().optional().default(false),
});

app.post('/api/cases/:id/declarations', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const id = Number(req.params.id);
  const parsed = declarationSchema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Données de déclaration invalides.' });
    return;
  }
  try {
    const user = req.portalUser!;
    const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
    if (!caseRow) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const allowed = await canAccessCase(user, caseRow);
    if (!allowed) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }

    const existing = await db
      .select({ version: localContentDeclarations.version })
      .from(localContentDeclarations)
      .where(eq(localContentDeclarations.caseId, id))
      .orderBy(desc(localContentDeclarations.version))
      .limit(1);

    const nextVersion = (existing[0]?.version ?? 0) + 1;
    const isDraft = Boolean(parsed.data.isDraft);
    const year = new Date().getFullYear();
    const receiptNumber = isDraft ? '' : `ARMP-REC-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const [decl] = await db
      .insert(localContentDeclarations)
      .values({
        caseId: id,
        version: nextVersion,
        submittedByUserId: user.id,
        dataMaturity: 'DECLAREE',
        localEmploymentCount: parsed.data.localEmploymentCount,
        nationalManagementCount: parsed.data.nationalManagementCount,
        trainingBeneficiaries: parsed.data.trainingBeneficiaries,
        trainingHours: parsed.data.trainingHours,
        localProcurementAmountUsd: parsed.data.localProcurementAmountUsd.toFixed(2),
        subcontractingAmountUsd: parsed.data.subcontractingAmountUsd.toFixed(2),
        localSuppliersCount: parsed.data.localSuppliersCount,
        localSubcontractorsCount: parsed.data.localSubcontractorsCount,
        congoleseParticipationPct: parsed.data.congoleseParticipationPct.toFixed(2),
        localPurchasesDetail: parsed.data.localPurchasesDetail,
        skillsTransferSummary: parsed.data.skillsTransferSummary,
        observations: parsed.data.observations,
        receiptNumber,
        isDraft,
        status: isDraft ? 'BROUILLON' : 'SOUMISE',
      })
      .returning();

    let receipt = null;
    if (isDraft) {
      if (['OUVERT', 'DECLARATION_EN_PREPARATION'].includes(caseRow.status)) {
        await db
          .update(localContentCases)
          .set({ status: 'DECLARATION_EN_PREPARATION', updatedAt: new Date() })
          .where(eq(localContentCases.id, id));
      }
      await writeAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: 'DECLARATION_DRAFT_SAVED',
        entityType: 'local_content_declarations',
        entityId: decl.id,
        metadata: { caseId: id, version: nextVersion },
      });
    } else {
      const [inst] = await db.select({ name: institutions.name }).from(institutions).where(eq(institutions.id, caseRow.institutionId));
      const sigPayload = `${receiptNumber}|${caseRow.trackingNumber}|${decl.id}|${nextVersion}|${user.email}|${new Date().toISOString()}`;
      const sha256Signature = crypto.createHash('sha256').update(sigPayload).digest('hex');

      const [createdReceipt] = await db
        .insert(declarationReceipts)
        .values({
          receiptNumber,
          caseId: id,
          declarationId: decl.id,
          trackingNumber: caseRow.trackingNumber,
          issuedToName: user.fullName || user.email,
          institutionName: inst?.name ?? 'Institution déclarante',
          sha256Signature,
        })
        .returning();
      receipt = createdReceipt;

      await db
        .update(localContentCases)
        .set({ status: 'DECLARATION_SOUMISE', dataMaturity: 'DECLAREE', updatedAt: new Date() })
        .where(eq(localContentCases.id, id));

      await addTrackingEvent({
        caseId: id,
        trackingNumber: caseRow.trackingNumber,
        actorUserId: user.id,
        actorLabel: 'Autorité déclarante',
        eventType: 'DECLARATION',
        publicLabel: `Dépôt officiel de la déclaration de contenu local (version ${nextVersion})`,
        internalDetail: `Accusé ${receiptNumber}`,
        isPublicSafe: true,
      });

      await notifyUser({
        userId: caseRow.assignedAgentId,
        caseId: id,
        title: 'Nouvelle déclaration soumise',
        message: `Le dossier ${caseRow.trackingNumber} a reçu la déclaration v${nextVersion} (accusé ${receiptNumber}).`,
      });

      await writeAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        action: 'DECLARATION_SUBMITTED',
        entityType: 'local_content_declarations',
        entityId: decl.id,
        metadata: { caseId: id, version: nextVersion, receiptNumber },
      });
    }

    res.status(201).json({ declaration: decl, receipt });
  } catch (error) {
    console.error('Submit declaration error:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer la déclaration.' });
  }
});

// Add commitment, supplier, subcontractor, training
app.post('/api/cases/:id/commitments', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const id = Number(req.params.id);
  const schema = z.object({
    category: z.enum(['EMPLOI_NATIONAL', 'FORMATION', 'APPROVISIONNEMENT', 'SOUS_TRAITANCE', 'TRANSFERT_COMPETENCES']),
    description: z.string().min(4).max(600),
    targetValue: z.string().min(1).max(60),
    unit: z.string().max(40).default(''),
    dueDate: z.string().max(20).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Engagement invalide.' });
    return;
  }
  const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
  if (!caseRow || !(await canAccessCase(req.portalUser!, caseRow))) {
    res.status(403).json({ error: 'Accès refusé.' });
    return;
  }
  const [row] = await db.insert(localContentCommitments).values({ caseId: id, ...parsed.data }).returning();
  res.status(201).json({ commitment: row });
});

app.post('/api/cases/:id/suppliers', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const id = Number(req.params.id);
  const schema = z.object({
    supplierName: z.string().min(2).max(180),
    supplyCategory: z.string().min(2).max(160),
    amountUsd: z.coerce.number().min(0).default(0),
    provinceId: z.coerce.number().int().positive().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Fournisseur invalide.' });
    return;
  }
  const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
  if (!caseRow || !(await canAccessCase(req.portalUser!, caseRow))) {
    res.status(403).json({ error: 'Accès refusé.' });
    return;
  }
  const [row] = await db
    .insert(suppliers)
    .values({
      caseId: id,
      supplierName: parsed.data.supplierName,
      supplyCategory: parsed.data.supplyCategory,
      amountUsd: parsed.data.amountUsd.toFixed(2),
      provinceId: parsed.data.provinceId ?? caseRow.provinceId,
      sectorId: caseRow.sectorId,
    })
    .returning();
  res.status(201).json({ supplier: row });
});

app.post('/api/cases/:id/subcontractors', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const id = Number(req.params.id);
  const schema = z.object({
    subcontractorName: z.string().min(2).max(180),
    scopeOfWork: z.string().min(2).max(240),
    amountUsd: z.coerce.number().min(0).default(0),
    provinceId: z.coerce.number().int().positive().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Sous-traitant invalide.' });
    return;
  }
  const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
  if (!caseRow || !(await canAccessCase(req.portalUser!, caseRow))) {
    res.status(403).json({ error: 'Accès refusé.' });
    return;
  }
  const [row] = await db
    .insert(subcontractors)
    .values({
      caseId: id,
      subcontractorName: parsed.data.subcontractorName,
      scopeOfWork: parsed.data.scopeOfWork,
      amountUsd: parsed.data.amountUsd.toFixed(2),
      provinceId: parsed.data.provinceId ?? caseRow.provinceId,
    })
    .returning();
  res.status(201).json({ subcontractor: row });
});

app.post('/api/cases/:id/training', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const id = Number(req.params.id);
  const schema = z.object({
    title: z.string().min(3).max(200),
    domain: z.string().min(2).max(160),
    beneficiariesCount: z.coerce.number().int().min(1).max(10000),
    durationHours: z.coerce.number().int().min(1).max(10000),
    providerName: z.string().max(160).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Programme de formation invalide.' });
    return;
  }
  const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
  if (!caseRow || !(await canAccessCase(req.portalUser!, caseRow))) {
    res.status(403).json({ error: 'Accès refusé.' });
    return;
  }
  const [row] = await db.insert(trainingPrograms).values({ caseId: id, ...parsed.data }).returning();
  res.status(201).json({ training: row });
});

// Evidence upload (strict MIME allowlist, size cap, SHA-256)
const uploadDocSchema = z.object({
  documentType: z.enum([
    'RCCM',
    'ID_NAT',
    'NIF',
    'JUSTIFICATIF_EMPLOI',
    'FACTURE_LOCALE',
    'CONTRAT_SOUS_TRAITANCE',
    'ATTESTATION_FORMATION',
    'RAPPORT',
  ]),
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(3).max(100),
  contentBase64: z.string().min(4).max(2_200_000),
});

app.post('/api/cases/:id/documents', requireAuth, async (req: AuthRequest, res) => {
  if (isAuditorOnly(req.portalUser)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const id = Number(req.params.id);
  const parsed = uploadDocSchema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Pièce justificative invalide ou trop volumineuse (max 1,5 Mo).' });
    return;
  }
  if (!ALLOWED_DOC_MIMES.has(parsed.data.mimeType)) {
    res.status(400).json({ error: 'Format non autorisé. Formats acceptés : PDF, PNG, JPEG, TXT, CSV.' });
    return;
  }
  const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
  if (!caseRow || !(await canAccessCase(req.portalUser!, caseRow))) {
    res.status(403).json({ error: 'Accès refusé.' });
    return;
  }

  const safeName = path.basename(parsed.data.fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const buf = Buffer.from(parsed.data.contentBase64, 'base64');
  if (buf.byteLength > 1_572_864) {
    res.status(400).json({ error: 'Fichier trop volumineux (max 1,5 Mo).' });
    return;
  }
  const sha256Hash = crypto.createHash('sha256').update(buf).digest('hex');

  const [doc] = await db
    .insert(evidenceDocuments)
    .values({
      caseId: id,
      uploadedByUserId: req.portalUser!.id,
      documentType: parsed.data.documentType,
      fileName: safeName,
      mimeType: parsed.data.mimeType,
      fileSizeBytes: buf.byteLength,
      sha256Hash,
      contentBase64: parsed.data.contentBase64,
    })
    .returning({
      id: evidenceDocuments.id,
      documentType: evidenceDocuments.documentType,
      fileName: evidenceDocuments.fileName,
      mimeType: evidenceDocuments.mimeType,
      fileSizeBytes: evidenceDocuments.fileSizeBytes,
      sha256Hash: evidenceDocuments.sha256Hash,
      verificationStatus: evidenceDocuments.verificationStatus,
      createdAt: evidenceDocuments.createdAt,
    });

  await addTrackingEvent({
    caseId: id,
    trackingNumber: caseRow.trackingNumber,
    actorUserId: req.portalUser!.id,
    actorLabel: 'Acteur du dossier',
    eventType: 'DOCUMENT',
    publicLabel: `Dépôt d’une pièce justificative (${parsed.data.documentType})`,
    isPublicSafe: true,
  });

  res.status(201).json({ document: doc });
});

app.get('/api/documents/:id/download', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const [doc] = await db.select().from(evidenceDocuments).where(eq(evidenceDocuments.id, id));
  if (!doc) {
    res.status(404).json({ error: 'Document introuvable.' });
    return;
  }
  if (doc.caseId) {
    const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, doc.caseId));
    if (!caseRow || !(await canAccessCase(req.portalUser!, caseRow))) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
  }
  const buffer = Buffer.from(doc.contentBase64 ?? '', 'base64');
  res.setHeader('Content-Type', ALLOWED_DOC_MIMES.has(doc.mimeType) ? doc.mimeType : 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${path.basename(doc.fileName)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
});

// Instruction / Observation / Complement Request / Institution Reply
app.post('/api/cases/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    reviewType: z.enum(['INSTRUCTION', 'OBSERVATION', 'COMPLEMENT_REQUIS', 'RECOMMANDATION', 'REPONSE_INSTITUTION']),
    body: z.string().min(4).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Observation invalide.' });
    return;
  }
  const user = req.portalUser!;
  if (isAuditorOnly(user)) {
    res.status(403).json({ error: 'Compte auditeur en lecture seule.' });
    return;
  }
  const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
  if (!caseRow || !(await canAccessCase(user, caseRow))) {
    res.status(403).json({ error: 'Accès refusé.' });
    return;
  }
  if (parsed.data.reviewType !== 'REPONSE_INSTITUTION' && !isStaffRole(user)) {
    res.status(403).json({ error: 'Seuls les agents habilités peuvent émettre une instruction ou demande de complément.' });
    return;
  }

  const [rev] = await db
    .insert(reviews)
    .values({
      caseId: id,
      reviewerUserId: user.id,
      reviewType: parsed.data.reviewType,
      body: parsed.data.body,
    })
    .returning();

  let newStatus = caseRow.status;
  let newMaturity = caseRow.dataMaturity;
  if (parsed.data.reviewType === 'COMPLEMENT_REQUIS') {
    newStatus = 'COMPLEMENT_REQUIS';
    newMaturity = 'CONTROLEE';
  } else if (parsed.data.reviewType === 'INSTRUCTION' && ['OUVERT', 'DECLARATION_SOUMISE'].includes(caseRow.status)) {
    newStatus = 'EN_INSTRUCTION';
  } else if (parsed.data.reviewType === 'RECOMMANDATION') {
    newStatus = 'RAPPORT_TRANSMIS';
    newMaturity = 'CONTROLEE';
  } else if (parsed.data.reviewType === 'REPONSE_INSTITUTION' && caseRow.status === 'COMPLEMENT_REQUIS') {
    newStatus = 'EN_VERIFICATION';
  }

  await db
    .update(localContentCases)
    .set({ status: newStatus, dataMaturity: newMaturity, updatedAt: new Date() })
    .where(eq(localContentCases.id, id));

  await addTrackingEvent({
    caseId: id,
    trackingNumber: caseRow.trackingNumber,
    actorUserId: user.id,
    actorLabel: parsed.data.reviewType === 'REPONSE_INSTITUTION' ? 'Institution contractante' : 'Service d’instruction ARMP',
    eventType: parsed.data.reviewType,
    publicLabel:
      parsed.data.reviewType === 'COMPLEMENT_REQUIS'
        ? 'Demande de complément transmise'
        : parsed.data.reviewType === 'REPONSE_INSTITUTION'
        ? 'Réponse déposée par l’institution'
        : parsed.data.reviewType === 'RECOMMANDATION'
        ? 'Rapport d’instruction transmis à l’autorité compétente'
        : 'Étape d’instruction enregistrée',
    internalDetail: parsed.data.body,
    isPublicSafe: true,
  });

  await notifyUser({
    userId: parsed.data.reviewType === 'REPONSE_INSTITUTION' ? caseRow.assignedAgentId : caseRow.openedByUserId,
    caseId: id,
    title: parsed.data.reviewType === 'COMPLEMENT_REQUIS' ? 'Complément requis sur un dossier' : 'Nouvelle note sur votre dossier',
    message: `Dossier ${caseRow.trackingNumber} — ${parsed.data.reviewType}.`,
  });

  res.status(201).json({ review: rev, status: newStatus });
});

// Control / Inspection report
app.post(
  '/api/cases/:id/inspections',
  requireAuth,
  requireAnyRole(['PROVINCIAL_ADMIN', 'CONTROLLER_AGENT', 'INSTRUCTOR_AGENT', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'ARMP_ADMIN', 'SUPER_ADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      inspectionDate: z.string().min(4).max(20),
      mode: z.enum(['DOCUMENTAIRE', 'SUR_SITE', 'MIXTE']),
      findings: z.string().min(10).max(3000),
      conclusion: z.string().min(5).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isFinite(id) || !parsed.success) {
      res.status(400).json({ error: 'Rapport de contrôle invalide.' });
      return;
    }
    const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
    if (!caseRow) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const reportNumber = `INSP-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const [insp] = await db
      .insert(inspections)
      .values({
        caseId: id,
        controllerUserId: req.portalUser!.id,
        reportNumber,
        ...parsed.data,
      })
      .returning();

    await db
      .update(localContentCases)
      .set({ status: 'RAPPORT_TRANSMIS', dataMaturity: 'CONTROLEE', updatedAt: new Date() })
      .where(eq(localContentCases.id, id));

    await addTrackingEvent({
      caseId: id,
      trackingNumber: caseRow.trackingNumber,
      actorUserId: req.portalUser!.id,
      actorLabel: 'Contrôle ARMP',
      eventType: 'CONTROLE',
      publicLabel: `Rapport de contrôle (${parsed.data.mode}) transmis`,
      internalDetail: reportNumber,
      isPublicSafe: true,
    });

    await writeAudit({
      actorUserId: req.portalUser!.id,
      actorEmail: req.portalUser!.email,
      action: 'INSPECTION_RECORDED',
      entityType: 'inspections',
      entityId: insp.id,
      metadata: { caseId: id, reportNumber },
    });

    res.status(201).json({ inspection: insp });
  },
);

// Assign agent (Admin only)
app.post(
  '/api/cases/:id/assign',
  requireAuth,
  requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']),
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const agentUserId = Number(req.body?.agentUserId);
    if (!Number.isFinite(id) || !Number.isFinite(agentUserId)) {
      res.status(400).json({ error: 'Paramètres d’affectation invalides.' });
      return;
    }
    const [updated] = await db
      .update(localContentCases)
      .set({ assignedAgentId: agentUserId, status: 'EN_INSTRUCTION', updatedAt: new Date() })
      .where(eq(localContentCases.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    await notifyUser({
      userId: agentUserId,
      caseId: id,
      title: 'Dossier affecté',
      message: `Le dossier ${updated.trackingNumber} vous a été affecté pour instruction.`,
    });
    await writeAudit({
      actorUserId: req.portalUser!.id,
      actorEmail: req.portalUser!.email,
      action: 'CASE_ASSIGNED',
      entityType: 'local_content_cases',
      entityId: id,
      metadata: { assignedAgentId: agentUserId },
    });
    res.json({ case: updated });
  },
);

// Authorized Decision (Strictly VALIDATION_AUTHORITY / DECISION_AUTHORITY / ARMP_ADMIN / SUPER_ADMIN — instructors & auditors CANNOT decide!)
app.post(
  '/api/cases/:id/decisions',
  requireAuth,
  requireAnyRole(['VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'ARMP_ADMIN', 'SUPER_ADMIN']),
  async (req: AuthRequest, res) => {
    if (!isDecisionRole(req.portalUser)) {
      res.status(403).json({ error: 'Seule une autorité habilitée peut rendre une décision.' });
      return;
    }
    const id = Number(req.params.id);
    const schema = z.object({
      decisionType: z.enum(['CONFORME', 'CONFORME_AVEC_RESERVES', 'NON_CONFORME', 'COMPLEMENT_REQUIS', 'CLOTURE', 'ARCHIVAGE']),
      rationale: z.string().min(8).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!Number.isFinite(id) || !parsed.success) {
      res.status(400).json({ error: 'Décision invalide.' });
      return;
    }
    const [caseRow] = await db.select().from(localContentCases).where(eq(localContentCases.id, id));
    if (!caseRow) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }

    const [dec] = await db
      .insert(decisions)
      .values({
        caseId: id,
        decidedByUserId: req.portalUser!.id,
        decisionType: parsed.data.decisionType,
        rationale: parsed.data.rationale,
      })
      .returning();

    const statusMap: Record<string, string> = {
      CONFORME: 'DECIDE_CONFORME',
      CONFORME_AVEC_RESERVES: 'DECIDE_RESERVE',
      NON_CONFORME: 'DECIDE_NON_CONFORME',
      COMPLEMENT_REQUIS: 'COMPLEMENT_REQUIS',
      CLOTURE: 'CLOTURE',
      ARCHIVAGE: 'ARCHIVE',
    };
    const nextStatus = statusMap[parsed.data.decisionType] ?? caseRow.status;
    const isValidated = ['CONFORME', 'CONFORME_AVEC_RESERVES', 'NON_CONFORME', 'CLOTURE', 'ARCHIVAGE'].includes(parsed.data.decisionType);

    await db
      .update(localContentCases)
      .set({
        status: nextStatus,
        dataMaturity: isValidated ? 'VALIDEE' : 'CONTROLEE',
        closedAt: ['CLOTURE', 'ARCHIVAGE'].includes(parsed.data.decisionType) ? new Date() : caseRow.closedAt,
        updatedAt: new Date(),
      })
      .where(eq(localContentCases.id, id));

    if (isValidated) {
      await db
        .update(localContentDeclarations)
        .set({ dataMaturity: 'VALIDEE', status: 'VALIDEE' })
        .where(eq(localContentDeclarations.caseId, id));
    }

    await addTrackingEvent({
      caseId: id,
      trackingNumber: caseRow.trackingNumber,
      actorUserId: req.portalUser!.id,
      actorLabel: 'Autorité habilitée ARMP',
      eventType: 'DECISION',
      publicLabel: `Décision enregistrée : ${parsed.data.decisionType.replaceAll('_', ' ').toLowerCase()}`,
      internalDetail: parsed.data.rationale,
      isPublicSafe: true,
    });

    await notifyUser({
      userId: caseRow.openedByUserId,
      caseId: id,
      title: 'Décision rendue sur votre dossier',
      message: `Le dossier ${caseRow.trackingNumber} a reçu une décision : ${parsed.data.decisionType}.`,
    });

    await writeAudit({
      actorUserId: req.portalUser!.id,
      actorEmail: req.portalUser!.email,
      action: 'DECISION_RECORDED',
      entityType: 'decisions',
      entityId: dec.id,
      metadata: { caseId: id, decisionType: parsed.data.decisionType },
    });

    res.status(201).json({ decision: dec, status: nextStatus });
  },
);

// Certification (NO automatic certification; requires prior CONFORME or CONFORME_AVEC_RESERVES decision)
app.post(
  '/api/cases/:id/certifications',
  requireAuth,
  requireAnyRole(['VALIDATION_AUTHORITY', 'DECISION_AUTHORITY', 'ARMP_ADMIN', 'SUPER_ADMIN']),
  async (req: AuthRequest, res) => {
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
    if (!['DECIDE_CONFORME', 'DECIDE_RESERVE'].includes(caseRow.status)) {
      res.status(409).json({
        error: 'Aucune certification automatique : une décision conforme (ou avec réserves) doit précéder l’émission.',
      });
      return;
    }
    const certificateNumber = `CERT-CL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const [cert] = await db
      .insert(certifications)
      .values({
        caseId: id,
        certificateNumber,
        issuedByUserId: req.portalUser!.id,
        status: 'PROVISOIRE',
        expiresAt: String(req.body?.expiresAt ?? ''),
      })
      .returning();

    await addTrackingEvent({
      caseId: id,
      trackingNumber: caseRow.trackingNumber,
      actorUserId: req.portalUser!.id,
      actorLabel: 'Autorité habilitée ARMP',
      eventType: 'CERTIFICATION',
      publicLabel: 'Certification provisoire enregistrée (sous réserve de validation juridique)',
      isPublicSafe: true,
    });

    await writeAudit({
      actorUserId: req.portalUser!.id,
      actorEmail: req.portalUser!.email,
      action: 'CERTIFICATION_ISSUED',
      entityType: 'certifications',
      entityId: cert.id,
      metadata: { certificateNumber, caseId: id },
    });

    res.status(201).json({ certification: cert });
  },
);

// ============================================================
// ADMINISTRATION ARMP
// ============================================================

app.get('/api/admin/overview', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'AUDITOR']), async (_req, res) => {
  try {
    const [userList, roleList, userRoleRows, rulesList, auditList, msgList, instList, oppList] = await Promise.all([
      db.select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        provinceId: users.provinceId,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      }).from(users).orderBy(desc(users.createdAt)),
      db.select().from(roles).orderBy(roles.id),
      db.select({ userId: userRoles.userId, roleCode: roles.code }).from(userRoles).innerJoin(roles, eq(userRoles.roleId, roles.id)),
      db.select().from(regulatoryRules).orderBy(regulatoryRules.id),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80),
      db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(50),
      db.select({ institution: institutions, provinceName: provinces.name }).from(institutions).innerJoin(provinces, eq(institutions.provinceId, provinces.id)).orderBy(desc(institutions.createdAt)),
      db.select({ opp: opportunities, provinceName: provinces.name, sectorName: sectors.name }).from(opportunities).innerJoin(provinces, eq(opportunities.provinceId, provinces.id)).innerJoin(sectors, eq(opportunities.sectorId, sectors.id)).orderBy(desc(opportunities.createdAt)),
    ]);

    const rolesByUser = new Map<number, string[]>();
    for (const ur of userRoleRows) {
      const list = rolesByUser.get(ur.userId) ?? [];
      list.push(ur.roleCode);
      rolesByUser.set(ur.userId, list);
    }

    res.json({
      users: userList.map((u) => ({ ...u, roles: rolesByUser.get(u.id) ?? [] })),
      roles: roleList,
      rules: rulesList,
      auditLogs: auditList,
      contactMessages: msgList,
      institutions: instList.map((r) => ({ ...r.institution, provinceName: r.provinceName })),
      opportunities: oppList.map((r) => ({ ...r.opp, provinceName: r.provinceName, sectorName: r.sectorName })),
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({ error: 'Impossible de charger la vue d’administration.' });
  }
});

app.post('/api/admin/users/:id/roles', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const userId = Number(req.params.id);
  const schema = z.object({
    roleCodes: z.array(z.string()).min(1),
    provinceId: z.coerce.number().int().positive().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(userId) || !parsed.success) {
    res.status(400).json({ error: 'Rôles invalides.' });
    return;
  }
  const [targetUser] = await db.select().from(users).where(eq(users.id, userId));
  if (!targetUser) {
    res.status(404).json({ error: 'Utilisateur introuvable.' });
    return;
  }
  const callerIsSuper = hasRole(req.portalUser, 'SUPER_ADMIN');
  const nextRoles = new Set(parsed.data.roleCodes);

  // Protect bootstrap owner Super Admin account from demotion
  if (isBootstrapSuperAdminEmail(targetUser.email)) {
    nextRoles.add('SUPER_ADMIN');
    nextRoles.add('ARMP_ADMIN');
  }
  // Only a SUPER_ADMIN can grant or revoke SUPER_ADMIN privileges
  if (!callerIsSuper) {
    const currentRoles = await db
      .select({ code: roles.code })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, userId));
    const hadSuper = currentRoles.some((r) => r.code === 'SUPER_ADMIN');
    if (hadSuper || nextRoles.has('SUPER_ADMIN')) {
      res.status(403).json({ error: 'Seul un Super Administrateur peut gérer le rôle SUPER_ADMIN.' });
      return;
    }
  }

  const allRoles = await db.select().from(roles);
  const validRoleIds = allRoles.filter((r) => nextRoles.has(r.code)).map((r) => r.id);
  if (validRoleIds.length === 0) {
    res.status(400).json({ error: 'Aucun rôle valide fourni.' });
    return;
  }
  await db.delete(userRoles).where(eq(userRoles.userId, userId));
  for (const rId of validRoleIds) {
    await db.insert(userRoles).values({ userId, roleId: rId }).onConflictDoNothing();
  }
  if (parsed.data.provinceId !== undefined) {
    await db.update(users).set({ provinceId: parsed.data.provinceId }).where(eq(users.id, userId));
  }
  await writeAudit({
    actorUserId: req.portalUser!.id,
    actorEmail: req.portalUser!.email,
    action: 'USER_ROLES_UPDATED',
    entityType: 'users',
    entityId: userId,
    metadata: { roleCodes: Array.from(nextRoles), provinceId: parsed.data.provinceId ?? null },
  });
  res.json({ ok: true });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireAnyRole(['SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const userId = Number(req.params.id);
  const parsed = z.object({ isActive: z.boolean() }).safeParse(req.body);
  if (!Number.isFinite(userId) || !parsed.success) {
    res.status(400).json({ error: 'Paramètres invalides.' });
    return;
  }
  const [targetUser] = await db.select().from(users).where(eq(users.id, userId));
  if (!targetUser) {
    res.status(404).json({ error: 'Utilisateur introuvable.' });
    return;
  }
  if (isBootstrapSuperAdminEmail(targetUser.email) && !parsed.data.isActive) {
    res.status(403).json({ error: 'Le compte Super Administrateur principal ne peut pas être désactivé.' });
    return;
  }
  if (targetUser.id === req.portalUser!.id && !parsed.data.isActive) {
    res.status(403).json({ error: 'Vous ne pouvez pas désactiver votre propre compte actif.' });
    return;
  }
  await db.update(users).set({ isActive: parsed.data.isActive }).where(eq(users.id, userId));
  await writeAudit({
    actorUserId: req.portalUser!.id,
    actorEmail: req.portalUser!.email,
    action: parsed.data.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'users',
    entityId: userId,
  });
  res.json({ ok: true });
});

app.patch('/api/admin/institutions/:id/verify', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '');
  if (!Number.isFinite(id) || !['VERIFIEE', 'COMPLEMENT_REQUIS', 'REJETEE'].includes(status)) {
    res.status(400).json({ error: 'Statut invalide.' });
    return;
  }
  const [updated] = await db.update(institutions).set({ verificationStatus: status, updatedAt: new Date() }).where(eq(institutions.id, id)).returning();
  await writeAudit({
    actorUserId: req.portalUser!.id,
    actorEmail: req.portalUser!.email,
    action: `INSTITUTION_${status}`,
    entityType: 'institutions',
    entityId: id,
  });
  res.json({ institution: updated });
});

app.patch('/api/admin/rules/:id', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    valueText: z.string().min(2).max(500),
    isLegalValidated: z.boolean(),
    validationNote: z.string().min(2).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!Number.isFinite(id) || !parsed.success) {
    res.status(400).json({ error: 'Règle invalide.' });
    return;
  }
  const [updated] = await db
    .update(regulatoryRules)
    .set({ ...parsed.data, updatedByUserId: req.portalUser!.id, updatedAt: new Date() })
    .where(eq(regulatoryRules.id, id))
    .returning();
  await writeAudit({
    actorUserId: req.portalUser!.id,
    actorEmail: req.portalUser!.email,
    action: 'REGULATORY_RULE_UPDATED',
    entityType: 'regulatory_rules',
    entityId: id,
    metadata: { isLegalValidated: parsed.data.isLegalValidated },
  });
  res.json({ rule: updated });
});

app.post('/api/admin/opportunities', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const schema = z.object({
    reference: z.string().min(3).max(60),
    title: z.string().min(4).max(200),
    sectorId: z.coerce.number().int().positive(),
    provinceId: z.coerce.number().int().positive(),
    issuingAuthority: z.string().min(2).max(160),
    description: z.string().min(10).max(1500),
    informationDeadline: z.string().max(20).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Opportunité invalide.' });
    return;
  }
  const [created] = await db.insert(opportunities).values({ ...parsed.data, isIllustrative: false }).returning();
  res.status(201).json({ opportunity: created });
});

app.post('/api/admin/publications', requireAuth, requireAnyRole(['ARMP_ADMIN', 'SUPER_ADMIN']), async (req: AuthRequest, res) => {
  const schema = z.object({
    kind: z.enum(['ACTUALITE', 'COMMUNIQUE', 'TEXTE_REGLEMENTAIRE', 'GUIDE', 'FAQ', 'VIDEO_SPOT']),
    title: z.string().min(4).max(200),
    summary: z.string().min(5).max(400),
    content: z.string().min(10).max(3000),
    referenceCode: z.string().max(60).optional().default(''),
    publishedDate: z.string().min(4).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Publication invalide.' });
    return;
  }
  const [created] = await db
    .insert(portalPublications)
    .values({ ...parsed.data, mediaLabel: parsed.data.kind, isIllustrative: false, isPublished: true })
    .returning();
  res.status(201).json({ publication: created });
});

// Mount additive modernization routes (photothèque, carrousel, catalogue, dashboard-v2, curation imports, receipts)
registerModernizationRoutes(app);

// Explicit JSON 404 for unknown /api/* routes (prevents returning HTML SPA fallback on API paths)
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Point de terminaison introuvable.' });
});

// Safe global error handler (never leaks stack traces, SQL queries, or secrets)
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled API error:', err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Une erreur interne est survenue.' });
});

// ============================================================
// VITE MIDDLEWARE (DEV) & STATIC SERVING (PROD)
// ============================================================

async function startServer() {
  const port = Number(process.env['PORT'] ?? 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { dotfiles: 'deny', index: 'index.html', maxAge: '1h' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ARMP Local Content portal server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server start error:', err);
  process.exit(1);
});
