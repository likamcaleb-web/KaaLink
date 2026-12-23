import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildFirestoreCommitWrite,
  evaluateInactivityMilestonesServer,
  evaluateInviteGenerateAuthorization,
  evaluateManagementMutationAuthorization,
  evaluateOwnerAccountDeletionEligibility,
  evaluatePlatformAdminAction,
  evaluateResidenceRegistrationEligibility,
  isBootstrapAdminEmailServer,
} from './serverAccessLogic';
import {
  canAccessPlatformAdminPortal,
  canTransitionRegistrationStatus,
  isResidenceOperational,
  resolveEffectiveRole,
} from './kaalinkLogic';

test('server bootstrap admin email check uses server configuration only', () => {
  assert.equal(isBootstrapAdminEmailServer('platform@kaalink.test', 'platform@kaalink.test'), true);
  assert.equal(isBootstrapAdminEmailServer('LIKAMCALEB@GMAIL.COM', 'likamcaleb@gmail.com'), true);
  assert.equal(isBootstrapAdminEmailServer('owner@hostel.ke', 'platform@kaalink.test'), false);
  assert.equal(isBootstrapAdminEmailServer('sec@kaalink.app', 'sec@kaalink.app,ops@kaalink.app'), true);
  assert.equal(isBootstrapAdminEmailServer('platform@kaalink.test', ''), false);
});

test('backend invite code generation blocks students, caretakers, unrelated managers, and suspended residences', () => {
  const studentCheck = evaluateInviteGenerateAuthorization(
    {
      uid: 'student_1',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [],
    },
    'res_a',
    true
  );
  assert.equal(studentCheck.allowed, false);
  assert.equal(studentCheck.status, 403);

  const caretakerCheck = evaluateInviteGenerateAuthorization(
    {
      uid: 'caretaker_1',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [{ residenceId: 'res_a', role: 'caretaker', active: true }],
    },
    'res_a',
    true
  );
  assert.equal(caretakerCheck.allowed, false);
  assert.equal(caretakerCheck.status, 403);

  const crossResidenceOwner = evaluateInviteGenerateAuthorization(
    {
      uid: 'owner_a',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [{ residenceId: 'res_a', role: 'residence_owner', active: true }],
    },
    'res_b',
    true
  );
  assert.equal(crossResidenceOwner.allowed, false);
  assert.equal(crossResidenceOwner.status, 403);

  const suspendedResidenceOwner = evaluateInviteGenerateAuthorization(
    {
      uid: 'owner_a',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [{ residenceId: 'res_a', role: 'residence_owner', active: true }],
    },
    'res_a',
    false
  );
  assert.equal(suspendedResidenceOwner.allowed, false);
  assert.equal(suspendedResidenceOwner.status, 403);

  const authorizedOwner = evaluateInviteGenerateAuthorization(
    {
      uid: 'owner_a',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [{ residenceId: 'res_a', role: 'residence_owner', active: true }],
    },
    'res_a',
    true
  );
  assert.equal(authorizedOwner.allowed, true);
  assert.equal(authorizedOwner.status, 200);
});

test('backend management mutation enforces owner > residence_admin > caretaker role boundaries', () => {
  const adminAppointingOwner = evaluateManagementMutationAuthorization({
    caller: {
      uid: 'res_admin_1',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [{ residenceId: 'res_a', role: 'residence_admin', active: true }],
    },
    residenceId: 'res_a',
    residenceOperational: true,
    action: 'staff_assign',
    targetStaffRole: 'residence_owner',
  });
  assert.equal(adminAppointingOwner.allowed, false);
  assert.equal(adminAppointingOwner.status, 403);

  const ownerAppointingAdmin = evaluateManagementMutationAuthorization({
    caller: {
      uid: 'owner_1',
      emailVerified: true,
      isPlatformAdmin: false,
      accountStatus: 'active',
      staffAssignments: [{ residenceId: 'res_a', role: 'residence_owner', active: true }],
    },
    residenceId: 'res_a',
    residenceOperational: true,
    action: 'staff_assign',
    targetStaffRole: 'residence_admin',
  });
  assert.equal(ownerAppointingAdmin.allowed, true);
});

