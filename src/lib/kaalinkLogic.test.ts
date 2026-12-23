import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessManagementPortal,
  canAccessPlatformAdminPortal,
  canAccessStudentPortal,
  canAccessStudentPreview,
  canApproveMembershipsAndCodes,
  canManageStaffAndSettings,
  canManageStaffRole,
  canModerateCommunity,
  canOwnerDeleteAccount,
  canStudentConfirmResolution,
  canStudentWithdrawRequest,
  canTransitionRegistrationStatus,
  canUserRegisterResidence,
  computeMaintenanceStats,
  computeOccupancyStats,
  computeRoomOccupancyTransitions,
  evaluateInactivityMilestones,
  formatKes,
  formatStudentInstitution,
  isInviteCodeUsable,
  isResidenceOperational,
  isSafeHttpUrl,
  isSafeRelativePath,
  isValidEntityId,
  isValidInviteFormat,
  normalizeInviteCode,
  resolveEffectiveRole,
  resolvePostLoginRoute,
  sanitizePublicCommunityAuthor,
  slugifyResidenceId,
  validateAttachmentFiles,
  validateResidenceRegistration,
} from './kaalinkLogic';
import type { MaintenanceRequestRecord, RoomRecord } from '../types/kaalink';

test('invite code normalization, expiry, revocation, and usage limit validation', () => {
  assert.equal(normalizeInviteCode('  kaa-chiromo-2026! '), 'KAA-CHIROMO-2026');
  assert.equal(isValidInviteFormat('KAA-CHIROMO-2026'), true);
  assert.equal(isValidInviteFormat('ab'), false);
  assert.equal(isValidInviteFormat('INVALID CODE'), false);

  const now = Date.parse('2026-06-01T12:00:00Z');
  assert.equal(
    isInviteCodeUsable({ active: true, usesCount: 1, maxUses: 10, expiresAt: '2026-06-05T00:00:00Z' }, now).usable,
    true
  );
  assert.equal(
    isInviteCodeUsable({ active: false, usesCount: 0, maxUses: 10 }, now).usable,
    false
  );
  assert.equal(
    isInviteCodeUsable({ active: true, usesCount: 10, maxUses: 10 }, now).usable,
    false
  );
  assert.equal(
    isInviteCodeUsable({ active: true, usesCount: 0, maxUses: 10, expiresAt: '2026-05-30T00:00:00Z' }, now).usable,
    false
  );
});

