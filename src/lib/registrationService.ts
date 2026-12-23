import type { User } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import {
  sanitizeText,
  validateAttachmentFiles,
  validateResidenceRegistration,
  type ResidenceRegistrationInput,
} from './kaalinkLogic';
import type { ResidenceRegistrationRecord, VerificationHistoryEntry } from '../types/kaalink';

export async function uploadVerificationDocuments(
  user: User,
  files: File[]
): Promise<string[]> {
  if (!files || files.length === 0) return [];
  const check = validateAttachmentFiles(files, true);
  if (!check.ok) {
    throw new Error(check.error);
  }
  const urls: string[] = [];
  for (const file of files.slice(0, 3)) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageRef = ref(storage, `residenceVerification/${user.uid}/${Date.now()}_${safeName}`);
    await uploadBytes(storageRef, file, { contentType: file.type });
    const url = await getDownloadURL(storageRef);
    urls.push(url);
  }
  return urls;
}

export async function submitResidenceRegistration(params: {
  user: User;
  input: ResidenceRegistrationInput;
  locationNotes?: string;
  files?: File[];
}): Promise<string> {
  const { user, input, locationNotes, files = [] } = params;
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before submitting a residence registration.');
  }

  const check = validateResidenceRegistration(input);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const idToken = await user.getIdToken();
  const eligResp = await fetch('/api/residences/eligibility', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  const eligData = (await eligResp.json().catch(() => ({}))) as {
    allowed?: boolean;
    reason?: string;
    error?: string;
  };
  if (!eligResp.ok || !eligData.allowed) {
    throw new Error(
      eligData.reason ||
        eligData.error ||
        'This account is restricted and cannot register a residence. Use a dedicated property owner or manager email.'
    );
  }

  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef).catch(() => null);
  if (userSnap && userSnap.exists() && !userSnap.data()?.accountType) {
    await updateDoc(userRef, {
      accountType: 'residence_applicant',
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  }

  const uploadedUrls = files.length > 0 ? await uploadVerificationDocuments(user, files) : [];
  const regRef = doc(collection(db, 'residenceRegistrations'));
  const nowIso = new Date().toISOString();

  const initialHistory: VerificationHistoryEntry[] = [
    {
      action: 'SUBMITTED',
      actorUid: user.uid,
      actorName: sanitizeText(input.ownerName, 80),
      statusTo: 'pending',
      note: 'Submitted initial residence registration application.',
      createdAt: nowIso,
    },
  ];

  const cleanBuildings = input.buildings
    .map((b) => sanitizeText(b, 60))
    .filter(Boolean)
    .slice(0, 50);

  const cleanFacilities = input.facilities
    .map((f) => sanitizeText(f, 60))
    .filter(Boolean)
    .slice(0, 30);

  const payload: Record<string, unknown> = {
    applicantUid: user.uid,
    applicantEmail: sanitizeText(user.email || input.contactEmail, 160),
    ownerName: sanitizeText(input.ownerName, 80),
    ownerPhone: sanitizeText(input.ownerPhone, 32),
    ownerRoleTitle: sanitizeText(input.ownerRoleTitle, 80),
    residenceName: sanitizeText(input.residenceName, 120),
    propertyType: sanitizeText(input.propertyType, 80),
    area: sanitizeText(input.area, 80),
    city: sanitizeText(input.city, 60),
    address: sanitizeText(input.address, 180),
    contactPhone: sanitizeText(input.contactPhone, 32),
    contactEmail: sanitizeText(input.contactEmail, 160),
    buildingCount: Math.max(1, Math.min(50, Math.round(input.buildingCount))),
    buildings: cleanBuildings.length > 0 ? cleanBuildings : ['Main Building'],
    approximateRooms: Math.max(1, Math.min(5000, Math.round(input.approximateRooms))),
    totalBedCapacity: Math.max(
      Math.round(input.approximateRooms),
      Math.min(20000, Math.round(input.totalBedCapacity))
    ),
    facilities: cleanFacilities,
    description: sanitizeText(input.description, 1000),
    supportingInfo: sanitizeText(input.supportingInfo, 1000),
    status: 'pending',
    history: initialHistory,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (locationNotes?.trim()) {
    payload.locationNotes = sanitizeText(locationNotes, 300);
  }
  if (uploadedUrls.length > 0) {
    payload.supportingDocUrls = uploadedUrls;
  }

  try {
    await setDoc(regRef, payload);

    // Log immutable audit entry backed by rules existsAfter(...)
    await addDoc(collection(db, 'auditLogs'), {
      residenceId: 'platform',
      actorUid: user.uid,
      actorName: sanitizeText(input.ownerName, 80),
      action: 'RESIDENCE_REGISTERED',
      targetCollection: 'residenceRegistrations',
      targetId: regRef.id,
      summary: sanitizeText(`Registered ${input.residenceName} (${input.area}, ${input.city}) for review`, 300),
      createdAt: serverTimestamp(),
    });

    await addDoc(collection(db, 'notifications'), {
      uid: user.uid,
      type: 'platform',
      title: `Registration Received: ${sanitizeText(input.residenceName, 80)}`,
      body: 'Your property registration is pending review by a KaaLink Platform Administrator.',
      link: '/register-residence',
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return regRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `residenceRegistrations/${regRef.id}`);
  }
}

export async function resubmitResidenceRegistration(params: {
  user: User;
  existing: ResidenceRegistrationRecord;
  input: ResidenceRegistrationInput;
  locationNotes?: string;
  files?: File[];
}): Promise<void> {
  const { user, existing, input, locationNotes, files = [] } = params;
  if (existing.status !== 'info_requested') {
    throw new Error('Only applications marked "Info Requested" can be resubmitted.');
  }

  const check = validateResidenceRegistration(input);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const uploadedUrls = files.length > 0 ? await uploadVerificationDocuments(user, files) : [];
  const mergedDocs = [...(existing.supportingDocUrls || []), ...uploadedUrls].slice(0, 4);

  const cleanBuildings = input.buildings
    .map((b) => sanitizeText(b, 60))
    .filter(Boolean)
    .slice(0, 50);

  const cleanFacilities = input.facilities
    .map((f) => sanitizeText(f, 60))
    .filter(Boolean)
    .slice(0, 30);

  const resubmissionEntry: VerificationHistoryEntry = {
    action: 'RESUBMITTED',
    actorUid: user.uid,
    actorName: sanitizeText(input.ownerName, 80),
    statusTo: 'pending',
    note: 'Applicant submitted updated property verification information.',
    createdAt: new Date().toISOString(),
  };

  const nextHistory: VerificationHistoryEntry[] = [
    ...(existing.history || []),
    resubmissionEntry,
  ].slice(-50);

  const payload: Record<string, unknown> = {
    ownerName: sanitizeText(input.ownerName, 80),
    ownerPhone: sanitizeText(input.ownerPhone, 32),
    ownerRoleTitle: sanitizeText(input.ownerRoleTitle, 80),
    residenceName: sanitizeText(input.residenceName, 120),
    propertyType: sanitizeText(input.propertyType, 80),
    area: sanitizeText(input.area, 80),
    city: sanitizeText(input.city, 60),
    address: sanitizeText(input.address, 180),
    contactPhone: sanitizeText(input.contactPhone, 32),
    contactEmail: sanitizeText(input.contactEmail, 160),
    buildingCount: Math.max(1, Math.min(50, Math.round(input.buildingCount))),
    buildings: cleanBuildings.length > 0 ? cleanBuildings : ['Main Building'],
    approximateRooms: Math.max(1, Math.min(5000, Math.round(input.approximateRooms))),
    totalBedCapacity: Math.max(
      Math.round(input.approximateRooms),
      Math.min(20000, Math.round(input.totalBedCapacity))
    ),
    facilities: cleanFacilities,
    description: sanitizeText(input.description, 1000),
    supportingInfo: sanitizeText(input.supportingInfo, 1000),
    status: 'pending',
    history: nextHistory,
    updatedAt: serverTimestamp(),
  };

  if (locationNotes?.trim()) {
    payload.locationNotes = sanitizeText(locationNotes, 300);
  }
  if (mergedDocs.length > 0) {
    payload.supportingDocUrls = mergedDocs;
  }

  try {
    await updateDoc(doc(db, 'residenceRegistrations', existing.id), payload);
    await addDoc(collection(db, 'auditLogs'), {
      residenceId: 'platform',
      actorUid: user.uid,
      actorName: sanitizeText(input.ownerName, 80),
      action: 'RESIDENCE_RESUBMITTED',
      targetCollection: 'residenceRegistrations',
      targetId: existing.id,
      summary: sanitizeText(`Resubmitted ${input.residenceName} after information request`, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `residenceRegistrations/${existing.id}`);
  }
}
