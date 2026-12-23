import type {
  AccountStatus,
  EffectivePortalRole,
  InvitationCodeRecord,
  MaintenanceRequestRecord,
  MaintenanceStatus,
  MembershipStatus,
  PropertyType,
  Residence,
  RoomRecord,
  StaffRole,
  VerificationStatus,
} from '../types/kaalink';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const INVITE_CODE_PATTERN = /^[A-Z0-9-]+$/;

export const FIELD_LIMITS = {
  displayName: { min: 2, max: 80 },
  course: { max: 120 },
  roomNumber: { min: 1, max: 24 },
  title: { min: 3, max: 140 },
  maintenanceTitle: { min: 3, max: 120 },
  body: { min: 3, max: 2000 },
  maintenanceDescription: { min: 5, max: 1500 },
  commentBody: { min: 1, max: 1000 },
  inviteCode: { min: 4, max: 32 },
  deliveryDescription: { min: 2, max: 240 },
  courier: { min: 2, max: 80 },
  phone: { max: 32 },
  residenceName: { min: 2, max: 120 },
  address: { min: 3, max: 180 },
  reviewNotes: { min: 3, max: 600 },
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const ALLOWED_VERIFICATION_DOC_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const PROPERTY_TYPES: PropertyType[] = [
  'Student Hostel',
  'Purpose-Built Student Housing',
  'Shared Apartment Block',
  'University-Affiliated Hall',
  'Private Studio Residence',
];

export const COMMON_RESIDENCE_FACILITIES = [
  'High-Speed Wi-Fi',
  '24/7 Security & CCTV',
  'Backup Generator',
  'Borehole / Constant Water',
  'Dedicated Study Lounge',
  'Laundry Facilities',
  'Shared Kitchenettes',
  'Biometric / Smart Gate',
  'Bicycle & Parking Bay',
  'On-Site Caretaker',
] as const;

export const MAX_ATTACHMENT_FILES = 3;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function isValidInviteFormat(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return (
    normalized.length >= FIELD_LIMITS.inviteCode.min &&
    normalized.length <= FIELD_LIMITS.inviteCode.max &&
    INVITE_CODE_PATTERN.test(normalized)
  );
}

export function isValidEntityId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && ID_PATTERN.test(id);
}

export function slugifyResidenceId(name: string, uniqueSuffix?: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'residence';
  const suffix = (uniqueSuffix || Math.random().toString(36).slice(2, 7)).replace(/[^a-z0-9]/g, '');
  return `${base}_${suffix}`.slice(0, 120);
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeRelativePath(path: string | undefined | null): string {
  if (typeof path !== 'string') return '/student';
  const trimmed = path.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '/student';
}

export function formatStudentInstitution(institution?: string, course?: string): string {
  const cleanInst = sanitizeText(institution || '', 60);
  const cleanCourse = sanitizeText(course || '', 80);
  if (cleanInst && cleanCourse) {
    return sanitizeText(`${cleanInst} · ${cleanCourse}`, 120);
  }
  if (cleanInst) return cleanInst;
  if (cleanCourse) return cleanCourse;
  return 'Independent Student';
}

export function validateAttachmentFiles(
  files: Array<{ name: string; type: string; size: number }>,
  allowPdf = false
): { ok: true } | { ok: false; error: string } {
  if (files.length > MAX_ATTACHMENT_FILES) {
    return { ok: false, error: `You can attach up to ${MAX_ATTACHMENT_FILES} files.` };
  }
  const allowedSet = allowPdf ? ALLOWED_VERIFICATION_DOC_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
  for (const file of files) {
    if (!allowedSet.has(file.type)) {
      return {
        ok: false,
        error: allowPdf
          ? `"${file.name}" is not supported. Upload JPEG, PNG, WebP, or PDF files.`
          : `"${file.name}" is not a supported image format. Use JPEG, PNG, WebP, or GIF.`,
      };
    }
    if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
      return {
        ok: false,
        error: `"${file.name}" exceeds the 5 MB per-file limit.`,
      };
    }
  }
  return { ok: true };
}

