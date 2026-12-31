import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, roles, userRoles, rolePermissions, permissions } from '../db/schema.ts';

export interface PortalUserContext {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  organizationId: number | null;
  provinceId: number | null;
  preferredLocale: string;
  roles: string[];
  permissions: string[];
  isActive: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  portalUser?: PortalUserContext;
}

// Initial bootstrap admin email (owner of this institutional deployment workspace)
const BOOTSTRAP_ADMIN_EMAILS = new Set(
  [
    'danielikau85@gmail.com',
    ...(process.env['ARMP_BOOTSTRAP_ADMIN_EMAILS'] ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  ].map((s) => s.toLowerCase()),
);

export async function syncAndLoadUser(decoded: DecodedIdToken): Promise<PortalUserContext> {
  const email = (decoded.email ?? '').toLowerCase();
  const fullName = decoded.name ?? email.split('@')[0] ?? 'Utilisateur';

  const [userRow] = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      fullName,
      lastLoginAt: new Date(),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        lastLoginAt: new Date(),
      },
    })
    .returning();

  // Assign default role if none exists
  let existingRoles = await db
    .select({ code: roles.code, id: roles.id })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userRow.id));

  if (existingRoles.length === 0) {
    const defaultRoleCode = BOOTSTRAP_ADMIN_EMAILS.has(email) ? 'ARMP_ADMIN' : 'PUBLIC_USER';
    const [targetRole] = await db.select().from(roles).where(eq(roles.code, defaultRoleCode));
    if (targetRole) {
      await db
        .insert(userRoles)
        .values({ userId: userRow.id, roleId: targetRole.id })
        .onConflictDoNothing();
      existingRoles = [{ code: targetRole.code, id: targetRole.id }];
    }
  } else if (BOOTSTRAP_ADMIN_EMAILS.has(email) && !existingRoles.some((r) => r.code === 'ARMP_ADMIN')) {
    const [adminRole] = await db.select().from(roles).where(eq(roles.code, 'ARMP_ADMIN'));
    if (adminRole) {
      await db
        .insert(userRoles)
        .values({ userId: userRow.id, roleId: adminRole.id })
        .onConflictDoNothing();
      existingRoles.push({ code: adminRole.code, id: adminRole.id });
    }
  }

  const roleCodes = existingRoles.map((r) => r.code);
  const permSet = new Set<string>();
  for (const r of existingRoles) {
    const perms = await db
      .select({ code: permissions.code })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, r.id));
    for (const p of perms) permSet.add(p.code);
  }

  return {
    id: userRow.id,
    uid: userRow.uid,
    email: userRow.email,
    fullName: userRow.fullName,
    organizationId: userRow.organizationId,
    provinceId: userRow.provinceId,
    preferredLocale: userRow.preferredLocale,
    roles: roleCodes,
    permissions: Array.from(permSet),
    isActive: userRow.isActive,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification requise : jeton manquant.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentification requise : jeton vide.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    const portalUser = await syncAndLoadUser(decoded);
    if (!portalUser.isActive) {
      res.status(403).json({ error: 'Compte désactivé. Contactez l’administration ARMP.' });
      return;
    }
    req.portalUser = portalUser;
    next();
  } catch (error) {
    console.error('Auth verification error:', error);
    res.status(401).json({ error: 'Session invalide ou expirée.' });
  }
};

export function requireAnyRole(allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const user = req.portalUser;
    if (!user) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    const ok = user.roles.some((r) => allowedRoles.includes(r));
    if (!ok) {
      res.status(403).json({ error: 'Accès refusé : habilitations insuffisantes.' });
      return;
    }
    next();
  };
}

export function hasRole(user: PortalUserContext | undefined, ...codes: string[]): boolean {
  if (!user) return false;
  return user.roles.some((r) => codes.includes(r));
}

export function isStaffRole(user: PortalUserContext | undefined): boolean {
  return hasRole(
    user,
    'ARMP_ADMIN',
    'SUPER_ADMIN',
    'PROVINCIAL_ADMIN',
    'VALIDATION_AUTHORITY',
    'DECISION_AUTHORITY',
    'INSTRUCTOR_AGENT',
    'CONTROLLER_AGENT',
    'AUDITOR',
  );
}

export function isDecisionRole(user: PortalUserContext | undefined): boolean {
  return hasRole(user, 'ARMP_ADMIN', 'SUPER_ADMIN', 'VALIDATION_AUTHORITY', 'DECISION_AUTHORITY');
}

export function isAuditorOnly(user: PortalUserContext | undefined): boolean {
  if (!user) return false;
  return (
    user.roles.includes('AUDITOR') &&
    !hasRole(
      user,
      'ARMP_ADMIN',
      'SUPER_ADMIN',
      'PROVINCIAL_ADMIN',
      'VALIDATION_AUTHORITY',
      'DECISION_AUTHORITY',
      'INSTRUCTOR_AGENT',
      'CONTROLLER_AGENT',
    )
  );
}
