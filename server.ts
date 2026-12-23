import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import {
  buildFirestoreCommitWrite,
  evaluateInactivityMilestonesServer,
  evaluateInviteGenerateAuthorization,
  evaluateManagementMutationAuthorization,
  evaluateOwnerAccountDeletionEligibility,
  evaluatePlatformAdminAction,
  evaluateResidenceRegistrationEligibility,
  isBootstrapAdminEmailServer,
  type FirestoreCommitWrite,
  type FirestoreRestValue,
  type ServerCallerAuthority,
} from './src/lib/serverAccessLogic.ts';
import type { AccountType, MembershipStatus, StaffRole, VerificationStatus } from './src/types/kaalink.ts';

dotenv.config();

const ROOT_DIR = import.meta.dirname || process.cwd();
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3000);
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(DIST_DIR, 'index.html')));
const INVITE_SECRET = process.env.INVITE_CODE_SECRET || crypto.randomBytes(32).toString('hex');

const firebaseConfigPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  projectId: string;
  firestoreDatabaseId?: string;
};
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIRESTORE_DOC_PREFIX = `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
const FIRESTORE_DOC_BASE = `https://firestore.googleapis.com/v1/${FIRESTORE_DOC_PREFIX}`;

// Cache Google public X.509 certificates for verifying Firebase Auth ID tokens (no IAM needed)
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase token verification certificates.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: now + Math.max(60_000, ttlMs) };
  return certs;
}

interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified: boolean;
  rawToken: string;
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<VerifiedFirebaseToken | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;

    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const valid = verifier.verify(cert, Buffer.from(parts[2], 'base64url'));
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      rawToken: token,
    };
  } catch {
    return null;
  }
}

function decodeFirestoreValue(value: FirestoreRestValue | undefined): unknown {
  if (!value) return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) {
    return (value.arrayValue.values || []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in value) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value.mapValue.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function firestoreGetDoc(
  docPath: string,
  bearerToken: string
): Promise<Record<string, unknown> | null> {
  try {
    const resp = await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, FirestoreRestValue> };
    if (!json.fields) return null;
    const decoded: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(json.fields)) {
      decoded[key] = decodeFirestoreValue(val);
    }
    return decoded;
  } catch {
    return null;
  }
}

async function firestoreListDocs(
  collectionName: string,
  bearerToken: string,
  pageSize = 100
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  try {
    const resp = await fetch(`${FIRESTORE_DOC_BASE}/${collectionName}?pageSize=${pageSize}`, {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      documents?: Array<{ name: string; fields?: Record<string, FirestoreRestValue> }>;
    };
    return (json.documents || []).map((docItem) => {
      const id = docItem.name.split('/').pop() || '';
      const data: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(docItem.fields || {})) {
        data[key] = decodeFirestoreValue(val);
      }
      return { id, data };
    });
  } catch {
    return [];
  }
}

async function firestoreQueryByField(
  collectionName: string,
  fieldPath: string,
  value: string,
  bearerToken: string,
  limitCount = 50
): Promise<Array<{ id: string; data: Record<string, unknown> }> | null> {
  try {
    const resp = await fetch(`${FIRESTORE_DOC_BASE}:runQuery`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collectionName }],
          where: {
            fieldFilter: {
              field: { fieldPath },
              op: 'EQUAL',
              value: { stringValue: value },
            },
          },
          limit: limitCount,
        },
      }),
    });
    if (!resp.ok) return null;
    const rows = (await resp.json()) as Array<{
      document?: { name: string; fields?: Record<string, FirestoreRestValue> };
    }>;
    const out: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const row of rows) {
      if (!row.document) continue;
      const id = row.document.name.split('/').pop() || '';
      const data: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(row.document.fields || {})) {
        data[key] = decodeFirestoreValue(val);
      }
      out.push({ id, data });
    }
    return out;
  } catch {
    return null;
  }
}