export interface RoomOccupancyTransition {
  roomId: string;
  occupiedCount: number;
  status: RoomRecord['status'];
}

export function computeRoomOccupancyTransitions(params: {
  rooms: RoomRecord[];
  previousStatus: MembershipStatus;
  previousRoomId?: string;
  nextStatus: 'approved' | 'rejected' | 'suspended';
  nextRoomId?: string;
}): { error?: string; updates: RoomOccupancyTransition[] } {
  const { rooms, previousStatus, previousRoomId, nextStatus, nextRoomId } = params;
  const wasApproved = previousStatus === 'approved';
  const willBeApproved = nextStatus === 'approved';

  const effectiveOldRoomId = wasApproved ? previousRoomId : undefined;
  const effectiveNewRoomId = willBeApproved ? nextRoomId || previousRoomId : undefined;

  if (effectiveOldRoomId === effectiveNewRoomId) {
    return { updates: [] };
  }

  const updates: RoomOccupancyTransition[] = [];

  if (effectiveNewRoomId) {
    const newRoom = rooms.find((r) => r.id === effectiveNewRoomId);
    if (newRoom) {
      if (newRoom.status === 'Maintenance') {
        return { error: `Room ${newRoom.roomNumber} is currently marked under Maintenance.`, updates: [] };
      }
      if (newRoom.occupiedCount >= newRoom.capacity) {
        return {
          error: `Room ${newRoom.roomNumber} is already at full capacity (${newRoom.occupiedCount}/${newRoom.capacity}).`,
          updates: [],
        };
      }
      const nextCount = Math.min(newRoom.capacity, newRoom.occupiedCount + 1);
      updates.push({
        roomId: newRoom.id,
        occupiedCount: nextCount,
        status: nextCount >= newRoom.capacity ? 'Occupied' : 'Available',
      });
    }
  }

  if (effectiveOldRoomId) {
    const oldRoom = rooms.find((r) => r.id === effectiveOldRoomId);
    if (oldRoom) {
      const nextCount = Math.max(0, oldRoom.occupiedCount - 1);
      updates.push({
        roomId: oldRoom.id,
        occupiedCount: nextCount,
        status:
          oldRoom.status === 'Maintenance'
            ? 'Maintenance'
            : nextCount >= oldRoom.capacity
            ? 'Occupied'
            : 'Available',
      });
    }
  }

  return { updates };
}

export function canStudentWithdrawRequest(status: MaintenanceStatus): boolean {
  return status === 'Submitted' || status === 'Under Review';
}

export function canStudentConfirmResolution(status: MaintenanceStatus, studentConfirmed: boolean): boolean {
  return status === 'Resolved' && !studentConfirmed;
}

export function resolveEffectiveRole(params: {
  emailVerified?: boolean;
  isPlatformAdminDoc: boolean;
  isServerVerifiedAdmin?: boolean;
  accountStatus?: AccountStatus;
  staffRole?: StaffRole | null;
  staffActive?: boolean;
  membershipStatus?: MembershipStatus;
}): EffectivePortalRole {
  const {
    emailVerified,
    isPlatformAdminDoc,
    isServerVerifiedAdmin = false,
    accountStatus = 'active',
    staffRole,
    staffActive,
    membershipStatus,
  } = params;
  if (!emailVerified || accountStatus === 'suspended' || accountStatus === 'deleted') return 'guest';
  if (isPlatformAdminDoc || isServerVerifiedAdmin) {
    return 'platform_admin';
  }
  if (staffActive && staffRole === 'residence_owner') {
    return 'residence_owner';
  }
  if (staffActive && staffRole === 'residence_admin') {
    return 'residence_admin';
  }
  if (staffActive && staffRole === 'caretaker') {
    return 'caretaker';
  }
  if (
    membershipStatus === 'approved' ||
    membershipStatus === 'pending' ||
    membershipStatus === 'none' ||
    membershipStatus === 'rejected'
  ) {
    return 'student';
  }
  return 'guest';
}