test('Scenario 1-6: Platform Admin approves/rejects/suspends while student, owner, and unauthorized users are blocked', () => {
  const platformAdmin = {
    uid: 'pa_1',
    emailVerified: true,
    isPlatformAdmin: true,
    accountStatus: 'active' as const,
    staffAssignments: [],
  };

  // Scenario 1: Platform Admin approves pending residence (and duplicate approval is blocked)
  const approvePending = evaluatePlatformAdminAction({
    caller: platformAdmin,
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'approved',
  });
  assert.equal(approvePending.allowed, true);
  assert.equal(approvePending.status, 200);
  assert.equal(canTransitionRegistrationStatus('pending', 'approved', true), true);
  assert.equal(canTransitionRegistrationStatus('approved', 'approved', true), false);

  // Scenario 2: Platform Admin rejects pending residence (requires clear reason >= 5 chars)
  const rejectWithoutReason = evaluatePlatformAdminAction({
    caller: platformAdmin,
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'rejected',
    reason: 'no',
  });
  assert.equal(rejectWithoutReason.allowed, false);
  assert.equal(rejectWithoutReason.status, 400);

  const rejectWithReason = evaluatePlatformAdminAction({
    caller: platformAdmin,
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'rejected',
    reason: 'Incomplete property ownership documentation provided.',
  });
  assert.equal(rejectWithReason.allowed, true);
  assert.equal(canTransitionRegistrationStatus('pending', 'rejected', true), true);

  // Scenario 3: Platform Admin suspends & reactivates approved residence
  const suspendRes = evaluatePlatformAdminAction({
    caller: platformAdmin,
    action: 'toggle_residence_status',
    currentStatus: 'approved',
    nextStatus: 'suspended',
    reason: 'Safety inspection pending renewal.',
  });
  assert.equal(suspendRes.allowed, true);
  assert.equal(isResidenceOperational({ active: false, verificationStatus: 'suspended' }), false);

  const reactivateRes = evaluatePlatformAdminAction({
    caller: platformAdmin,
    action: 'toggle_residence_status',
    currentStatus: 'suspended',
    nextStatus: 'approved',
  });
  assert.equal(reactivateRes.allowed, true);
  assert.equal(isResidenceOperational({ active: true, verificationStatus: 'approved' }), true);

  // Scenario 4: Student cannot approve a residence
  const studentCaller = {
    uid: 'student_1',
    emailVerified: true,
    isPlatformAdmin: false,
    accountStatus: 'active' as const,
    staffAssignments: [],
  };
  const studentApprove = evaluatePlatformAdminAction({
    caller: studentCaller,
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'approved',
  });
  assert.equal(studentApprove.allowed, false);
  assert.equal(studentApprove.status, 403);
  assert.equal(canTransitionRegistrationStatus('pending', 'approved', false), false);
  assert.equal(
    canAccessPlatformAdminPortal(
      resolveEffectiveRole({
        emailVerified: true,
        isPlatformAdminDoc: false,
        membershipStatus: 'approved',
      })
    ),
    false
  );

  // Scenario 5: Residence owner cannot approve their own registration
  const ownerCaller = {
    uid: 'owner_1',
    emailVerified: true,
    isPlatformAdmin: false,
    accountStatus: 'active' as const,
    staffAssignments: [{ residenceId: 'res_a', role: 'residence_owner' as const, active: true }],
  };
  const ownerSelfApprove = evaluatePlatformAdminAction({
    caller: ownerCaller,
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'approved',
  });
  assert.equal(ownerSelfApprove.allowed, false);
  assert.equal(ownerSelfApprove.status, 403);

  // Scenario 6: Unverified or suspended user cannot modify registration status or grant admin role
  const unverifiedApprove = evaluatePlatformAdminAction({
    caller: { ...platformAdmin, emailVerified: false },
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'approved',
  });
  assert.equal(unverifiedApprove.allowed, false);
  assert.equal(unverifiedApprove.status, 401);

  const suspendedAdminApprove = evaluatePlatformAdminAction({
    caller: { ...platformAdmin, accountStatus: 'suspended' },
    action: 'review_registration',
    currentStatus: 'pending',
    nextStatus: 'approved',
  });
  assert.equal(suspendedAdminApprove.allowed, false);
  assert.equal(suspendedAdminApprove.status, 403);
});