async function firestoreCommitWrites(
  writes: FirestoreCommitWrite[],
  bearerToken: string
): Promise<boolean> {
  if (writes.length === 0) return true;
  try {
    const resp = await fetch(`${FIRESTORE_DOC_BASE}:commit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ writes }),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      console.error(`Firestore REST commit failed (${resp.status}):`, detail.slice(0, 300));
    }
    return resp.ok;
  } catch (err) {
    console.error('Firestore REST commit error:', err instanceof Error ? err.message : String(err));
    return false;
  }
}

async function resolveCallerAuthority(
  verifiedUser: VerifiedFirebaseToken,
  targetResidenceId?: string
): Promise<{
  caller: ServerCallerAuthority;
  isBootstrapAdmin: boolean;
  residenceOperational: boolean;
}> {
  const [userDoc, adminDoc, staffDoc, residenceDoc] = await Promise.all([
    firestoreGetDoc(`users/${verifiedUser.uid}`, verifiedUser.rawToken),
    firestoreGetDoc(`platformAdmins/${verifiedUser.uid}`, verifiedUser.rawToken),
    targetResidenceId
      ? firestoreGetDoc(`staff/${targetResidenceId}_${verifiedUser.uid}`, verifiedUser.rawToken)
      : Promise.resolve(null),
    targetResidenceId
      ? firestoreGetDoc(`residences/${targetResidenceId}`, verifiedUser.rawToken)
      : Promise.resolve(null),
  ]);

  const accountStatus =
    userDoc?.accountStatus === 'suspended'
      ? 'suspended'
      : userDoc?.accountStatus === 'deleted'
      ? 'deleted'
      : 'active';
  const accountType = typeof userDoc?.accountType === 'string' ? (userDoc.accountType as AccountType) : undefined;
  const membershipStatus =
    typeof userDoc?.membershipStatus === 'string'
      ? (userDoc.membershipStatus as MembershipStatus)
      : undefined;

  const bootstrapAllowlist =
    process.env.PLATFORM_ADMIN_EMAILS && process.env.PLATFORM_ADMIN_EMAILS.trim().length > 0
      ? process.env.PLATFORM_ADMIN_EMAILS
      : 'likamcaleb@gmail.com';
  const isBootstrapAdmin = isBootstrapAdminEmailServer(verifiedUser.email, bootstrapAllowlist);
  const hasActiveAdminDoc = Boolean(adminDoc && adminDoc.active !== false);

  const staffAssignments: ServerCallerAuthority['staffAssignments'] = [];
  if (targetResidenceId && staffDoc && typeof staffDoc.role === 'string') {
    staffAssignments.push({
      residenceId: targetResidenceId,
      role: staffDoc.role as StaffRole,
      active: staffDoc.active === true,
    });
  } else if (targetResidenceId && residenceDoc && residenceDoc.ownerUid === verifiedUser.uid) {
    staffAssignments.push({
      residenceId: targetResidenceId,
      role: 'residence_owner',
      active: true,
    });
  }

  const residenceOperational = Boolean(
    residenceDoc &&
      residenceDoc.active === true &&
      (!residenceDoc.verificationStatus || residenceDoc.verificationStatus === 'approved') &&
      (!residenceDoc.operatingStatus || residenceDoc.operatingStatus === 'active')
  );

  return {
    caller: {
      uid: verifiedUser.uid,
      emailVerified: verifiedUser.emailVerified,
      isPlatformAdmin: Boolean(verifiedUser.emailVerified && accountStatus === 'active' && (isBootstrapAdmin || hasActiveAdminDoc)),
      accountStatus,
      accountType,
      membershipStatus,
      staffAssignments,
    },
    isBootstrapAdmin: Boolean(verifiedUser.emailVerified && isBootstrapAdmin),
    residenceOperational,
  };
}

// In-memory rate-limit window per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucketKey: string, maxRequests = 30): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function computeInviteChecksum(prefix: string, rand: string, residenceId: string): string {
  return crypto
    .createHmac('sha256', INVITE_SECRET)
    .update(`${prefix}:${rand}:${residenceId}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
}

function verifySignedInviteChecksum(code: string, residenceId?: string): boolean {
  const match = /^(KAA-[A-Z0-9]{1,8})-([A-F0-9]{4})([A-F0-9]{4})$/.exec(code);
  if (!match || !residenceId) return false;
  const [, prefix, rand, checksum] = match;
  const expected = computeInviteChecksum(prefix, rand, residenceId);
  return crypto.timingSafeEqual(Buffer.from(checksum), Buffer.from(expected));
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kaalink', timestamp: new Date().toISOString() });
  });

  // Trusted session verification endpoint (never leaks admin allowlist to frontend bundle)
  app.get('/api/auth/session', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser) {
      return res.status(401).json({ ok: false, error: 'Valid Firebase authentication token required.' });
    }
    const { caller, isBootstrapAdmin } = await resolveCallerAuthority(verifiedUser);
    return res.json({
      ok: true,
      uid: verifiedUser.uid,
      emailVerified: verifiedUser.emailVerified,
      isPlatformAdmin: caller.isPlatformAdmin,
      isBootstrapAdmin,
      accountStatus: caller.accountStatus,
    });
  });

  // Backend invitation code validation + Firestore REST verification + expiry/limit/operational guard
  app.post('/api/invitations/verify', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`verify:${clientIp}`, 25)) {
      return res.status(429).json({
        ok: false,
        error: 'Too many invitation verification attempts. Please wait one minute.',
      });
    }

    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return res.status(401).json({
        ok: false,
        error: 'Verified Firebase authentication is required to verify invitation codes.',
      });
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const normalizedCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const residenceId = typeof req.body?.residenceId === 'string' ? req.body.residenceId.trim() : undefined;

    if (normalizedCode.length < 4 || normalizedCode.length > 32 || !/^[A-Z0-9-]+$/.test(normalizedCode)) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid invitation code format. Expected uppercase letters, numbers, and hyphens (4–32 characters).',
      });
    }

    // Verify code doc directly via Firestore REST using caller's bearer token
    const codeDoc = await firestoreGetDoc(`invitationCodes/${normalizedCode}`, verifiedUser.rawToken);
    if (!codeDoc) {
      return res.status(404).json({
        ok: false,
        error: 'Invitation code was not found or is not accessible.',
      });
    }

    if (codeDoc.active !== true) {
      return res.status(400).json({
        ok: false,
        error: 'This invitation code has been revoked by residence management.',
      });
    }

    const maxUses = typeof codeDoc.maxUses === 'number' ? codeDoc.maxUses : 0;
    const usesCount = typeof codeDoc.usesCount === 'number' ? codeDoc.usesCount : 0;
    if (usesCount >= maxUses) {
      return res.status(400).json({
        ok: false,
        error: 'This invitation code has reached its maximum usage limit.',
      });
    }

    if (typeof codeDoc.expiresAt === 'string') {
      const expMs = Date.parse(codeDoc.expiresAt);
      if (!Number.isNaN(expMs) && expMs <= Date.now()) {
        return res.status(400).json({
          ok: false,
          error: 'This invitation code has expired.',
        });
      }
    }

    const targetResId = typeof codeDoc.residenceId === 'string' ? codeDoc.residenceId : residenceId;
    if (!targetResId || (residenceId && targetResId !== residenceId)) {
      return res.status(400).json({
        ok: false,
        error: 'Invitation code does not match the selected residence.',
      });
    }

    const resDoc = await firestoreGetDoc(`residences/${targetResId}`, verifiedUser.rawToken);
    const resOperational = Boolean(
      resDoc &&
        resDoc.active === true &&
        (!resDoc.verificationStatus || resDoc.verificationStatus === 'approved') &&
        (!resDoc.operatingStatus || resDoc.operatingStatus === 'active')
    );
    if (!resOperational) {
      return res.status(403).json({
        ok: false,
        error: 'This residence is currently inactive, suspended, closed, or pending approval and cannot accept new memberships.',
      });
    }

    const signedPattern = /^KAA-[A-Z0-9]{1,8}-[A-F0-9]{8}$/;
    const hasSignedFormat = signedPattern.test(normalizedCode);
    const hasValidChecksum = hasSignedFormat ? verifySignedInviteChecksum(normalizedCode, targetResId) : false;

    return res.json({
      ok: true,
      normalizedCode,
      residenceId: targetResId,
      hasSignedFormat,
      hasValidChecksum,
      verifiedByUid: verifiedUser.uid,
      verifiedAt: new Date().toISOString(),
    });
  });

  // Residence owner registration eligibility check (blocks active/pending students)
  app.post('/api/residences/eligibility', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return res.status(401).json({
        ok: false,
        allowed: false,
        error: 'Verified Firebase authentication is required to register a residence.',
      });
    }
    const { caller } = await resolveCallerAuthority(verifiedUser);
    const decision = evaluateResidenceRegistrationEligibility(caller);
    return res.status(decision.status).json({
      ok: decision.allowed,
      allowed: decision.allowed,
      error: decision.error,
    });
  });

  // Self-service account deletion preflight safeguard for Residence Owners
  app.post('/api/account/deletion-check', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser) {
      return res.status(401).json({ ok: false, allowed: false, error: 'Authentication required.' });
    }
    const ownedResDocs = await firestoreQueryByField(
      'residences',
      'ownerUid',
      verifiedUser.uid,
      verifiedUser.rawToken,
      50
    );
    if (ownedResDocs === null) {
      return res.status(503).json({
        ok: false,
        allowed: false,
        blockingResidences: [],
        error: 'Unable to verify residence ownership status right now. Please try again.',
      });
    }

    const owned = await Promise.all(
      ownedResDocs.map(async (item) => {
        const staffRows = await firestoreQueryByField(
          'staff',
          'residenceId',
          item.id,
          verifiedUser.rawToken,
          40
        );
        const activeOwnerCount =
          staffRows === null
            ? 1
            : Math.max(
                1,
                staffRows.filter((s) => s.data.active === true && s.data.role === 'residence_owner').length
              );
        return {
          id: item.id,
          name: String(item.data.name || 'Residence'),
          ownerUid: String(item.data.ownerUid || ''),
          operatingStatus: typeof item.data.operatingStatus === 'string' ? item.data.operatingStatus : 'active',
          activeOwnerCount,
        };
      })
    );

    const check = evaluateOwnerAccountDeletionEligibility({
      uid: verifiedUser.uid,
      ownedResidences: owned,
    });

    return res.status(check.status).json({
      ok: check.allowed,
      allowed: check.allowed,
      blockingResidences: check.blockingResidences,
      error: check.error,
    });
  });

  // 6-Month inactivity milestone processor (evaluates inactive durations & sends 30/90/150/final notices)
  app.post('/api/residences/process-inactivity', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return res.status(401).json({ ok: false, error: 'Verified authentication is required.' });
    }
    const { caller } = await resolveCallerAuthority(verifiedUser);
    const authDecision = evaluatePlatformAdminAction({ caller, action: 'process_inactivity' });
    if (!authDecision.allowed) {
      return res.status(authDecision.status).json({ ok: false, error: authDecision.error });
    }

    const residences = await firestoreListDocs('residences', verifiedUser.rawToken, 100);
    const nowMs = Date.now();
    const processed: Array<{ residenceId: string; name: string; inactiveDays: number; actionTaken: string }> = [];
    let failedCount = 0;

    for (const item of residences) {
      const data = item.data;
      const milestones = evaluateInactivityMilestonesServer(
        {
          operatingStatus: typeof data.operatingStatus === 'string' ? data.operatingStatus : 'active',
          inactiveSince: typeof data.inactiveSince === 'string' ? data.inactiveSince : undefined,
          updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
          reminder30SentAt: typeof data.reminder30SentAt === 'string' ? data.reminder30SentAt : undefined,
          reminder90SentAt: typeof data.reminder90SentAt === 'string' ? data.reminder90SentAt : undefined,
          reminder150SentAt: typeof data.reminder150SentAt === 'string' ? data.reminder150SentAt : undefined,
          finalNoticeSentAt: typeof data.finalNoticeSentAt === 'string' ? data.finalNoticeSentAt : undefined,
          closureGraceDeadline: typeof data.closureGraceDeadline === 'string' ? data.closureGraceDeadline : undefined,
        },
        nowMs
      );

      if (!milestones.isInactive || !milestones.dueReminder) continue;

      const patchFields: Record<string, unknown> = {};
      const timestampFields: string[] = [];
      const serverTimeFields = ['updatedAt'];
      let reminderLabel = '';

      if (milestones.dueReminder === 30) {
        serverTimeFields.push('reminder30SentAt');
        reminderLabel = '30-day inactivity reminder';
      } else if (milestones.dueReminder === 90) {
        serverTimeFields.push('reminder90SentAt');
        reminderLabel = '90-day inactivity reminder';
      } else if (milestones.dueReminder === 150) {
        serverTimeFields.push('reminder150SentAt');
        reminderLabel = '150-day inactivity warning (30 days until 6-month closure eligibility)';
      } else if (milestones.dueReminder === 'final') {
        serverTimeFields.push('finalNoticeSentAt');
        if (milestones.closureEligibleAtIso) {
          patchFields.closureEligibleAt = milestones.closureEligibleAtIso;
          timestampFields.push('closureEligibleAt');
        }
        if (milestones.defaultGraceDeadlineIso) {
          patchFields.closureGraceDeadline = milestones.defaultGraceDeadlineIso;
          timestampFields.push('closureGraceDeadline');
        }
        reminderLabel = 'Final 14-day closure notice (6 months inactive)';
      }

      const writes: FirestoreCommitWrite[] = [
        buildFirestoreCommitWrite({
          documentName: `${FIRESTORE_DOC_PREFIX}/residences/${item.id}`,
          mode: 'patch',
          fields: patchFields,
          timestampFields,
          serverTimeFields,
        }),
      ];

      if (typeof data.ownerUid === 'string' && data.ownerUid.trim().length > 0) {
        const notifId = crypto.randomBytes(12).toString('hex');
        writes.push(
          buildFirestoreCommitWrite({
            documentName: `${FIRESTORE_DOC_PREFIX}/notifications/${notifId}`,
            mode: 'create',
            fields: {
              uid: data.ownerUid,
              residenceId: item.id,
              type: 'platform',
              title: `${String(data.name || 'Residence')}: ${reminderLabel}`.slice(0, 120),
              body:
                milestones.dueReminder === 'final'
                  ? 'Your residence has been inactive for 180+ days. Reactivate within 14 days before permanent closure review.'
                  : `Your property has been temporarily inactive for ${milestones.inactiveDays} days. Properties inactive for 180 days become eligible for permanent closure.`,
              link: '/management/settings',
              read: false,
            },
            serverTimeFields: ['createdAt', 'updatedAt'],
          })
        );
      }

      const auditId = crypto.randomBytes(12).toString('hex');
      writes.push(
        buildFirestoreCommitWrite({
          documentName: `${FIRESTORE_DOC_PREFIX}/auditLogs/${auditId}`,
          mode: 'create',
          fields: {
            residenceId: item.id,
            actorUid: verifiedUser.uid,
            actorName: 'Platform Governance',
            action: `INACTIVITY_${String(milestones.dueReminder).toUpperCase()}_NOTICE`,
            targetCollection: 'residences',
            targetId: item.id,
            summary: `Sent ${reminderLabel} for ${String(data.name || item.id)} (${milestones.inactiveDays} days inactive).`.slice(0, 300),
          },
          serverTimeFields: ['createdAt'],
        })
      );

      const committed = await firestoreCommitWrites(writes, verifiedUser.rawToken);
      if (committed) {
        processed.push({
          residenceId: item.id,
          name: String(data.name || item.id),
          inactiveDays: milestones.inactiveDays,
          actionTaken: reminderLabel,
        });
      } else {
        failedCount += 1;
      }
    }

    return res.json({ ok: failedCount === 0, checkedCount: residences.length, processed, failedCount });
  });

  // Protected invitation code generation: strictly requires residence_owner or residence_admin for an operational residence
  app.post('/api/invitations/generate', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`generate:${clientIp}`, 15)) {
      return res.status(429).json({
        ok: false,
        error: 'Too many invitation code generation requests. Please wait one minute.',
      });
    }

    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return res.status(401).json({
        ok: false,
        error: 'Verified management authentication is required to mint invitation codes.',
      });
    }

    const residenceId = typeof req.body?.residenceId === 'string' ? req.body.residenceId.trim() : '';
    const areaTagRaw = typeof req.body?.areaTag === 'string' ? req.body.areaTag.trim() : 'RES';
    if (!residenceId || !/^[a-zA-Z0-9_-]{2,128}$/.test(residenceId)) {
      return res.status(400).json({ ok: false, error: 'Valid residenceId is required.' });
    }

    const { caller, residenceOperational } = await resolveCallerAuthority(verifiedUser, residenceId);
    const authDecision = evaluateInviteGenerateAuthorization(caller, residenceId, residenceOperational);
    if (!authDecision.allowed) {
      return res.status(authDecision.status).json({ ok: false, error: authDecision.error });
    }

    const cleanTag = areaTagRaw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'RES';
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    const prefix = `KAA-${cleanTag}`;
    const checksum = computeInviteChecksum(prefix, rand, residenceId);
    const code = `${prefix}-${rand}${checksum}`.slice(0, 32);
    return res.json({ ok: true, code, generatedByUid: verifiedUser.uid });
  });

  // Protected residence management authorization gate for membership approvals, staff changes, and settings mutations
  app.post('/api/management/authorize', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return res.status(401).json({ ok: false, error: 'Verified authentication is required.' });
    }
    const residenceId = typeof req.body?.residenceId === 'string' ? req.body.residenceId.trim() : '';
    const action = req.body?.action;
    const targetStaffRole = req.body?.targetStaffRole as StaffRole | undefined;
    if (!residenceId || !/^[a-zA-Z0-9_-]{2,128}$/.test(residenceId)) {
      return res.status(400).json({ ok: false, error: 'Valid residenceId is required.' });
    }
    if (!['membership_review', 'staff_assign', 'settings_update'].includes(action)) {
      return res.status(400).json({ ok: false, error: 'Invalid management action.' });
    }

    const { caller, residenceOperational } = await resolveCallerAuthority(verifiedUser, residenceId);
    const decision = evaluateManagementMutationAuthorization({
      caller,
      residenceId,
      residenceOperational,
      action,
      targetStaffRole,
    });
    if (!decision.allowed) {
      return res.status(decision.status).json({ ok: false, error: decision.error });
    }
    return res.json({ ok: true, uid: verifiedUser.uid, residenceId });
  });

  // Protected platform administration authorization gate
  app.post('/api/platform-admin/authorize', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return res.status(401).json({ ok: false, error: 'Verified authentication is required.' });
    }
    const action = req.body?.action;
    if (
      ![
        'review_registration',
        'toggle_residence_status',
        'manage_platform_admin',
        'process_inactivity',
        'close_residence',
      ].includes(action)
    ) {
      return res.status(400).json({ ok: false, error: 'Invalid platform governance action.' });
    }

    const { caller } = await resolveCallerAuthority(verifiedUser);
    const decision = evaluatePlatformAdminAction({
      caller,
      action,
      currentStatus: req.body?.currentStatus as VerificationStatus | undefined,
      nextStatus: req.body?.nextStatus as VerificationStatus | undefined,
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
    });
    if (!decision.allowed) {
      return res.status(decision.status).json({ ok: false, error: decision.error });
    }
    return res.json({ ok: true, uid: verifiedUser.uid });
  });

  const httpServer = http.createServer(app);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-client-ws-when-hmr-off',
              enforce: 'post',
              transform(code, id) {
                if (id.endsWith('/client/client.mjs') || id.endsWith('\\client\\client.mjs')) {
                  return {
                    code: code
                      .replaceAll('await wsTransport.connect(handlers);', 'return;')
                      .replaceAll('await wsTransport.disconnect();', 'return;')
                      .replaceAll('wsTransport.send(data);', 'return;'),
                    map: null,
                  };
                }
              },
            },
          ]
        : [],
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KaaLink server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KaaLink server:', err);
  process.exit(1);
});