export function canAccessPlatformAdminPortal(role: EffectivePortalRole): boolean {
  return role === 'platform_admin';
}

export function canAccessManagementPortal(
  role: EffectivePortalRole,
  hasExplicitActiveStaff = false
): boolean {
  if (role === 'residence_owner' || role === 'residence_admin' || role === 'caretaker') {
    return true;
  }
  if (role === 'platform_admin') {
    return hasExplicitActiveStaff;
  }
  return false;
}

export function canManageStaffAndSettings(
  role: EffectivePortalRole,
  explicitStaffRole?: StaffRole | null
): boolean {
  if (role === 'residence_owner' || role === 'residence_admin') return true;
  if (role === 'platform_admin') {
    return explicitStaffRole === 'residence_owner' || explicitStaffRole === 'residence_admin';
  }
  return false;
}

export function canManageResidenceProfile(
  role: EffectivePortalRole,
  explicitStaffRole?: StaffRole | null
): boolean {
  return canManageStaffAndSettings(role, explicitStaffRole);
}

export function canApproveMembershipsAndCodes(
  role: EffectivePortalRole,
  explicitStaffRole?: StaffRole | null
): boolean {
  return canManageStaffAndSettings(role, explicitStaffRole);
}

export function canManageStaffRole(params: {
  actorRole: EffectivePortalRole;
  targetRole: StaffRole;
  explicitStaffRole?: StaffRole | null;
}): boolean {
  const { actorRole, targetRole, explicitStaffRole } = params;
  const effectiveStaffRole = actorRole === 'platform_admin' ? explicitStaffRole : actorRole;
  if (effectiveStaffRole === 'residence_owner') {
    return targetRole === 'residence_admin' || targetRole === 'caretaker' || targetRole === 'residence_owner';
  }
  if (effectiveStaffRole === 'residence_admin') {
    return targetRole === 'caretaker';
  }
  return false;
}

export function canAccessStudentPortal(
  role: EffectivePortalRole,
  membershipStatus?: MembershipStatus,
  accountStatus: AccountStatus = 'active'
): boolean {
  if (accountStatus === 'suspended' || accountStatus === 'deleted') return false;
  if (role === 'guest') return false;
  return membershipStatus === 'approved';
}

export function canAccessStudentPreview(params: {
  staffRole?: StaffRole | null;
  staffActive?: boolean;
  canPreviewStudent?: boolean;
  accountStatus?: AccountStatus;
}): boolean {
  const { staffRole, staffActive, canPreviewStudent, accountStatus = 'active' } = params;
  if (accountStatus === 'suspended' || accountStatus === 'deleted') return false;
  if (!staffActive || !staffRole) return false;
  if (staffRole === 'residence_owner' || staffRole === 'residence_admin') return true;
  if (staffRole === 'caretaker') return Boolean(canPreviewStudent);
  return false;
}

export function canModerateCommunity(
  role: EffectivePortalRole,
  explicitStaffRole?: StaffRole | null
): boolean {
  if (role === 'residence_owner' || role === 'residence_admin') return true;
  if (role === 'platform_admin') {
    return explicitStaffRole === 'residence_owner' || explicitStaffRole === 'residence_admin';
  }
  return false;
}

export function canUserRegisterResidence(params: {
  emailVerified?: boolean;
  accountStatus?: AccountStatus;
  accountType?: 'student' | 'residence_applicant' | 'staff' | 'platform_admin';
  membershipStatus?: MembershipStatus;
  hasActiveStaff?: boolean;
}): { allowed: boolean; reason?: string } {
  const { emailVerified = true, accountStatus = 'active', accountType, membershipStatus, hasActiveStaff = false } = params;
  if (!emailVerified) {
    return { allowed: false, reason: 'Please verify your email address before registering a residence.' };
  }
  if (accountStatus === 'suspended' || accountStatus === 'deleted') {
    return { allowed: false, reason: 'This account is inactive and cannot register a residence.' };
  }
  if (!hasActiveStaff && (membershipStatus === 'approved' || membershipStatus === 'pending' || accountType === 'student')) {
    return {
      allowed: false,
      reason:
        'Student accounts cannot register a residence as an owner. Residence owner onboarding requires a separate property owner or manager email account.',
    };
  }
  return { allowed: true };
}

