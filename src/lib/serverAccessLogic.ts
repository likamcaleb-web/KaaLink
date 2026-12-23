import type { AccountStatus, AccountType, MembershipStatus, StaffRole, VerificationStatus } from '../types/kaalink.ts';

export interface ServerCallerAuthority {
  uid: string;
  emailVerified: boolean;
  isPlatformAdmin: boolean;
  accountStatus: AccountStatus;
  accountType?: AccountType;
  membershipStatus?: MembershipStatus;
  staffAssignments: Array<{
    residenceId: string;
    role: StaffRole;
    active: boolean;
  }>;
}

export function parsePlatformAdminEmails(envValue?: string | null): Set<string> {
  const raw = envValue && envValue.trim().length > 0 ? envValue : '';
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isBootstrapAdminEmailServer(email?: string | null, envValue?: string | null): boolean {
  if (!email) return false;
  return parsePlatformAdminEmails(envValue).has(email.trim().toLowerCase());
}

export function evaluateInviteGenerateAuthorization(
  caller: ServerCallerAuthority,
  residenceId: string,
  residenceOperational: boolean
): { allowed: boolean; status: 200 | 401 | 403; error?: string } {
  if (!caller.emailVerified) {
    return { allowed: false, status: 401, error: 'Verified authentication is required.' };
  }
  if (caller.accountStatus === 'suspended' || caller.accountStatus === 'deleted') {
    return { allowed: false, status: 403, error: 'Inactive accounts cannot perform management actions.' };
  }
  const assignment = caller.staffAssignments.find(
    (s) => s.residenceId === residenceId && s.active
  );
  if (!assignment) {
    return {
      allowed: false,
      status: 403,
      error: 'You do not hold an authorised residence management assignment for this property.',
    };
  }
  if (assignment.role === 'caretaker') {
    return {
      allowed: false,
      status: 403,
      error: 'Caretakers do not have permission to generate invitation codes.',
    };
  }
  if (!residenceOperational) {
    return {
      allowed: false,
      status: 403,
      error: 'This residence is currently inactive, suspended, closed, or pending approval. Invitation codes are disabled.',
    };
  }
  return { allowed: true, status: 200 };
}

export function evaluateManagementMutationAuthorization(params: {
  caller: ServerCallerAuthority;
  residenceId: string;
  residenceOperational: boolean;
  action: 'membership_review' | 'staff_assign' | 'settings_update';
  targetStaffRole?: StaffRole;
}): { allowed: boolean; status: 200 | 401 | 403; error?: string } {
  const { caller, residenceId, residenceOperational, action, targetStaffRole } = params;
  if (!caller.emailVerified) {
    return { allowed: false, status: 401, error: 'Verified authentication is required.' };
  }
  if (caller.accountStatus === 'suspended' || caller.accountStatus === 'deleted') {
    return { allowed: false, status: 403, error: 'Inactive accounts cannot modify residence records.' };
  }
  const assignment = caller.staffAssignments.find(
    (s) => s.residenceId === residenceId && s.active
  );
  if (!assignment) {
    return {
      allowed: false,
      status: 403,
      error: 'Access denied: no explicit active staff assignment for this residence.',
    };
  }
  if (!residenceOperational) {
    return {
      allowed: false,
      status: 403,
      error: 'Residence operations are locked while this property is inactive, suspended, closed, or pending approval.',
    };
  }
  if (assignment.role === 'caretaker') {
    return {
      allowed: false,
      status: 403,
      error: 'Caretakers cannot approve memberships, modify staff roles, or change residence settings.',
    };
  }
  if (action === 'staff_assign' && targetStaffRole) {
    if (assignment.role === 'residence_admin' && targetStaffRole !== 'caretaker') {
      return {
        allowed: false,
        status: 403,
        error: 'Residence administrators may only appoint or manage caretakers.',
      };
    }
  }
  return { allowed: true, status: 200 };
}

export function evaluateResidenceRegistrationEligibility(
  caller: ServerCallerAuthority
): { allowed: boolean; status: 200 | 401 | 403; error?: string } {
  if (!caller.emailVerified) {
    return { allowed: false, status: 401, error: 'Verified email authentication is required.' };
  }
  if (caller.accountStatus === 'suspended' || caller.accountStatus === 'deleted') {
    return { allowed: false, status: 403, error: 'Inactive accounts cannot register a residence.' };
  }
  const hasActiveStaff = caller.staffAssignments.some((s) => s.active);
  if (
    !hasActiveStaff &&
    (caller.membershipStatus === 'approved' ||
      caller.membershipStatus === 'pending' ||
      caller.accountType === 'student')
  ) {
    return {
      allowed: false,
      status: 403,
      error:
        'This email is linked to a student account. Residence owner onboarding requires a separate property owner or manager email account.',
    };
  }
  return { allowed: true, status: 200 };
}

export function evaluateOwnerAccountDeletionEligibility(params: {
  uid: string;
  ownedResidences: Array<{
    id: string;
    name: string;
    ownerUid: string;
    operatingStatus?: string;
    activeOwnerCount?: number;
  }>;
}): {
  allowed: boolean;
  status: 200 | 409;
  blockingResidences: Array<{ id: string; name: string }>;
  error?: string;
} {
  const { uid, ownedResidences } = params;
  const blockingResidences = ownedResidences
    .filter((res) => {
      if (res.operatingStatus === 'permanently_closed') return false;
      const isPrimary = res.ownerUid === uid;
      const count = typeof res.activeOwnerCount === 'number' ? res.activeOwnerCount : 1;
      return isPrimary || count <= 1;
    })
    .map((res) => ({ id: res.id, name: res.name }));

  if (blockingResidences.length > 0) {
    return {
      allowed: false,
      status: 409,
      blockingResidences,
      error: `Account deletion blocked: transfer residence ownership or permanently close ${blockingResidences
        .map((r) => r.name)
        .join(', ')} before deleting your account.`,
    };
  }
  return { allowed: true, status: 200, blockingResidences: [] };
}

export function evaluatePlatformAdminAction(params: {
  caller: ServerCallerAuthority;
  action:
    | 'review_registration'
    | 'toggle_residence_status'
    | 'manage_platform_admin'
    | 'process_inactivity'
    | 'close_residence';
  currentStatus?: VerificationStatus;
  nextStatus?: VerificationStatus;
  reason?: string;
}): { allowed: boolean; status: 200 | 400 | 401 | 403; error?: string } {
  const { caller, action, currentStatus, nextStatus, reason } = params;
  if (!caller.emailVerified) {
    return { allowed: false, status: 401, error: 'Verified authentication is required.' };
  }
  if (caller.accountStatus === 'suspended' || caller.accountStatus === 'deleted') {
    return { allowed: false, status: 403, error: 'Inactive accounts cannot perform governance actions.' };
  }
  if (!caller.isPlatformAdmin) {
    return {
      allowed: false,
      status: 403,
      error: 'Platform Administrator authority is required for this action.',
    };
  }
  if (action === 'review_registration' && nextStatus) {
    if (nextStatus === 'rejected' || nextStatus === 'info_requested') {
      if (!reason || reason.trim().length < 5) {
        return {
          allowed: false,
          status: 400,
          error: 'Provide a clear reason or note (at least 5 characters) when rejecting or requesting info.',
        };
      }
    }
    if (currentStatus && currentStatus === nextStatus) {
      return {
        allowed: false,
        status: 400,
        error: `Registration is already marked ${currentStatus}.`,
      };
    }
  }
  if (action === 'close_residence' && (!reason || reason.trim().length < 5)) {
    return {
      allowed: false,
      status: 400,
      error: 'Provide an explicit closure reason when permanently closing an inactive residence.',
    };
  }
  return { allowed: true, status: 200 };
}

export function evaluateInactivityMilestonesServer(
  residence: {
    operatingStatus?: string;
    inactiveSince?: string;
    updatedAt?: string;
    reminder30SentAt?: string;
    reminder90SentAt?: string;
    reminder150SentAt?: string;
    finalNoticeSentAt?: string;
    closureGraceDeadline?: string;
  },
  nowMs = Date.now()
): {
  isInactive: boolean;
  inactiveDays: number;
  dueReminder: 30 | 90 | 150 | 'final' | null;
  eligibleForClosureReview: boolean;
  eligibleForFinalClosure: boolean;
  closureEligibleAtIso?: string;
  defaultGraceDeadlineIso?: string;
} {
  const inactiveState =
    residence.operatingStatus === 'temporarily_inactive' ||
    residence.operatingStatus === 'pending_reactivation';
  if (!inactiveState) {
    return {
      isInactive: false,
      inactiveDays: 0,
      dueReminder: null,
      eligibleForClosureReview: false,
      eligibleForFinalClosure: false,
    };
  }
  const dayMs = 86_400_000;
  const anchorIso = residence.inactiveSince || residence.updatedAt || '';
  const anchorMs = Date.parse(anchorIso);
  if (Number.isNaN(anchorMs)) {
    return {
      isInactive: true,
      inactiveDays: 0,
      dueReminder: null,
      eligibleForClosureReview: false,
      eligibleForFinalClosure: false,
    };
  }
  const elapsedMs = Math.max(0, nowMs - anchorMs);
  const inactiveDays = Math.floor(elapsedMs / dayMs);
  const closureEligibleAtMs = anchorMs + 180 * dayMs;
  const closureEligibleAtIso = new Date(closureEligibleAtMs).toISOString();
  const defaultGraceDeadlineIso = new Date(Math.max(nowMs, closureEligibleAtMs) + 14 * dayMs).toISOString();

  let dueReminder: 30 | 90 | 150 | 'final' | null = null;
  if (inactiveDays >= 180 && !residence.finalNoticeSentAt) {
    dueReminder = 'final';
  } else if (inactiveDays >= 150 && !residence.reminder150SentAt) {
    dueReminder = 150;
  } else if (inactiveDays >= 90 && !residence.reminder90SentAt) {
    dueReminder = 90;
  } else if (inactiveDays >= 30 && !residence.reminder30SentAt) {
    dueReminder = 30;
  }

  const parsedGraceMs = residence.closureGraceDeadline ? Date.parse(residence.closureGraceDeadline) : NaN;
  const graceDeadlineMs = Number.isNaN(parsedGraceMs) ? closureEligibleAtMs + 14 * dayMs : parsedGraceMs;
  const eligibleForClosureReview = inactiveDays >= 180;
  const eligibleForFinalClosure =
    eligibleForClosureReview && Boolean(residence.finalNoticeSentAt) && nowMs >= graceDeadlineMs;

  return {
    isInactive: true,
    inactiveDays,
    dueReminder,
    eligibleForClosureReview,
    eligibleForFinalClosure,
    closureEligibleAtIso,
    defaultGraceDeadlineIso,
  };
}

export type FirestoreRestValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

export interface FirestoreCommitWrite {
  update: {
    name: string;
    fields: Record<string, FirestoreRestValue>;
  };
  updateMask?: {
    fieldPaths: string[];
  };
  updateTransforms?: Array<{
    fieldPath: string;
    setToServerValue: 'REQUEST_TIME';
  }>;
  currentDocument?: {
    exists: boolean;
  };
}

export function encodeFirestoreRestValue(val: unknown): FirestoreRestValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeFirestoreRestValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      fields[k] = encodeFirestoreRestValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

/**
 * Builds a Firestore REST `documents:commit` Write payload.
 * Fields listed in `serverTimeFields` are omitted from `update.fields` / `updateMask`
 * and applied via `updateTransforms` (`setToServerValue: 'REQUEST_TIME'`) so Firestore
 * evaluates `== request.time` security rules cleanly.
 */
export function buildFirestoreCommitWrite(params: {
  documentName: string;
  mode: 'create' | 'patch';
  fields: Record<string, unknown>;
  timestampFields?: string[];
  serverTimeFields?: string[];
}): FirestoreCommitWrite {
  const {
    documentName,
    mode,
    fields,
    timestampFields = [],
    serverTimeFields = [],
  } = params;
  const serverFieldSet = new Set(serverTimeFields);
  const timestampFieldSet = new Set(timestampFields);

  const encodedFields: Record<string, FirestoreRestValue> = {};
  const maskFieldPaths: string[] = [];

  for (const [key, val] of Object.entries(fields)) {
    if (serverFieldSet.has(key)) continue;
    maskFieldPaths.push(key);
    if (timestampFieldSet.has(key) && typeof val === 'string') {
      encodedFields[key] = { timestampValue: val };
    } else {
      encodedFields[key] = encodeFirestoreRestValue(val);
    }
  }

  const updateTransforms = serverTimeFields.map((fieldPath) => ({
    fieldPath,
    setToServerValue: 'REQUEST_TIME' as const,
  }));

  const write: FirestoreCommitWrite = {
    update: {
      name: documentName,
      fields: encodedFields,
    },
    currentDocument: { exists: mode === 'patch' },
  };

  if (mode === 'patch') {
    write.updateMask = { fieldPaths: maskFieldPaths };
  }
  if (updateTransforms.length > 0) {
    write.updateTransforms = updateTransforms;
  }

  return write;
}

