import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, sha256 } from './db.ts';
import type { AccountStatus, UserRole } from '../src/shared/validation.ts';

export interface AuthenticatedUser {
  id: number;
  institutionalId: string;
  username: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  contactNumber: string;
  avatarUrl: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  sessionId?: number;
}

export const SESSION_COOKIE_NAME = 'mdc_cgms_session';

export function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

export function setSessionCookie(
  req: Request,
  res: Response,
  rawToken: string,
  expiresAtDate: Date
): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Expires=${expiresAtDate.toUTCString()}`,
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createSession(
  userId: number,
  rememberMe: boolean,
  ipAddress: string,
  userAgent: string
): { rawToken: string; expiresAt: Date } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const hours = Number(process.env.SESSION_TTL_HOURS || 24);
  const days = Number(process.env.REMEMBER_ME_TTL_DAYS || 14);
  const ttlMs = rememberMe ? days * 24 * 60 * 60 * 1000 : hours * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, remember_me, expires_at, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, tokenHash, rememberMe ? 1 : 0, expiresAt.toISOString(), ipAddress, userAgent);

  return { rawToken, expiresAt };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function extractSessionToken(req: Request): {
  token: string | null;
  viaCookie: boolean;
} {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

export function verifyCsrfForCookieMutation(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'MDC-CGMS-Client') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const { token, viaCookie } = extractSessionToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
      code: 'UNAUTHENTICATED',
    });
    return;
  }

  if (viaCookie && !verifyCsrfForCookieMutation(req)) {
    res.status(403).json({
      error: 'Request origin check failed.',
      code: 'CSRF_CHECK_FAILED',
    });
    return;
  }

  const tokenHash = sha256(token);
  const row = db
    .prepare(
      `SELECT
         s.id AS session_id,
         s.expires_at,
         s.revoked_at,
         u.id,
         u.institutional_id,
         u.username,
         u.email,
         u.role,
         u.status,
         u.email_verified,
         u.first_name,
         u.middle_name,
         u.last_name,
         u.date_of_birth,
         u.gender,
         u.contact_number,
         u.avatar_url
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        session_id: number;
        expires_at: string;
        revoked_at: string | null;
        id: number;
        institutional_id: string;
        username: string;
        email: string;
        role: UserRole;
        status: AccountStatus;
        email_verified: number;
        first_name: string;
        middle_name: string;
        last_name: string;
        date_of_birth: string;
        gender: string;
        contact_number: string;
        avatar_url: string;
      }
    | undefined;

  if (!row || row.revoked_at) {
    res.status(401).json({
      error: 'Your session is invalid or has been signed out.',
      code: 'SESSION_INVALID',
    });
    return;
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE id = ?").run(row.session_id);
    clearSessionCookie(req, res);
    res.status(401).json({
      error: 'Your session has expired. Please sign in again.',
      code: 'SESSION_EXPIRED',
    });
    return;
  }

  if (row.status !== 'approved') {
    res.status(403).json({
      error: `Account access is currently ${row.status}.`,
      code: 'ACCOUNT_NOT_APPROVED',
      accountStatus: row.status,
    });
    return;
  }

  req.sessionId = row.session_id;
  req.user = {
    id: row.id,
    institutionalId: row.institutional_id,
    username: row.username,
    email: row.email,
    role: row.role,
    status: row.status,
    emailVerified: Boolean(row.email_verified),
    firstName: row.first_name,
    middleName: row.middle_name || '',
    lastName: row.last_name,
    dateOfBirth: row.date_of_birth || '',
    gender: row.gender || 'Prefer not to say',
    contactNumber: row.contact_number || '',
    avatarUrl: row.avatar_url || '',
  };

  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required', code: 'UNAUTHENTICATED' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: 'You do not have permission to access this resource.',
        code: 'FORBIDDEN',
      });
      return;
    }
    next();
  };
}

export function logAudit(params: {
  actorUserId: number | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string | number;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): void {
  db.prepare(
    `INSERT INTO audit_logs (actor_user_id, actor_role, action, target_type, target_id, details_json, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.actorUserId,
    params.actorRole,
    params.action,
    params.targetType,
    String(params.targetId ?? ''),
    JSON.stringify(params.details ?? {}),
    params.ipAddress ?? ''
  );
}

export function logLoginAttempt(params: {
  userId: number | null;
  identifierAttempted: string;
  portalType: 'admin' | 'registrar' | 'faculty' | 'student' | 'shared';
  success: boolean;
  failureReason?: string;
  ipAddress: string;
  userAgent: string;
}): void {
  db.prepare(
    `INSERT INTO login_history (user_id, identifier_attempted, portal_type, success, failure_reason, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.userId,
    params.identifierAttempted,
    params.portalType,
    params.success ? 1 : 0,
    params.failureReason ?? '',
    params.ipAddress,
    params.userAgent
  );
}

export function createNotification(
  userId: number,
  title: string,
  message: string,
  type = 'info',
  link = ''
): void {
  db.prepare(
    `INSERT INTO notifications (user_id, title, message, type, link)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, title, message, type, link);
}