export function isResidenceOperational(
  residence?: Pick<Residence, 'active' | 'verificationStatus' | 'operatingStatus'> | null
): boolean {
  if (!residence) return false;
  if (!residence.active) return false;
  if (residence.verificationStatus && residence.verificationStatus !== 'approved') return false;
  if (residence.operatingStatus && residence.operatingStatus !== 'active') return false;
  return true;
}

const DAY_MS = 86_400_000;

export function evaluateInactivityMilestones(
  residence: Pick<
    Residence,
    | 'operatingStatus'
    | 'inactiveSince'
    | 'reminder30SentAt'
    | 'reminder90SentAt'
    | 'reminder150SentAt'
    | 'finalNoticeSentAt'
    | 'closureGraceDeadline'
  > & { updatedAt?: string },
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
  const inactiveDays = Math.floor(elapsedMs / DAY_MS);
  const closureEligibleAtMs = anchorMs + 180 * DAY_MS;
  const closureEligibleAtIso = new Date(closureEligibleAtMs).toISOString();
  const defaultGraceDeadlineIso = new Date(Math.max(nowMs, closureEligibleAtMs) + 14 * DAY_MS).toISOString();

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

  const eligibleForClosureReview = inactiveDays >= 180;
  const parsedGraceMs = residence.closureGraceDeadline ? Date.parse(residence.closureGraceDeadline) : NaN;
  const graceDeadlineMs = Number.isNaN(parsedGraceMs) ? closureEligibleAtMs + 14 * DAY_MS : parsedGraceMs;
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

export function canOwnerDeleteAccount(params: {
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
  blockingResidences: Array<{ id: string; name: string }>;
  reason?: string;
} {
  const { uid, ownedResidences } = params;
  const blocking = ownedResidences
    .filter((res) => {
      if (res.operatingStatus === 'permanently_closed') return false;
      const isPrimaryOwner = res.ownerUid === uid;
      const ownerCount = typeof res.activeOwnerCount === 'number' ? res.activeOwnerCount : 1;
      return isPrimaryOwner || ownerCount <= 1;
    })
    .map((res) => ({ id: res.id, name: res.name }));

  if (blocking.length > 0) {
    return {
      allowed: false,
      blockingResidences: blocking,
      reason: `You are still the sole active residence owner of ${blocking.map((r) => r.name).join(', ')}. Transfer ownership to another verified owner or permanently close the property before deleting your account.`,
    };
  }
  return { allowed: true, blockingResidences: [] };
}

export function sanitizePublicCommunityAuthor(params: {
  isAnonymous: boolean;
  authorType?: 'student' | 'anonymous' | 'management' | 'deleted';
  uid: string;
  displayName: string;
  roomNumber?: string;
}): {
  authorUid: string;
  authorName: string;
  authorRoom?: string;
  isAnonymous: boolean;
  authorType: 'student' | 'anonymous' | 'management' | 'deleted';
} {
  if (params.authorType === 'deleted') {
    return {
      authorUid: 'deleted',
      authorName: 'Deleted Member',
      authorRoom: undefined,
      isAnonymous: false,
      authorType: 'deleted',
    };
  }
  if (params.authorType === 'management') {
    return {
      authorUid: params.uid,
      authorName: 'Residence Management',
      authorRoom: undefined,
      isAnonymous: false,
      authorType: 'management',
    };
  }
  if (params.isAnonymous) {
    return {
      authorUid: 'anonymous',
      authorName: 'Anonymous Member',
      authorRoom: undefined,
      isAnonymous: true,
      authorType: 'anonymous',
    };
  }
  return {
    authorUid: params.uid,
    authorName: params.displayName,
    authorRoom: params.roomNumber,
    isAnonymous: false,
    authorType: 'student',
  };
}

export function isInviteCodeUsable(
  invite: Pick<InvitationCodeRecord, 'active' | 'usesCount' | 'maxUses' | 'expiresAt'>,
  nowMs = Date.now()
): { usable: boolean; reason?: string } {
  if (!invite.active) {
    return { usable: false, reason: 'This invitation code has been revoked by residence management.' };
  }
  if (invite.usesCount >= invite.maxUses) {
    return { usable: false, reason: 'This invitation code has reached its maximum usage limit.' };
  }
  if (invite.expiresAt) {
    const expMs = Date.parse(invite.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return { usable: false, reason: 'This invitation code has expired. Request a new code from your residence.' };
    }
  }
  return { usable: true };
}

export function resolvePostLoginRoute(params: {
  effectiveRole: EffectivePortalRole;
  membershipStatus?: MembershipStatus;
  accountStatus?: AccountStatus;
  accountType?: 'student' | 'residence_applicant' | 'staff' | 'platform_admin';
  hasActiveStaff: boolean;
  isPlatformAdmin: boolean;
  requestedNext?: string | null;
}): string {
  const {
    effectiveRole,
    membershipStatus,
    accountStatus = 'active',
    accountType,
    hasActiveStaff,
    isPlatformAdmin,
    requestedNext,
  } = params;

  if (accountStatus === 'suspended' || accountStatus === 'deleted') {
    return '/onboarding';
  }

  if (requestedNext) {
    const safeNext = isSafeRelativePath(requestedNext);
    if (safeNext === '/register-residence') {
      const regAllowed = canUserRegisterResidence({
        emailVerified: true,
        accountStatus,
        accountType,
        membershipStatus,
        hasActiveStaff,
      }).allowed;
      if (regAllowed) return safeNext;
    }
    if (safeNext.startsWith('/platform-admin') && isPlatformAdmin) {
      return safeNext;
    }
    if (safeNext.startsWith('/management') && canAccessManagementPortal(effectiveRole, hasActiveStaff)) {
      return safeNext;
    }
    if (safeNext.startsWith('/student') && membershipStatus === 'approved') {
      return safeNext;
    }
  }

  const portalCount =
    (isPlatformAdmin ? 1 : 0) +
    (hasActiveStaff ? 1 : 0) +
    (membershipStatus === 'approved' ? 1 : 0);

  if (portalCount > 1) {
    return '/portals';
  }
  if (isPlatformAdmin) {
    return '/platform-admin';
  }
  if (canAccessManagementPortal(effectiveRole, hasActiveStaff)) {
    return '/management';
  }
  if (membershipStatus === 'approved') {
    return '/student';
  }
  return '/onboarding';
}

export function canTransitionRegistrationStatus(
  currentStatus: VerificationStatus,
  nextStatus: VerificationStatus,
  actorIsPlatformAdmin: boolean
): boolean {
  if (!actorIsPlatformAdmin) {
    // Applicants may only resubmit an info_requested submission back to pending
    return currentStatus === 'info_requested' && nextStatus === 'pending';
  }
  if (currentStatus === nextStatus) return false;
  if (currentStatus === 'pending' || currentStatus === 'info_requested') {
    return nextStatus === 'approved' || nextStatus === 'rejected' || nextStatus === 'info_requested';
  }
  if (currentStatus === 'approved') {
    return nextStatus === 'suspended';
  }
  if (currentStatus === 'suspended') {
    return nextStatus === 'approved';
  }
  if (currentStatus === 'rejected') {
    return nextStatus === 'pending' || nextStatus === 'approved';
  }
  return false;
}

export interface ResidenceRegistrationInput {
  residenceName: string;
  propertyType: string;
  area: string;
  city: string;
  address: string;
  contactPhone: string;
  contactEmail: string;
  ownerName: string;
  ownerPhone: string;
  ownerRoleTitle: string;
  buildingCount: number;
  buildings: string[];
  approximateRooms: number;
  totalBedCapacity: number;
  facilities: string[];
  description: string;
  supportingInfo: string;
}

export function validateResidenceRegistration(
  input: ResidenceRegistrationInput
): { ok: true } | { ok: false; error: string } {
  if (input.residenceName.trim().length < 2 || input.residenceName.trim().length > 120) {
    return { ok: false, error: 'Residence name must be between 2 and 120 characters.' };
  }
  if (input.propertyType.trim().length < 2) {
    return { ok: false, error: 'Select a property type.' };
  }
  if (input.area.trim().length < 2 || input.city.trim().length < 2) {
    return { ok: false, error: 'Enter the neighbourhood/area and city or town.' };
  }
  if (input.address.trim().length < 3 || input.address.trim().length > 180) {
    return { ok: false, error: 'Enter a clear physical street or landmark address.' };
  }
  if (input.ownerName.trim().length < 2 || input.ownerPhone.trim().length < 6) {
    return { ok: false, error: 'Provide the owner or authorised manager full name and phone number.' };
  }
  if (input.contactPhone.trim().length < 6 || !input.contactEmail.includes('@')) {
    return { ok: false, error: 'Provide a valid residence contact phone number and email address.' };
  }
  if (!Number.isFinite(input.buildingCount) || input.buildingCount < 1 || input.buildingCount > 50) {
    return { ok: false, error: 'Number of buildings must be between 1 and 50.' };
  }
  if (!Number.isFinite(input.approximateRooms) || input.approximateRooms < 1 || input.approximateRooms > 5000) {
    return { ok: false, error: 'Approximate room count must be between 1 and 5,000.' };
  }
  if (
    !Number.isFinite(input.totalBedCapacity) ||
    input.totalBedCapacity < input.approximateRooms ||
    input.totalBedCapacity > 20000
  ) {
    return { ok: false, error: 'Bed capacity must be at least equal to room count and at most 20,000.' };
  }
  if (input.description.trim().length < 15 || input.description.trim().length > 1000) {
    return { ok: false, error: 'Residence description must be between 15 and 1,000 characters.' };
  }
  if (input.supportingInfo.trim().length < 10 || input.supportingInfo.trim().length > 1000) {
    return { ok: false, error: 'Provide supporting verification details (e.g. permit, registration, or caretaker ref).' };
  }
  return { ok: true };
}

export function computeOccupancyStats(rooms: RoomRecord[]): {
  totalCapacity: number;
  occupiedBeds: number;
  occupancyRate: number;
  availableRooms: number;
} {
  let totalCapacity = 0;
  let occupiedBeds = 0;
  let availableRooms = 0;
  for (const room of rooms) {
    totalCapacity += Math.max(0, room.capacity);
    occupiedBeds += Math.min(Math.max(0, room.occupiedCount), Math.max(0, room.capacity));
    if (room.status === 'Available' || room.occupiedCount < room.capacity) {
      if (room.status !== 'Maintenance') availableRooms += 1;
    }
  }
  const occupancyRate = totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 100) : 0;
  return { totalCapacity, occupiedBeds, occupancyRate, availableRooms };
}

export function computeMaintenanceStats(requests: MaintenanceRequestRecord[]): {
  total: number;
  submitted: number;
  underReview: number;
  inProgress: number;
  resolved: number;
  urgentOpen: number;
} {
  let submitted = 0;
  let underReview = 0;
  let inProgress = 0;
  let resolved = 0;
  let urgentOpen = 0;
  for (const req of requests) {
    if (req.status === 'Submitted') submitted += 1;
    else if (req.status === 'Under Review') underReview += 1;
    else if (req.status === 'In Progress') inProgress += 1;
    else if (req.status === 'Resolved') resolved += 1;
    if (req.priority === 'Urgent' && req.status !== 'Resolved' && req.status !== 'Withdrawn') {
      urgentOpen += 1;
    }
  }
  return {
    total: requests.length,
    submitted,
    underReview,
    inProgress,
    resolved,
    urgentOpen,
  };
}

export function formatKes(amount: number): string {
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}