test('Scenario 7 & Rules Invariants: firestore.rules enforces atomic approval, bootstrap admin, and strict tenant/role isolation', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // Default deny safety net
  assert.match(rules, /allow read, write: if false;/);

  // Platform admin bootstrap email check is case-insensitive & verified
  assert.match(rules, /request\.auth\.token\.email\.lower\(\) == 'likamcaleb@gmail\.com'/);
  assert.match(rules, /platformAdminDocPath\(request\.auth\.uid\)/);

  // Atomic writeBatch support via isResidenceOperationalAfter(residenceId)
  assert.match(rules, /function isResidenceOperationalAfter\(residenceId\)/);
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/residences\/\$\(residenceId\)\)/);
  assert.match(rules, /\(isPlatformAdmin\(\) &&[\s\S]*incoming\(\)\.role == 'residence_owner' &&[\s\S]*isResidenceOperationalAfter\(incoming\(\)\.residenceId\)\)/);
  assert.match(rules, /\(isPlatformAdmin\(\) && isResidenceOperationalAfter\(residenceId\)/);

  // platformAdmins self-assignment prevention & update immutability
  assert.match(rules, /match \/platformAdmins\/\{userId\}[\s\S]*allow create:[\s\S]*isPlatformAdmin\(\)/);
  assert.match(rules, /match \/platformAdmins\/\{userId\}[\s\S]*allow update:[\s\S]*incoming\(\)\.createdAt == existing\(\)\.createdAt/);

  // residenceRegistrations strict applicant & admin update separation (owners cannot set status to approved)
  assert.match(
    rules,
    /existing\(\)\.applicantUid == request\.auth\.uid &&[\s\S]*existing\(\)\.status == 'info_requested' &&[\s\S]*incoming\(\)\.status == 'pending'/
  );
  assert.match(
    rules,
    /match \/residenceRegistrations\/\{registrationId\}[\s\S]*isPlatformAdmin\(\) &&[\s\S]*incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(/
  );

  // Existing student/residence isolation remains enforced
  assert.match(rules, /function isApprovedResident\(residenceId\)/);
  assert.match(rules, /function isResidenceStaff\(residenceId\)/);
  assert.match(rules, /allow create:[\s\S]*isResidenceOperational\(incoming\(\)\.residenceId\)/);

  // Upgrade 02: Strict Platform Admin isolation from private residence operations
  assert.match(rules, /function hasResidenceReadAccess\(residenceId\)\s*\{\s*return isResidenceStaff\(residenceId\) \|\| isApprovedResident\(residenceId\);/);
  assert.match(rules, /function isNotStudentOnlyAccount\(\)/);
  assert.match(rules, /match \/communityAuthorRecords\/\{recordId\}/);
  assert.match(rules, /match \/communityModerationStates\/\{stateId\}/);
  assert.match(rules, /match \/accountDeletionRequests\/\{requestId\}/);
  assert.match(rules, /operatingStatus != 'permanently_closed'/);
});

test('Upgrade 02 server guards enforce student registration block, sole-owner deletion safeguard, and inactivity closure gating', () => {
  const studentReg = evaluateResidenceRegistrationEligibility({
    uid: 'stu_1',
    emailVerified: true,
    isPlatformAdmin: false,
    accountStatus: 'active',
    accountType: 'student',
    membershipStatus: 'approved',
    staffAssignments: [],
  });
  assert.equal(studentReg.allowed, false);
  assert.equal(studentReg.status, 403);

  const applicantReg = evaluateResidenceRegistrationEligibility({
    uid: 'app_1',
    emailVerified: true,
    isPlatformAdmin: false,
    accountStatus: 'active',
    accountType: 'residence_applicant',
    membershipStatus: 'none',
    staffAssignments: [],
  });
  assert.equal(applicantReg.allowed, true);

  const ownerBlocked = evaluateOwnerAccountDeletionEligibility({
    uid: 'owner_1',
    ownedResidences: [
      { id: 'res_a', name: 'Acacia Ridge', ownerUid: 'owner_1', operatingStatus: 'temporarily_inactive', activeOwnerCount: 1 },
    ],
  });
  assert.equal(ownerBlocked.allowed, false);
  assert.equal(ownerBlocked.status, 409);

  const ownerAllowedAfterClose = evaluateOwnerAccountDeletionEligibility({
    uid: 'owner_1',
    ownedResidences: [
      { id: 'res_a', name: 'Acacia Ridge', ownerUid: 'owner_1', operatingStatus: 'permanently_closed', activeOwnerCount: 1 },
    ],
  });
  assert.equal(ownerAllowedAfterClose.allowed, true);

  const closeNeedsReason = evaluatePlatformAdminAction({
    caller: {
      uid: 'pa_1',
      emailVerified: true,
      isPlatformAdmin: true,
      accountStatus: 'active',
      staffAssignments: [],
    },
    action: 'close_residence',
    reason: 'bad',
  });
  assert.equal(closeNeedsReason.allowed, false);
  assert.equal(closeNeedsReason.status, 400);

  const serverMilestones = evaluateInactivityMilestonesServer(
    {
      operatingStatus: 'temporarily_inactive',
      inactiveSince: '2026-01-01T00:00:00Z',
    },
    Date.parse('2026-04-05T00:00:00Z')
  );
  assert.equal(serverMilestones.dueReminder, 90);
});

test('buildFirestoreCommitWrite encodes server REQUEST_TIME transforms separately from timestampValue fields', () => {
  const patchWrite = buildFirestoreCommitWrite({
    documentName: 'projects/p1/databases/db1/documents/residences/res_1',
    mode: 'patch',
    fields: {
      closureEligibleAt: '2026-07-01T00:00:00.000Z',
      updatedAt: 'ignored-when-server-time',
    },
    timestampFields: ['closureEligibleAt'],
    serverTimeFields: ['updatedAt', 'finalNoticeSentAt'],
  });

  assert.deepEqual(patchWrite.updateMask, { fieldPaths: ['closureEligibleAt'] });
  assert.deepEqual(patchWrite.update.fields, {
    closureEligibleAt: { timestampValue: '2026-07-01T00:00:00.000Z' },
  });
  assert.deepEqual(patchWrite.updateTransforms, [
    { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
    { fieldPath: 'finalNoticeSentAt', setToServerValue: 'REQUEST_TIME' },
  ]);
  assert.deepEqual(patchWrite.currentDocument, { exists: true });

  const createWrite = buildFirestoreCommitWrite({
    documentName: 'projects/p1/databases/db1/documents/notifications/notif_1',
    mode: 'create',
    fields: {
      uid: 'owner_1',
      read: false,
    },
    serverTimeFields: ['createdAt', 'updatedAt'],
  });

  assert.equal(createWrite.updateMask, undefined);
  assert.deepEqual(createWrite.currentDocument, { exists: false });
  assert.deepEqual(createWrite.update.fields, {
    uid: { stringValue: 'owner_1' },
    read: { booleanValue: false },
  });
  assert.deepEqual(createWrite.updateTransforms, [
    { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
    { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
  ]);
});


