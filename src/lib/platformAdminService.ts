import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  canTransitionRegistrationStatus,
  evaluateInactivityMilestones,
  sanitizeText,
  slugifyResidenceId,
} from './kaalinkLogic';
import type {
  AccountStatus,
  AuditLogRecord,
  PlatformAdminRecord,
  Residence,
  ResidenceRegistrationRecord,
  UserProfile,
  VerificationHistoryEntry,
  VerificationStatus,
} from '../types/kaalink';

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function normalizeActorName(primary?: string, fallback?: string | null): string {
  const cleaned = sanitizeText(primary || fallback || 'Platform Admin', 80);
  return cleaned.length >= 2 ? cleaned : 'Platform Admin';
}

export interface PlatformSnapshot {
  registrations: ResidenceRegistrationRecord[];
  residences: Residence[];
  users: UserProfile[];
  platformAdmins: PlatformAdminRecord[];
  auditLogs: AuditLogRecord[];
}

async function authorizePlatformAction(
  user: User,
  payload: {
    action:
      | 'review_registration'
      | 'toggle_residence_status'
      | 'manage_platform_admin'
      | 'process_inactivity'
      | 'close_residence';
    currentStatus?: VerificationStatus;
    nextStatus?: VerificationStatus;
    reason?: string;
  }
) {
  const token = await user.getIdToken();
  const resp = await fetch('/api/platform-admin/authorize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as { ok?: boolean; error?: string };
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Platform administrator authorization check failed.');
  }
}