test('entity id, slugification, and safe url/path validation guards against injection', () => {
  assert.equal(isValidEntityId('chiromo_court_01'), true);
  assert.equal(isValidEntityId('bad/path'), false);
  assert.equal(isValidEntityId(''), false);

  const slug = slugifyResidenceId('Savannah Crest Hostel!', 'ab12');
  assert.equal(slug, 'savannah_crest_hostel_ab12');
  assert.equal(isValidEntityId(slug), true);

  assert.equal(isSafeHttpUrl('https://firebasestorage.googleapis.com/v0/b/x/o/photo.jpg'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>'), false);

  assert.equal(isSafeRelativePath('/student/fixit'), '/student/fixit');
  assert.equal(isSafeRelativePath('//evil.example/steal'), '/student');
  assert.equal(isSafeRelativePath('https://evil.example'), '/student');
});

test('multi-institution formatting and attachment validation (including verification PDFs)', () => {
  assert.equal(formatStudentInstitution('Strathmore University', 'BSc. Informatics'), 'Strathmore University · BSc. Informatics');
  assert.equal(formatStudentInstitution('', 'BSc. Nursing'), 'BSc. Nursing');
  assert.equal(formatStudentInstitution('', ''), 'Independent Student');

  assert.deepEqual(
    validateAttachmentFiles([{ name: 'sink.jpg', type: 'image/jpeg', size: 1024 * 500 }]),
    { ok: true }
  );
  assert.deepEqual(
    validateAttachmentFiles([{ name: 'permit.pdf', type: 'application/pdf', size: 1024 * 400 }], true),
    { ok: true }
  );
  assert.equal(
    validateAttachmentFiles([{ name: 'permit.pdf', type: 'application/pdf', size: 1024 * 400 }], false).ok,
    false
  );
  assert.equal(
    validateAttachmentFiles([{ name: 'huge.png', type: 'image/png', size: 6 * 1024 * 1024 }]).ok,
    false
  );
});

test('room occupancy transition checks capacity, maintenance locks, and room moves', () => {
  const rooms: RoomRecord[] = [
    {
      id: 'r1',
      residenceId: 'res1',
      roomNumber: 'A101',
      roomType: 'Single Studio',
      capacity: 1,
      occupiedCount: 0,
      status: 'Available',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    {
      id: 'r2',
      residenceId: 'res1',
      roomNumber: 'A102',
      roomType: 'Shared Twin',
      capacity: 2,
      occupiedCount: 2,
      status: 'Occupied',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    {
      id: 'r3',
      residenceId: 'res1',
      roomNumber: 'A103',
      roomType: 'Bedsitter',
      capacity: 1,
      occupiedCount: 0,
      status: 'Maintenance',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];

  assert.ok(
    computeRoomOccupancyTransitions({
      rooms,
      previousStatus: 'pending',
      nextStatus: 'approved',
      nextRoomId: 'r2',
    }).error
  );

  assert.ok(
    computeRoomOccupancyTransitions({
      rooms,
      previousStatus: 'pending',
      nextStatus: 'approved',
      nextRoomId: 'r3',
    }).error
  );

  const approveOk = computeRoomOccupancyTransitions({
    rooms,
    previousStatus: 'pending',
    nextStatus: 'approved',
    nextRoomId: 'r1',
  });
  assert.equal(approveOk.error, undefined);
  assert.deepEqual(approveOk.updates, [{ roomId: 'r1', occupiedCount: 1, status: 'Occupied' }]);

  const suspendOk = computeRoomOccupancyTransitions({
    rooms,
    previousStatus: 'approved',
    previousRoomId: 'r2',
    nextStatus: 'suspended',
  });
  assert.deepEqual(suspendOk.updates, [{ roomId: 'r2', occupiedCount: 1, status: 'Available' }]);
});

test('maintenance lifecycle rules enforce student permissions', () => {
  assert.equal(canStudentWithdrawRequest('Submitted'), true);
  assert.equal(canStudentWithdrawRequest('Under Review'), true);
  assert.equal(canStudentWithdrawRequest('In Progress'), false);
  assert.equal(canStudentWithdrawRequest('Resolved'), false);

  assert.equal(canStudentConfirmResolution('Resolved', false), true);
  assert.equal(canStudentConfirmResolution('Resolved', true), false);
  assert.equal(canStudentConfirmResolution('In Progress', false), false);
});

test('5-role RBAC hierarchy, suspended user isolation, and post-login routing', () => {
  const unverified = resolveEffectiveRole({
    emailVerified: false,
    isPlatformAdminDoc: true,
    membershipStatus: 'approved',
  });
  assert.equal(unverified, 'guest');

  const suspendedUser = resolveEffectiveRole({
    emailVerified: true,
    isPlatformAdminDoc: false,
    accountStatus: 'suspended',
    staffRole: 'residence_owner',
    staffActive: true,
    membershipStatus: 'approved',
  });
  assert.equal(suspendedUser, 'guest');
  assert.equal(canAccessManagementPortal(suspendedUser), false);
  assert.equal(canAccessStudentPortal(suspendedUser, 'approved', 'suspended'), false);

  const platformAdmin = resolveEffectiveRole({
    emailVerified: true,
    isPlatformAdminDoc: true,
    membershipStatus: 'none',
  });
  assert.equal(platformAdmin, 'platform_admin');
  assert.equal(canAccessPlatformAdminPortal(platformAdmin), true);
  // Platform Admin has NO implicit Residence Management access without explicit active staff assignment
  assert.equal(canAccessManagementPortal(platformAdmin, false), false);
  assert.equal(canManageStaffAndSettings(platformAdmin), false);
  assert.equal(canAccessManagementPortal(platformAdmin, true), true);
  assert.equal(canManageStaffAndSettings(platformAdmin, 'residence_owner'), true);

  const owner = resolveEffectiveRole({
    emailVerified: true,
    isPlatformAdminDoc: false,
    staffRole: 'residence_owner',
    staffActive: true,
    membershipStatus: 'none',
  });
  assert.equal(owner, 'residence_owner');
  assert.equal(canAccessPlatformAdminPortal(owner), false);
  assert.equal(canAccessManagementPortal(owner), true);
  assert.equal(canManageStaffAndSettings(owner), true);
  assert.equal(canApproveMembershipsAndCodes(owner), true);
  assert.equal(canManageStaffRole({ actorRole: owner, targetRole: 'residence_admin' }), true);
  assert.equal(canManageStaffRole({ actorRole: owner, targetRole: 'caretaker' }), true);

  const resAdmin = resolveEffectiveRole({
    emailVerified: true,
    isPlatformAdminDoc: false,
    staffRole: 'residence_admin',
    staffActive: true,
    membershipStatus: 'none',
  });
  assert.equal(canManageStaffRole({ actorRole: resAdmin, targetRole: 'residence_owner' }), false);
  assert.equal(canManageStaffRole({ actorRole: resAdmin, targetRole: 'caretaker' }), true);

  const caretaker = resolveEffectiveRole({
    emailVerified: true,
    isPlatformAdminDoc: false,
    staffRole: 'caretaker',
    staffActive: true,
    membershipStatus: 'none',
  });
  assert.equal(caretaker, 'caretaker');
  assert.equal(canAccessManagementPortal(caretaker), true);
  assert.equal(canManageStaffAndSettings(caretaker), false);
  assert.equal(canApproveMembershipsAndCodes(caretaker), false);
  assert.equal(canManageStaffRole({ actorRole: caretaker, targetRole: 'caretaker' }), false);

  const pendingStudent = resolveEffectiveRole({
    emailVerified: true,
    isPlatformAdminDoc: false,
    membershipStatus: 'pending',
  });
  assert.equal(pendingStudent, 'student');
  assert.equal(canAccessPlatformAdminPortal(pendingStudent), false);
  assert.equal(canAccessManagementPortal(pendingStudent), false);
  assert.equal(canAccessStudentPortal(pendingStudent, 'pending'), false);
  assert.equal(canAccessStudentPortal(pendingStudent, 'approved'), true);

  // Automatic post-login routing
  assert.equal(
    resolvePostLoginRoute({
      effectiveRole: 'platform_admin',
      membershipStatus: 'none',
      hasActiveStaff: false,
      isPlatformAdmin: true,
    }),
    '/platform-admin'
  );
  assert.equal(
    resolvePostLoginRoute({
      effectiveRole: 'residence_owner',
      membershipStatus: 'none',
      hasActiveStaff: true,
      isPlatformAdmin: false,
    }),
    '/management'
  );
  assert.equal(
    resolvePostLoginRoute({
      effectiveRole: 'student',
      membershipStatus: 'approved',
      hasActiveStaff: false,
      isPlatformAdmin: false,
    }),
    '/student'
  );
  assert.equal(
    resolvePostLoginRoute({
      effectiveRole: 'residence_owner',
      membershipStatus: 'approved',
      hasActiveStaff: true,
      isPlatformAdmin: false,
    }),
    '/portals'
  );
  // Student accounts cannot redirect into /register-residence; fresh residence applicants can
  assert.equal(
    resolvePostLoginRoute({
      effectiveRole: 'student',
      membershipStatus: 'none',
      accountType: 'student',
      hasActiveStaff: false,
      isPlatformAdmin: false,
      requestedNext: '/register-residence',
    }),
    '/onboarding'
  );
  assert.equal(
    resolvePostLoginRoute({
      effectiveRole: 'student',
      membershipStatus: 'none',
      accountType: 'residence_applicant',
      hasActiveStaff: false,
      isPlatformAdmin: false,
      requestedNext: '/register-residence',
    }),
    '/register-residence'
  );
});

test('residence registration validation, operational checks, and status transitions', () => {
  const validReg = validateResidenceRegistration({
    residenceName: 'Acacia Ridge Residence',
    propertyType: 'Student Hostel',
    area: 'Madaraka',
    city: 'Nairobi',
    address: 'Ole Sangale Link Road, Plot 18',
    contactPhone: '+254711223344',
    contactEmail: 'office@acaciaridge.ke',
    ownerName: 'Grace Wanjiku',
    ownerPhone: '+254722110099',
    ownerRoleTitle: 'Property Owner',
    buildingCount: 2,
    buildings: ['North Wing', 'South Wing'],
    approximateRooms: 40,
    totalBedCapacity: 60,
    facilities: ['High-Speed Wi-Fi', '24/7 Security & CCTV'],
    description: 'Secure student residence located 5 minutes from campus transit stops.',
    supportingInfo: 'Business registration BRS-2024-9910 and Nairobi County hostel inspection ref.',
  });
  assert.deepEqual(validReg, { ok: true });

  const invalidCapacity = validateResidenceRegistration({
    residenceName: 'Acacia Ridge Residence',
    propertyType: 'Student Hostel',
    area: 'Madaraka',
    city: 'Nairobi',
    address: 'Ole Sangale Link Road',
    contactPhone: '+254711223344',
    contactEmail: 'office@acaciaridge.ke',
    ownerName: 'Grace Wanjiku',
    ownerPhone: '+254722110099',
    ownerRoleTitle: 'Property Owner',
    buildingCount: 1,
    buildings: ['Main'],
    approximateRooms: 40,
    totalBedCapacity: 20, // Less than rooms
    facilities: [],
    description: 'Secure student residence located 5 minutes from campus transit stops.',
    supportingInfo: 'Business registration BRS-2024-9910',
  });
  assert.equal(invalidCapacity.ok, false);

  assert.equal(canTransitionRegistrationStatus('pending', 'approved', false), false);
  assert.equal(canTransitionRegistrationStatus('pending', 'approved', true), true);
  assert.equal(canTransitionRegistrationStatus('info_requested', 'pending', false), true);
  assert.equal(canTransitionRegistrationStatus('approved', 'suspended', true), true);
  assert.equal(canTransitionRegistrationStatus('suspended', 'approved', true), true);

  assert.equal(isResidenceOperational({ active: true, verificationStatus: 'approved' }), true);
  assert.equal(isResidenceOperational({ active: false, verificationStatus: 'suspended' }), false);
  assert.equal(isResidenceOperational({ active: true, verificationStatus: 'pending' }), false);
});

test('occupancy and maintenance stats aggregate accurately', () => {
  const rooms: RoomRecord[] = [
    {
      id: 'r1',
      residenceId: 'res1',
      roomNumber: 'A101',
      roomType: 'Single Studio',
      capacity: 1,
      occupiedCount: 1,
      status: 'Occupied',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    {
      id: 'r2',
      residenceId: 'res1',
      roomNumber: 'A102',
      roomType: 'Shared Twin',
      capacity: 2,
      occupiedCount: 1,
      status: 'Available',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    {
      id: 'r3',
      residenceId: 'res1',
      roomNumber: 'A103',
      roomType: 'Bedsitter',
      capacity: 1,
      occupiedCount: 0,
      status: 'Maintenance',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];
  const occ = computeOccupancyStats(rooms);
  assert.deepEqual(occ, {
    totalCapacity: 4,
    occupiedBeds: 2,
    occupancyRate: 50,
    availableRooms: 1,
  });

  const tickets: MaintenanceRequestRecord[] = [
    {
      id: 'm1',
      residenceId: 'res1',
      uid: 'u1',
      studentName: 'Amina',
      roomNumber: 'A101',
      category: 'Plumbing',
      title: 'Shower leak',
      description: 'Water dripping continuously.',
      priority: 'Urgent',
      status: 'Submitted',
      studentConfirmed: false,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    {
      id: 'm2',
      residenceId: 'res1',
      uid: 'u2',
      studentName: 'Brian',
      roomNumber: 'A102',
      category: 'Electrical',
      title: 'Socket spark',
      description: 'Desk outlet loose.',
      priority: 'Urgent',
      status: 'Resolved',
      studentConfirmed: true,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];
  const mStats = computeMaintenanceStats(tickets);
  assert.deepEqual(mStats, {
    total: 2,
    submitted: 1,
    underReview: 0,
    inProgress: 0,
    resolved: 1,
    urgentOpen: 1,
  });
  assert.equal(formatKes(14500), 'KES 14,500');
});

test('Upgrade 02: student preview, community moderation, registration eligibility, and author sanitization', () => {
  // Student Preview access
  assert.equal(
    canAccessStudentPreview({ staffRole: 'residence_owner', staffActive: true }),
    true
  );
  assert.equal(
    canAccessStudentPreview({ staffRole: 'residence_admin', staffActive: true }),
    true
  );
  assert.equal(
    canAccessStudentPreview({ staffRole: 'caretaker', staffActive: true, canPreviewStudent: false }),
    false
  );
  assert.equal(
    canAccessStudentPreview({ staffRole: 'caretaker', staffActive: true, canPreviewStudent: true }),
    true
  );
  assert.equal(
    canAccessStudentPreview({
      staffRole: 'residence_owner',
      staffActive: true,
      accountStatus: 'suspended',
    }),
    false
  );

  // Community moderation permissions
  assert.equal(canModerateCommunity('residence_owner'), true);
  assert.equal(canModerateCommunity('residence_admin'), true);
  assert.equal(canModerateCommunity('caretaker'), false);
  assert.equal(canModerateCommunity('student'), false);
  assert.equal(canModerateCommunity('platform_admin'), false);

  // Student accounts blocked from registering residences
  assert.equal(
    canUserRegisterResidence({
      emailVerified: true,
      accountStatus: 'active',
      accountType: 'student',
      membershipStatus: 'approved',
      hasActiveStaff: false,
    }).allowed,
    false
  );
  assert.equal(
    canUserRegisterResidence({
      emailVerified: true,
      accountStatus: 'active',
      accountType: 'residence_applicant',
      membershipStatus: 'none',
      hasActiveStaff: false,
    }).allowed,
    true
  );

  // Anonymous & management author sanitization
  const anon = sanitizePublicCommunityAuthor({
    isAnonymous: true,
    uid: 'secret_student_uid',
    displayName: 'Amina Mwangi',
    roomNumber: 'B-204',
  });
  assert.deepEqual(anon, {
    authorUid: 'anonymous',
    authorName: 'Anonymous Member',
    authorRoom: undefined,
    isAnonymous: true,
    authorType: 'anonymous',
  });

  const mgmt = sanitizePublicCommunityAuthor({
    isAnonymous: false,
    authorType: 'management',
    uid: 'owner_uid',
    displayName: 'Grace Wanjiku',
  });
  assert.equal(mgmt.authorName, 'Residence Management');
  assert.equal(mgmt.authorType, 'management');

  const deleted = sanitizePublicCommunityAuthor({
    isAnonymous: false,
    authorType: 'deleted',
    uid: 'any_uid',
    displayName: 'Any Name',
  });
  assert.equal(deleted.authorUid, 'deleted');
  assert.equal(deleted.authorName, 'Deleted Member');
});

test('Upgrade 02: 6-month inactivity milestones and sole-owner account deletion protection', () => {
  const anchor = Date.parse('2026-01-01T00:00:00Z');
  const day = 86_400_000;

  assert.equal(
    isResidenceOperational({
      active: false,
      verificationStatus: 'approved',
      operatingStatus: 'temporarily_inactive',
    }),
    false
  );
  assert.equal(
    isResidenceOperational({
      active: true,
      verificationStatus: 'approved',
      operatingStatus: 'permanently_closed',
    }),
    false
  );

  const at35Days = evaluateInactivityMilestones(
    { operatingStatus: 'temporarily_inactive', inactiveSince: '2026-01-01T00:00:00Z' },
    anchor + 35 * day
  );
  assert.equal(at35Days.dueReminder, 30);
  assert.equal(at35Days.eligibleForClosureReview, false);

  const at185Days = evaluateInactivityMilestones(
    {
      operatingStatus: 'temporarily_inactive',
      inactiveSince: '2026-01-01T00:00:00Z',
      reminder30SentAt: '2026-02-01T00:00:00Z',
      reminder90SentAt: '2026-04-02T00:00:00Z',
      reminder150SentAt: '2026-06-01T00:00:00Z',
    },
    anchor + 185 * day
  );
  assert.equal(at185Days.dueReminder, 'final');
  assert.equal(at185Days.eligibleForClosureReview, true);
  assert.equal(at185Days.eligibleForFinalClosure, false);

  const afterGrace = evaluateInactivityMilestones(
    {
      operatingStatus: 'temporarily_inactive',
      inactiveSince: '2026-01-01T00:00:00Z',
      reminder30SentAt: '2026-02-01T00:00:00Z',
      reminder90SentAt: '2026-04-02T00:00:00Z',
      reminder150SentAt: '2026-06-01T00:00:00Z',
      finalNoticeSentAt: '2026-07-05T00:00:00Z',
      closureGraceDeadline: '2026-07-19T00:00:00Z',
    },
    Date.parse('2026-07-20T00:00:00Z')
  );
  assert.equal(afterGrace.eligibleForFinalClosure, true);

  // Sole owner deletion safeguard
  const blocked = canOwnerDeleteAccount({
    uid: 'owner_1',
    ownedResidences: [
      { id: 'res_1', name: 'Chiromo Court', ownerUid: 'owner_1', operatingStatus: 'active', activeOwnerCount: 1 },
    ],
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.blockingResidences.length, 1);

  const allowedClosedOrTransferred = canOwnerDeleteAccount({
    uid: 'owner_1',
    ownedResidences: [
      { id: 'res_1', name: 'Chiromo Court', ownerUid: 'owner_1', operatingStatus: 'permanently_closed' },
      { id: 'res_2', name: 'Acacia Ridge', ownerUid: 'owner_2', operatingStatus: 'active', activeOwnerCount: 2 },
    ],
  });
  assert.equal(allowedClosedOrTransferred.allowed, true);
});