export async function fetchPlatformGovernanceData(): Promise<PlatformSnapshot> {
  try {
    const [regSnap, resSnap, userSnap, adminSnap, targetLogSnap, platformLogSnap] = await Promise.all([
      getDocs(query(collection(db, 'residenceRegistrations'), limit(100))),
      getDocs(query(collection(db, 'residences'), limit(100))),
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'platformAdmins'), limit(50))),
      getDocs(
        query(
          collection(db, 'auditLogs'),
          where('targetCollection', 'in', [
            'residences',
            'residenceRegistrations',
            'users',
            'platformAdmins',
            'accountDeletionRequests',
          ]),
          limit(100)
        )
      ),
      getDocs(query(collection(db, 'auditLogs'), where('residenceId', '==', 'platform'), limit(60))),
    ]);

    const logMap = new Map<string, AuditLogRecord>();
    for (const d of [...targetLogSnap.docs, ...platformLogSnap.docs]) {
      logMap.set(d.id, {
        id: d.id,
        ...(d.data() as Omit<AuditLogRecord, 'id'>),
        createdAt: tsToIso(d.data().createdAt),
      });
    }

    return {
      registrations: regSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ResidenceRegistrationRecord, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      residences: resSnap.docs
        .map((d) => ({
          ...(d.data() as Residence),
          id: d.id,
          inactiveSince: d.data().inactiveSince ? tsToIso(d.data().inactiveSince) : undefined,
          reminder30SentAt: d.data().reminder30SentAt ? tsToIso(d.data().reminder30SentAt) : undefined,
          reminder90SentAt: d.data().reminder90SentAt ? tsToIso(d.data().reminder90SentAt) : undefined,
          reminder150SentAt: d.data().reminder150SentAt ? tsToIso(d.data().reminder150SentAt) : undefined,
          closureEligibleAt: d.data().closureEligibleAt ? tsToIso(d.data().closureEligibleAt) : undefined,
          finalNoticeSentAt: d.data().finalNoticeSentAt ? tsToIso(d.data().finalNoticeSentAt) : undefined,
          closureGraceDeadline: d.data().closureGraceDeadline ? tsToIso(d.data().closureGraceDeadline) : undefined,
          closedAt: d.data().closedAt ? tsToIso(d.data().closedAt) : undefined,
          retentionHoldUntil: d.data().retentionHoldUntil ? tsToIso(d.data().retentionHoldUntil) : undefined,
          pendingReactivationRequestedAt: d.data().pendingReactivationRequestedAt
            ? tsToIso(d.data().pendingReactivationRequestedAt)
            : undefined,
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      users: userSnap.docs
        .map((d) => ({
          ...(d.data() as UserProfile),
          uid: d.id,
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      platformAdmins: adminSnap.docs.map((d) => ({
        ...(d.data() as PlatformAdminRecord),
        uid: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: d.data().updatedAt ? tsToIso(d.data().updatedAt) : undefined,
      })),
      auditLogs: Array.from(logMap.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'platformAdminSnapshot');
  }
}

export async function reviewResidenceRegistration(params: {
  adminUser: User;
  adminName: string;
  registration: ResidenceRegistrationRecord;
  decision: 'approved' | 'rejected' | 'info_requested';
  notes?: string;
}): Promise<{ approvedResidenceId?: string }> {
  const { adminUser, adminName, registration, decision, notes = '' } = params;

  if (!canTransitionRegistrationStatus(registration.status, decision, true)) {
    throw new Error(
      `Cannot update registration from "${registration.status.replace('_', ' ')}" to "${decision.replace('_', ' ')}".`
    );
  }

  await authorizePlatformAction(adminUser, {
    action: 'review_registration',
    currentStatus: registration.status,
    nextStatus: decision,
    reason: notes,
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);
  const cleanNotes = sanitizeText(notes, 600);
  const nowIso = new Date().toISOString();

  const historyEntry: VerificationHistoryEntry = {
    action:
      decision === 'approved'
        ? 'APPROVED'
        : decision === 'rejected'
        ? 'REJECTED'
        : 'INFO_REQUESTED',
    actorUid: adminUser.uid,
    actorName: cleanActorName,
    statusTo: decision,
    note:
      cleanNotes ||
      (decision === 'approved'
        ? 'Residence registration verified and approved for operation.'
        : 'Verification status updated.'),
    createdAt: nowIso,
  };

  const nextHistory = [...(registration.history || []), historyEntry].slice(-50);

  try {
    const batch = writeBatch(db);
    let createdResidenceId: string | undefined;

    if (decision === 'approved') {
      // Prevent duplicate residence creation if a linked residence already exists
      const existingLinkedSnap = await getDocs(
        query(collection(db, 'residences'), where('registrationId', '==', registration.id), limit(1))
      );
      let residenceAlreadyExists = !existingLinkedSnap.empty;
      if (!existingLinkedSnap.empty) {
        createdResidenceId = existingLinkedSnap.docs[0].id;
      } else if (registration.approvedResidenceId) {
        createdResidenceId = registration.approvedResidenceId;
        const directResSnap = await getDoc(doc(db, 'residences', createdResidenceId));
        residenceAlreadyExists = directResSnap.exists();
      } else {
        createdResidenceId = slugifyResidenceId(
          registration.residenceName,
          registration.id.slice(0, 5)
        );
        const slugResSnap = await getDoc(doc(db, 'residences', createdResidenceId));
        residenceAlreadyExists = slugResSnap.exists();
      }

      const safeResidenceName = (() => {
        const val = sanitizeText(registration.residenceName || '', 120);
        return val.length >= 2 ? val : 'KaaLink Residence';
      })();
      const safeArea = (() => {
        const val = sanitizeText(registration.area || '', 80);
        return val.length >= 2 ? val : 'Central';
      })();
      const safeCity = (() => {
        const val = sanitizeText(registration.city || '', 60);
        return val.length >= 2 ? val : 'Nairobi';
      })();
      const safeAddress = (() => {
        const val = sanitizeText(registration.address || '', 180);
        return val.length >= 3 ? val : 'Residence Address';
      })();
      const safeOwnerName = (() => {
        const val = sanitizeText(registration.ownerName || '', 80);
        return val.length >= 2 ? val : 'Residence Owner';
      })();
      const safeBuildingCount = Math.max(
        1,
        Math.min(50, Math.round(Number(registration.buildingCount) || 1))
      );
      const safeTotalRooms = Math.max(
        1,
        Math.min(5000, Math.round(Number(registration.approximateRooms) || 1))
      );
      const safeTotalBedCapacity = Math.max(
        1,
        Math.min(20000, Math.round(Number(registration.totalBedCapacity) || safeTotalRooms))
      );
      const rawBuildings = Array.isArray(registration.buildings)
        ? registration.buildings.map((b) => sanitizeText(String(b), 60)).filter(Boolean).slice(0, 50)
        : [];
      const safeBuildings = rawBuildings.length > 0 ? rawBuildings : ['Main Building'];
      const safeFacilities = Array.isArray(registration.facilities)
        ? registration.facilities.map((f) => sanitizeText(String(f), 60)).filter(Boolean).slice(0, 30)
        : [];

      const resRef = doc(db, 'residences', createdResidenceId);
      const residenceFields: Record<string, unknown> = {
        id: createdResidenceId,
        name: safeResidenceName,
        area: safeArea,
        city: safeCity,
        address: safeAddress,
        description: sanitizeText(registration.description || '', 1000),
        propertyType: sanitizeText(registration.propertyType || 'Student Hostel', 80),
        contactPhone: sanitizeText(registration.contactPhone || '', 32),
        contactEmail: sanitizeText(registration.contactEmail || '', 160),
        ownerName: safeOwnerName,
        buildingCount: safeBuildingCount,
        buildings: safeBuildings,
        totalRooms: safeTotalRooms,
        totalBedCapacity: safeTotalBedCapacity,
        facilities: safeFacilities,
        active: true,
        verificationStatus: 'approved',
        operatingStatus: 'active',
        suspensionReason: '',
        registrationId: registration.id,
        approvedBy: adminUser.uid,
        approvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (residenceAlreadyExists) {
        batch.update(resRef, residenceFields);
      } else {
        batch.set(resRef, {
          ...residenceFields,
          occupiedRooms: 0,
          ownerUid: registration.applicantUid,
          createdAt: serverTimestamp(),
        });
      }

      // Grant the verified applicant `residence_owner` role for their approved property ONLY
      // (Firestore rules permit Platform Admin only on initial staff creation, not updates)
      const staffDocId = `${createdResidenceId}_${registration.applicantUid}`;
      const staffRef = doc(db, 'staff', staffDocId);
      const staffSnap = await getDoc(staffRef);
      const staffEmail = sanitizeText(
        registration.applicantEmail || registration.contactEmail || '',
        160
      );
      if (!staffSnap.exists()) {
        batch.set(staffRef, {
          uid: registration.applicantUid,
          residenceId: createdResidenceId,
          displayName: safeOwnerName,
          ...(staffEmail ? { staffEmail } : {}),
          role: 'residence_owner',
          active: true,
          assignedBy: adminUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Initialize operational residence settings (preserve existing if already initialized)
      const settingsRef = doc(db, 'residenceSettings', createdResidenceId);
      const settingsSnap = await getDoc(settingsRef);
      if (!settingsSnap.exists()) {
        batch.set(settingsRef, {
          residenceId: createdResidenceId,
          wifiSsid: `${safeResidenceName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18) || 'KaaLink'}_WiFi`,
          wifiPasswordHint: 'Issued at residence office upon check-in',
          caretakerName: safeOwnerName,
          caretakerPhone: sanitizeText(registration.contactPhone || '', 32),
          securityPhone: sanitizeText(registration.ownerPhone || '', 32),
          officeHours: 'Mon–Sat · 08:00 – 18:00',
          rules: ['Quiet hours 22:30 – 06:30', 'All guests sign in at security desk'],
          facilities: safeFacilities,
          schedules: ['Reception open daily during office hours'],
          updatedBy: adminUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const regUpdate: Record<string, unknown> = {
      status: decision,
      reviewerUid: adminUser.uid,
      reviewerName: cleanActorName,
      reviewedAt: serverTimestamp(),
      history: nextHistory,
      updatedAt: serverTimestamp(),
    };
    if (decision === 'approved') {
      regUpdate.approvedAt = serverTimestamp();
    } else if (decision === 'rejected') {
      regUpdate.rejectedAt = serverTimestamp();
    }
    if (cleanNotes) regUpdate.reviewNotes = cleanNotes;
    if (createdResidenceId) regUpdate.approvedResidenceId = createdResidenceId;

    batch.update(doc(db, 'residenceRegistrations', registration.id), regUpdate);

    const notifTitle = sanitizeText(
      decision === 'approved'
        ? `Residence Approved: ${registration.residenceName}`
        : decision === 'info_requested'
        ? `More Info Requested: ${registration.residenceName}`
        : `Application Update: ${registration.residenceName}`,
      120
    );
    const notifBody = sanitizeText(
      decision === 'approved'
        ? 'Your property is now live on KaaLink! Sign in to open the Management Portal.'
        : cleanNotes || `Your residence application status changed to ${decision}.`,
      360
    );

    batch.set(doc(collection(db, 'notifications')), {
      uid: registration.applicantUid,
      ...(createdResidenceId ? { residenceId: createdResidenceId } : {}),
      type: 'platform',
      title: notifTitle.length >= 2 ? notifTitle : 'Residence Application Update',
      body: notifBody.length >= 2 ? notifBody : 'Verification status updated.',
      link: decision === 'approved' ? '/management' : '/register-residence',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'auditLogs')), {
      residenceId: createdResidenceId || 'platform',
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action:
        decision === 'approved'
          ? 'RESIDENCE_APPROVED'
          : decision === 'rejected'
          ? 'RESIDENCE_REJECTED'
          : 'RESIDENCE_INFO_REQUESTED',
      targetCollection: 'residenceRegistrations',
      targetId: registration.id,
      summary: sanitizeText(
        `${decision.toUpperCase()} ${registration.residenceName}${cleanNotes ? ` · ${cleanNotes}` : ''}`,
        300
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return { approvedResidenceId: createdResidenceId };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `residenceRegistrations/${registration.id}`);
  }
}

export async function toggleResidenceOperationalStatus(params: {
  adminUser: User;
  adminName: string;
  residence: Residence;
  suspend: boolean;
  reason?: string;
}): Promise<void> {
  const { adminUser, adminName, residence, suspend, reason = '' } = params;
  const cleanReason = sanitizeText(reason, 300);
  if (suspend && cleanReason.length < 5) {
    throw new Error('Provide a suspension reason (at least 5 characters).');
  }

  await authorizePlatformAction(adminUser, {
    action: 'toggle_residence_status',
    currentStatus: residence.verificationStatus || 'approved',
    nextStatus: suspend ? 'suspended' : 'approved',
    reason: cleanReason,
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);

  try {
    const batch = writeBatch(db);
    const residenceUpdate: Record<string, unknown> = {
      active: !suspend,
      verificationStatus: suspend ? 'suspended' : 'approved',
      suspensionReason: suspend ? cleanReason : '',
      updatedAt: serverTimestamp(),
    };
    if (suspend) {
      residenceUpdate.suspendedBy = adminUser.uid;
      residenceUpdate.suspendedAt = serverTimestamp();
    } else {
      residenceUpdate.approvedBy = adminUser.uid;
      residenceUpdate.approvedAt = serverTimestamp();
    }

    batch.update(doc(db, 'residences', residence.id), residenceUpdate);

    const notifTitle = sanitizeText(
      suspend ? `Residence Suspended: ${residence.name}` : `Residence Reactivated: ${residence.name}`,
      120
    );
    const notifBody = sanitizeText(
      suspend
        ? `Operations paused: ${cleanReason}`
        : `${residence.name} has been reactivated by KaaLink Platform Administration.`,
      360
    );

    batch.set(doc(collection(db, 'notifications')), {
      uid: residence.ownerUid,
      residenceId: residence.id,
      type: 'platform',
      title: notifTitle.length >= 2 ? notifTitle : 'Residence Status Update',
      body: notifBody.length >= 2 ? notifBody : 'Residence status updated.',
      link: '/management',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'auditLogs')), {
      residenceId: residence.id,
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action: suspend ? 'RESIDENCE_SUSPENDED' : 'RESIDENCE_REACTIVATED',
      targetCollection: 'residences',
      targetId: residence.id,
      summary: sanitizeText(
        `${suspend ? 'Suspended' : 'Reactivated'} ${residence.name}${cleanReason ? ` · ${cleanReason}` : ''}`,
        300
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `residences/${residence.id}`);
  }
}

export async function toggleUserAccountStatus(params: {
  adminUser: User;
  adminName: string;
  targetUser: UserProfile;
  nextStatus: AccountStatus;
}): Promise<void> {
  const { adminUser, adminName, targetUser, nextStatus } = params;
  if (targetUser.uid === adminUser.uid && nextStatus === 'suspended') {
    throw new Error('You cannot suspend your own active platform administrator account.');
  }

  await authorizePlatformAction(adminUser, {
    action: 'manage_platform_admin',
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      accountStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'auditLogs'), {
      residenceId: targetUser.activeResidenceId || 'platform',
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action: nextStatus === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      targetCollection: 'users',
      targetId: targetUser.uid,
      summary: sanitizeText(
        `${nextStatus === 'suspended' ? 'Suspended' : 'Reactivated'} user ${targetUser.displayName}`,
        300
      ),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function upsertPlatformAdminGrant(params: {
  adminUser: User;
  adminName: string;
  targetUid: string;
  targetEmail: string;
  targetDisplayName?: string;
  active: boolean;
}): Promise<void> {
  const { adminUser, adminName, targetUid, targetEmail, targetDisplayName, active } = params;
  const cleanUid = sanitizeText(targetUid, 128);
  const cleanEmail = sanitizeText(targetEmail, 160);
  if (!cleanUid || !cleanEmail.includes('@')) {
    throw new Error('Valid User UID and email are required.');
  }
  if (cleanUid === adminUser.uid && !active) {
    throw new Error('You cannot revoke your own Platform Administrator access.');
  }

  await authorizePlatformAction(adminUser, {
    action: 'manage_platform_admin',
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);
  const cleanDisplayName = sanitizeText(
    targetDisplayName || cleanEmail.split('@')[0] || 'Platform Admin',
    80
  );
  const adminRef = doc(db, 'platformAdmins', cleanUid);

  try {
    const existingAdminSnap = await getDoc(adminRef);
    if (existingAdminSnap.exists()) {
      await updateDoc(adminRef, {
        email: cleanEmail,
        displayName: cleanDisplayName.length >= 2 ? cleanDisplayName : 'Platform Admin',
        active,
        assignedBy: adminUser.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(adminRef, {
        uid: cleanUid,
        email: cleanEmail,
        displayName: cleanDisplayName.length >= 2 ? cleanDisplayName : 'Platform Admin',
        active,
        assignedBy: adminUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'auditLogs'), {
      residenceId: 'platform',
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action: active ? 'PLATFORM_ADMIN_GRANTED' : 'PLATFORM_ADMIN_REVOKED',
      targetCollection: 'platformAdmins',
      targetId: cleanUid,
      summary: sanitizeText(`${active ? 'Granted' : 'Revoked'} Platform Admin access for ${cleanEmail}`, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `platformAdmins/${cleanUid}`);
  }
}

export async function runInactivitySweep(adminUser: User): Promise<{
  checkedCount: number;
  processed: Array<{ residenceId: string; name: string; inactiveDays: number; actionTaken: string }>;
}> {
  const token = await adminUser.getIdToken();
  const resp = await fetch('/api/residences/process-inactivity', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  });
  const data = (await resp.json()) as {
    ok?: boolean;
    checkedCount?: number;
    processed?: Array<{ residenceId: string; name: string; inactiveDays: number; actionTaken: string }>;
    error?: string;
  };
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Unable to process residence inactivity sweep.');
  }
  return {
    checkedCount: data.checkedCount || 0,
    processed: data.processed || [],
  };
}

export async function approveResidenceReactivation(params: {
  adminUser: User;
  adminName: string;
  residence: Residence;
  notes?: string;
}): Promise<void> {
  const { adminUser, adminName, residence, notes = '' } = params;
  const cleanNotes = sanitizeText(notes, 400);
  await authorizePlatformAction(adminUser, {
    action: 'toggle_residence_status',
    currentStatus: residence.verificationStatus || 'approved',
    nextStatus: 'approved',
    reason: cleanNotes,
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'residences', residence.id), {
      active: true,
      verificationStatus: 'approved',
      operatingStatus: 'active',
      suspensionReason: '',
      reactivationNotes: cleanNotes || 'Reactivated by KaaLink Platform Administration.',
      approvedBy: adminUser.uid,
      approvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'notifications')), {
      uid: residence.ownerUid,
      residenceId: residence.id,
      type: 'platform',
      title: sanitizeText(`Residence Reactivated: ${residence.name}`, 120),
      body: sanitizeText(
        `${residence.name} has been restored to active operation on KaaLink.`,
        360
      ),
      link: '/management/settings',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'auditLogs')), {
      residenceId: residence.id,
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action: 'RESIDENCE_REACTIVATED',
      targetCollection: 'residences',
      targetId: residence.id,
      summary: sanitizeText(
        `Approved reactivation for ${residence.name}${cleanNotes ? ` · ${cleanNotes}` : ''}`,
        300
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `residences/${residence.id}`);
  }
}

export async function issueFinalClosureNotice(params: {
  adminUser: User;
  adminName: string;
  residence: Residence;
  notes?: string;
}): Promise<void> {
  const { adminUser, adminName, residence, notes = '' } = params;
  const milestones = evaluateInactivityMilestones(residence);
  if (!milestones.isInactive || !milestones.eligibleForClosureReview) {
    throw new Error(
      'Final 14-day closure notices can only be issued after a residence has been inactive for at least 180 days (6 months).'
    );
  }

  await authorizePlatformAction(adminUser, {
    action: 'process_inactivity',
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);
  const cleanNotes = sanitizeText(notes, 300);
  const graceDate = new Date(Date.now() + 14 * 86_400_000);
  const eligibleDate = milestones.closureEligibleAtIso
    ? new Date(milestones.closureEligibleAtIso)
    : new Date();

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'residences', residence.id), {
      finalNoticeSentAt: serverTimestamp(),
      closureEligibleAt: Timestamp.fromDate(eligibleDate),
      closureGraceDeadline: Timestamp.fromDate(graceDate),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'notifications')), {
      uid: residence.ownerUid,
      residenceId: residence.id,
      type: 'platform',
      title: sanitizeText(`Final 14-Day Closure Notice: ${residence.name}`, 120),
      body: sanitizeText(
        `Your residence has remained inactive for ${milestones.inactiveDays} days. Request reactivation within 14 days (${graceDate.toLocaleDateString('en-KE')}) before permanent closure.`,
        360
      ),
      link: '/management/settings',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'auditLogs')), {
      residenceId: residence.id,
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action: 'INACTIVITY_FINAL_NOTICE',
      targetCollection: 'residences',
      targetId: residence.id,
      summary: sanitizeText(
        `Issued final 14-day closure notice for ${residence.name}${cleanNotes ? ` · ${cleanNotes}` : ''}`,
        300
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `residences/${residence.id}`);
  }
}

export async function permanentlyCloseResidence(params: {
  adminUser: User;
  adminName: string;
  residence: Residence;
  reason: string;
  ownerRequested?: boolean;
}): Promise<void> {
  const { adminUser, adminName, residence, reason, ownerRequested = false } = params;
  const cleanReason = sanitizeText(reason, 400);
  if (cleanReason.length < 5) {
    throw new Error('Provide a clear closure reason (at least 5 characters).');
  }

  const milestones = evaluateInactivityMilestones(residence);
  if (!ownerRequested && !milestones.eligibleForFinalClosure) {
    throw new Error(
      'Permanent inactivity closure requires 180+ inactive days plus expiration of the 14-day final notice grace period (unless explicitly requested by the owner).'
    );
  }

  await authorizePlatformAction(adminUser, {
    action: 'close_residence',
    reason: cleanReason,
  });

  const cleanActorName = normalizeActorName(adminName, adminUser.displayName);
  const retentionDate = new Date(Date.now() + 365 * 86_400_000);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'residences', residence.id), {
      active: false,
      operatingStatus: 'permanently_closed',
      closedAt: serverTimestamp(),
      closedBy: adminUser.uid,
      closureReason: cleanReason,
      retentionHoldUntil: Timestamp.fromDate(retentionDate),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'notifications')), {
      uid: residence.ownerUid,
      residenceId: residence.id,
      type: 'platform',
      title: sanitizeText(`Residence Permanently Closed: ${residence.name}`, 120),
      body: sanitizeText(
        `${residence.name} has been permanently closed (${cleanReason}). Historical audit logs are retained read-only until ${retentionDate.toLocaleDateString('en-KE')}.`,
        360
      ),
      link: '/management/settings',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, 'auditLogs')), {
      residenceId: residence.id,
      actorUid: adminUser.uid,
      actorName: cleanActorName,
      action: 'RESIDENCE_PERMANENTLY_CLOSED',
      targetCollection: 'residences',
      targetId: residence.id,
      summary: sanitizeText(
        `Permanently closed ${residence.name} · ${cleanReason}`,
        300
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `residences/${residence.id}`);
  }
}
