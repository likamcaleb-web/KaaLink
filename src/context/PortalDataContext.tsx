import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { useAuth } from './AuthContext';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  canManageStaffRole,
  canModerateCommunity,
  computeRoomOccupancyTransitions,
  isInviteCodeUsable,
  isResidenceOperational,
  sanitizeText,
  validateAttachmentFiles,
} from '../lib/kaalinkLogic';
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_AUDIT_LOGS,
  DEMO_AUTHOR_RECORDS,
  DEMO_COMMENTS,
  DEMO_DELIVERIES,
  DEMO_INVITE_CODES,
  DEMO_MAINTENANCE,
  DEMO_MAINTENANCE_UPDATES,
  DEMO_MANAGER,
  DEMO_MEMBERSHIPS,
  DEMO_MODERATION_STATES,
  DEMO_NOTIFICATIONS,
  DEMO_POSTS,
  DEMO_RESIDENCE,
  DEMO_ROOMS,
  DEMO_SETTINGS,
  DEMO_STAFF,
  DEMO_STUDENT,
} from '../data/demoData';
import type {
  AnnouncementCategory,
  AnnouncementRecord,
  AuditLogRecord,
  CommentRecord,
  CommunityAuthorRecord,
  CommunityCategory,
  CommunityModerationStateRecord,
  CommunityPostRecord,
  DeliveryRecord,
  EffectivePortalRole,
  InvitationCodeRecord,
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceRequestRecord,
  MaintenanceStatus,
  MaintenanceUpdateRecord,
  MembershipHistoryEntry,
  MembershipRecord,
  NotificationRecord,
  ReactionRecord,
  Residence,
  ResidenceSettingsRecord,
  RoomRecord,
  StaffMemberRecord,
  StaffRole,
} from '../types/kaalink';

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export interface PortalDataContextValue {
  mode: 'live' | 'demo';
  loading: boolean;
  error: string | null;
  activeResidence: Residence | null;
  residences: Residence[];
  selectedResidenceId: string;
  setSelectedResidenceId: (residenceId: string) => void;
  rooms: RoomRecord[];
  memberships: MembershipRecord[];
  announcements: AnnouncementRecord[];
  maintenanceRequests: MaintenanceRequestRecord[];
  maintenanceUpdates: MaintenanceUpdateRecord[];
  communityPosts: CommunityPostRecord[];
  comments: CommentRecord[];
  communityAuthorRecords: CommunityAuthorRecord[];
  myAnonymousTargetIds: Set<string>;
  communityModerationStates: CommunityModerationStateRecord[];
  myCommunityModerationState: CommunityModerationStateRecord | null;
  reactions: ReactionRecord[];
  deliveries: DeliveryRecord[];
  notifications: NotificationRecord[];
  settings: ResidenceSettingsRecord | null;
  staff: StaffMemberRecord[];
  activeStaffRecord: StaffMemberRecord | null;
  inviteCodes: InvitationCodeRecord[];
  auditLogs: AuditLogRecord[];
  demoActor: typeof DEMO_STUDENT;
  demoManager: typeof DEMO_MANAGER;
  refreshData: () => Promise<void>;
  // Student & Community actions
  submitMaintenanceRequest: (input: {
    category: MaintenanceCategory;
    title: string;
    description: string;
    priority: MaintenancePriority;
    files?: File[];
  }) => Promise<void>;
  withdrawMaintenanceRequest: (requestId: string) => Promise<void>;
  confirmMaintenanceResolved: (requestId: string) => Promise<void>;
  createCommunityPost: (input: {
    title: string;
    body: string;
    category: CommunityCategory;
    isAnonymous?: boolean;
    asManagement?: boolean;
  }) => Promise<void>;
  editCommunityPost: (input: {
    postId: string;
    title: string;
    body: string;
    category: CommunityCategory;
  }) => Promise<void>;
  addComment: (input: {
    postId: string;
    body: string;
    parentCommentId?: string;
    isAnonymous?: boolean;
    asManagement?: boolean;
  }) => Promise<void>;
  editComment: (input: { commentId: string; body: string }) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  toggleReaction: (postId: string) => Promise<void>;
  reportCommunityPost: (postId: string) => Promise<void>;
  reportComment: (commentId: string) => Promise<void>;
  confirmDeliveryCollected: (deliveryId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  // Management actions
  reviewMembership: (input: {
    membershipId: string;
    status: 'approved' | 'rejected' | 'suspended';
    roomId?: string;
    roomNumber?: string;
    note?: string;
  }) => Promise<void>;
  createAnnouncement: (input: {
    title: string;
    body: string;
    category: AnnouncementCategory;
    pinned: boolean;
  }) => Promise<void>;
  updateAnnouncement: (
    announcementId: string,
    input: {
      title: string;
      body: string;
      category: AnnouncementCategory;
      pinned: boolean;
    }
  ) => Promise<void>;
  toggleAnnouncementPin: (announcementId: string, pinned: boolean) => Promise<void>;
  deleteAnnouncement: (announcementId: string) => Promise<void>;
  updateMaintenanceTicket: (input: {
    requestId: string;
    status: MaintenanceStatus;
    assignedStaffName?: string;
    publicResponse?: string;
    internalNote?: string;
  }) => Promise<void>;
  logDelivery: (input: {
    residentUid: string;
    residentName: string;
    roomNumber: string;
    courier: string;
    trackingRef?: string;
    description: string;
  }) => Promise<void>;
  markDeliveryCollectedByStaff: (deliveryId: string) => Promise<void>;
  moderatePost: (input: {
    postId: string;
    pinned?: boolean;
    hiddenByMod?: boolean;
  }) => Promise<void>;
  moderateComment: (input: { commentId: string; hiddenByMod: boolean }) => Promise<void>;
  deleteCommunityPost: (postId: string) => Promise<void>;
  revealAnonymousAuthor: (input: {
    targetId: string;
    targetType: 'post' | 'comment';
    reason?: string;
  }) => Promise<CommunityAuthorRecord | null>;
  warnOrMuteResident: (input: {
    targetUid: string;
    targetName: string;
    warningNote?: string;
    restrictedHours?: number;
    isMutedPermanently?: boolean;
    clearRestriction?: boolean;
  }) => Promise<void>;
  directPostToFixIt: (input: { postId: string; note?: string }) => Promise<void>;
  addRoom: (input: {
    roomNumber: string;
    block?: string;
    floor?: string;
    roomType: RoomRecord['roomType'];
    capacity: number;
    monthlyRentKes?: number;
  }) => Promise<void>;
  updateResidenceDetails: (input: {
    name: string;
    area: string;
    city?: string;
    address: string;
    description?: string;
    propertyType?: string;
    contactPhone?: string;
    contactEmail?: string;
    ownerName?: string;
    buildingCount?: number;
    buildings?: string[];
    totalRooms: number;
    totalBedCapacity?: number;
    facilities?: string[];
  }) => Promise<void>;
  updateResidenceOperatingStatus: (input: {
    status: 'temporarily_inactive' | 'pending_reactivation';
    reason?: string;
    notes?: string;
  }) => Promise<void>;
  transferResidenceOwnership: (input: {
    targetUid: string;
    targetName: string;
    targetEmail?: string;
    demoteSelfToAdmin: boolean;
  }) => Promise<void>;
  createResidence: (input: {
    id?: string;
    name: string;
    area: string;
    city: string;
    address: string;
    description?: string;
    totalRooms: number;
  }) => Promise<string>;
  saveResidenceSettings: (input: Partial<ResidenceSettingsRecord>) => Promise<void>;
  generateInviteCode: (maxUses: number, expiresInDays?: number) => Promise<string>;
  toggleInviteCodeActive: (code: string, active: boolean) => Promise<void>;
  upsertStaffMember: (input: {
    uid: string;
    displayName: string;
    staffEmail?: string;
    role: StaffRole;
    active: boolean;
    canPreviewStudent?: boolean;
  }) => Promise<void>;
  toggleStaffStudentPreview: (input: {
    staffId: string;
    canPreviewStudent: boolean;
  }) => Promise<void>;
  seedInitialResidence: () => Promise<void>;
  activeResidenceRole: EffectivePortalRole;
  activeResidenceOperational: boolean;
}

const PortalDataContext = createContext<PortalDataContextValue | undefined>(undefined);

export const PortalDataProvider: React.FC<{
  mode: 'live' | 'demo';
  selectedResidenceId?: string;
  children: React.ReactNode;
}> = ({ mode, selectedResidenceId: initialSelectedResidenceId = '', children }) => {
  const {
    authReady,
    user,
    profile,
    activeMembership,
    staffAssignments,
    activeStaff,
    isPlatformAdmin,
    effectiveRole,
  } = useAuth();

  const [loading, setLoading] = useState(mode === 'live');
  const [error, setError] = useState<string | null>(null);
  const [selectedResidenceIdState, setSelectedResidenceIdState] = useState(initialSelectedResidenceId);

  const [residences, setResidences] = useState<Residence[]>(mode === 'demo' ? [DEMO_RESIDENCE] : []);
  const [rooms, setRooms] = useState<RoomRecord[]>(mode === 'demo' ? DEMO_ROOMS : []);
  const [memberships, setMemberships] = useState<MembershipRecord[]>(mode === 'demo' ? DEMO_MEMBERSHIPS : []);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>(mode === 'demo' ? DEMO_ANNOUNCEMENTS : []);
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequestRecord[]>(mode === 'demo' ? DEMO_MAINTENANCE : []);
  const [maintenanceUpdates, setMaintenanceUpdates] = useState<MaintenanceUpdateRecord[]>(mode === 'demo' ? DEMO_MAINTENANCE_UPDATES : []);
  const [communityPosts, setCommunityPosts] = useState<CommunityPostRecord[]>(mode === 'demo' ? DEMO_POSTS : []);
  const [comments, setComments] = useState<CommentRecord[]>(mode === 'demo' ? DEMO_COMMENTS : []);
  const [communityAuthorRecords, setCommunityAuthorRecords] = useState<CommunityAuthorRecord[]>(
    mode === 'demo' ? DEMO_AUTHOR_RECORDS : []
  );
  const [communityModerationStates, setCommunityModerationStates] = useState<CommunityModerationStateRecord[]>(
    mode === 'demo' ? DEMO_MODERATION_STATES : []
  );
  const [reactions, setReactions] = useState<ReactionRecord[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>(mode === 'demo' ? DEMO_DELIVERIES : []);
  const [notifications, setNotifications] = useState<NotificationRecord[]>(mode === 'demo' ? DEMO_NOTIFICATIONS : []);
  const [settings, setSettings] = useState<ResidenceSettingsRecord | null>(mode === 'demo' ? DEMO_SETTINGS : null);
  const [staff, setStaff] = useState<StaffMemberRecord[]>(mode === 'demo' ? DEMO_STAFF : []);
  const [inviteCodes, setInviteCodes] = useState<InvitationCodeRecord[]>(mode === 'demo' ? DEMO_INVITE_CODES : []);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(mode === 'demo' ? DEMO_AUDIT_LOGS : []);

  const targetResidenceId = useMemo(() => {
    if (mode === 'demo') return DEMO_RESIDENCE.id;
    return (
      selectedResidenceIdState ||
      activeStaff?.residenceId ||
      activeMembership?.residenceId ||
      profile?.activeResidenceId ||
      residences[0]?.id ||
      ''
    );
  }, [mode, selectedResidenceIdState, activeStaff, activeMembership, profile, residences]);

  const activeResidence = useMemo(() => {
    if (mode === 'demo') return residences[0] || DEMO_RESIDENCE;
    return residences.find((r) => r.id === targetResidenceId) || residences[0] || null;
  }, [mode, residences, targetResidenceId]);

  const activeStaffRecord = useMemo(() => {
    if (mode === 'demo') {
      return staff.find((s) => s.active && s.uid === DEMO_MANAGER.uid) || null;
    }
    const resId = activeResidence?.id || targetResidenceId;
    return (
      staffAssignments.find((s) => s.active && s.residenceId === resId) ||
      staff.find((s) => s.active && user && s.uid === user.uid && s.residenceId === resId) ||
      null
    );
  }, [mode, staff, staffAssignments, activeResidence, targetResidenceId, user]);

  // Strict per-residence authority: Platform Admin no longer receives automatic management entry
  const activeResidenceRole: EffectivePortalRole = useMemo(() => {
    if (mode === 'demo') return 'residence_owner';
    if (activeStaffRecord) return activeStaffRecord.role;
    if (activeResidence && user && activeResidence.ownerUid === user.uid) return 'residence_owner';
    if (activeMembership?.status === 'approved' && activeMembership.residenceId === (activeResidence?.id || targetResidenceId)) {
      return 'student';
    }
    return effectiveRole;
  }, [mode, activeStaffRecord, activeResidence, targetResidenceId, user, activeMembership, effectiveRole]);

  const activeResidenceOperational = useMemo(() => {
    if (mode === 'demo') return true;
    return isResidenceOperational(activeResidence);
  }, [mode, activeResidence]);

  const isStaffUser =
    mode === 'demo' ||
    activeResidenceRole === 'residence_owner' ||
    activeResidenceRole === 'residence_admin' ||
    activeResidenceRole === 'caretaker';

  const myAnonymousTargetIds = useMemo(() => {
    const actorUid = mode === 'demo' ? DEMO_STUDENT.uid : user?.uid;
    if (!actorUid) return new Set<string>();
    return new Set(
      communityAuthorRecords.filter((r) => r.authorUid === actorUid).map((r) => r.targetId)
    );
  }, [mode, user, communityAuthorRecords]);

  const myCommunityModerationState = useMemo(() => {
    const actorUid = mode === 'demo' ? DEMO_STUDENT.uid : user?.uid;
    if (!actorUid) return null;
    return (
      communityModerationStates.find(
        (m) => m.uid === actorUid && (!targetResidenceId || m.residenceId === targetResidenceId)
      ) || null
    );
  }, [mode, user, communityModerationStates, targetResidenceId]);

  const verifyManagementMutation = useCallback(
    async (
      residenceId: string,
      action: 'membership_review' | 'staff_assign' | 'settings_update',
      targetStaffRole?: StaffRole
    ) => {
      if (mode === 'demo') return;
      if (!user) throw new Error('Authentication required.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/management/authorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ residenceId, action, targetStaffRole }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || 'Management authorization denied.');
      }
    },
    [mode, user]
  );

  const loadLiveData = useCallback(async () => {
    if (mode !== 'live' || !authReady || !user || !user.emailVerified) return;
    setLoading(true);
    setError(null);

    try {
      // Strictly scope residences to properties the user explicitly owns, staffs, or resides in
      const candidateIds = new Set<string>();
      for (const s of staffAssignments) {
        if (s.active && s.residenceId) candidateIds.add(s.residenceId);
      }
      if (activeMembership?.status === 'approved' && activeMembership.residenceId) {
        candidateIds.add(activeMembership.residenceId);
      } else if (profile?.activeResidenceId && profile?.membershipStatus === 'approved') {
        candidateIds.add(profile.activeResidenceId);
      }

      const ownedSnap = await getDocs(
        query(collection(db, 'residences'), where('ownerUid', '==', user.uid), limit(30))
      ).catch(() => null);

      const resMap = new Map<string, Residence>();
      if (ownedSnap) {
        for (const d of ownedSnap.docs) {
          const data = d.data();
          resMap.set(d.id, {
            ...(data as Residence),
            id: d.id,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          });
        }
      }

      const missingIds = Array.from(candidateIds).filter((id) => !resMap.has(id));
      if (missingIds.length > 0) {
        const snaps = await Promise.all(
          missingIds.map((id) => getDoc(doc(db, 'residences', id)).catch(() => null))
        );
        for (const snap of snaps) {
          if (snap && snap.exists()) {
            const data = snap.data();
            resMap.set(snap.id, {
              ...(data as Residence),
              id: snap.id,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            });
          }
        }
      }
      const resList = Array.from(resMap.values());
      setResidences(resList);

      const resId =
        (selectedResidenceIdState && resList.some((r) => r.id === selectedResidenceIdState)
          ? selectedResidenceIdState
          : '') ||
        activeStaff?.residenceId ||
        activeMembership?.residenceId ||
        profile?.activeResidenceId ||
        resList[0]?.id ||
        '';

      const notifQ = query(
        collection(db, 'notifications'),
        where('uid', '==', user.uid),
        limit(30)
      );
      const notifSnap = await getDocs(notifQ).catch(() => null);
      if (notifSnap) {
        setNotifications(
          notifSnap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<NotificationRecord, 'id'>),
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      }

      if (!resId) {
        setLoading(false);
        return;
      }

      const assignedStaffDoc = staffAssignments.find((s) => s.active && s.residenceId === resId);
      const isOwnedResidence = resList.some((r) => r.id === resId && r.ownerUid === user.uid);
      const isResidenceStaffForRes = Boolean(assignedStaffDoc) || isOwnedResidence;
      const isResidenceModForRes =
        isOwnedResidence ||
        assignedStaffDoc?.role === 'residence_owner' ||
        assignedStaffDoc?.role === 'residence_admin';
      const isResidentForRes =
        activeMembership?.residenceId === resId && activeMembership?.status === 'approved';

      const canReadResidence = isResidenceStaffForRes || isResidentForRes;

      if (!canReadResidence) {
        setLoading(false);
        return;
      }

      const [
        roomsSnap,
        annSnap,
        maintSnap,
        updSnap,
        postsSnap,
        commentsSnap,
        reactionsSnap,
        settingsSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'rooms'), where('residenceId', '==', resId), limit(100))),
        getDocs(query(collection(db, 'announcements'), where('residenceId', '==', resId), limit(40))),
        getDocs(
          isStaffUser
            ? query(collection(db, 'maintenanceRequests'), where('residenceId', '==', resId), limit(80))
            : query(
                collection(db, 'maintenanceRequests'),
                where('residenceId', '==', resId),
                where('uid', '==', user.uid),
                limit(50)
              )
        ),
        getDocs(
          isStaffUser
            ? query(collection(db, 'maintenanceUpdates'), where('residenceId', '==', resId), limit(100))
            : query(
                collection(db, 'maintenanceUpdates'),
                where('residenceId', '==', resId),
                where('requestOwnerUid', '==', user.uid),
                where('isInternal', '==', false),
                limit(100)
              )
        ),
        getDocs(query(collection(db, 'communityPosts'), where('residenceId', '==', resId), limit(60))),
        getDocs(query(collection(db, 'comments'), where('residenceId', '==', resId), limit(120))),
        getDocs(query(collection(db, 'reactions'), where('residenceId', '==', resId), limit(200))),
        getDoc(doc(db, 'residenceSettings', resId)),
      ]);

      setRooms(
        roomsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RoomRecord, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
      );
      setAnnouncements(
        annSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AnnouncementRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
      );

      const loadedReqs = maintSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MaintenanceRequestRecord, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
          updatedAt: tsToIso(d.data().updatedAt),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setMaintenanceRequests(loadedReqs);

      const ownRequestIds = new Set(loadedReqs.map((r) => r.id));
      setMaintenanceUpdates(
        updSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MaintenanceUpdateRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
          }))
          .filter((u) => isStaffUser || (!u.isInternal && ownRequestIds.has(u.requestId)))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      );

      setCommunityPosts(
        postsSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommunityPostRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
      );
      setComments(
        commentsSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommentRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      );
      setReactions(
        reactionsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReactionRecord, 'id'>),
          createdAt: tsToIso(d.data().createdAt),
        }))
      );
      if (settingsSnap.exists()) {
        const sData = settingsSnap.data();
        setSettings({
          ...(sData as ResidenceSettingsRecord),
          createdAt: tsToIso(sData.createdAt),
          updatedAt: tsToIso(sData.updatedAt),
        });
      } else {
        setSettings(null);
      }

      // Deliveries scoped by role and active residence
      const delQ = isStaffUser
        ? query(collection(db, 'deliveries'), where('residenceId', '==', resId), limit(80))
        : query(
            collection(db, 'deliveries'),
            where('residenceId', '==', resId),
            where('residentUid', '==', user.uid),
            limit(40)
          );
      const delSnap = await getDocs(delQ);
      setDeliveries(
        delSnap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DeliveryRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
          .filter((d) => d.residenceId === resId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );

      // Load author records & moderation state strictly scoped by permission
      const authorQ = isResidenceModForRes
        ? query(collection(db, 'communityAuthorRecords'), where('residenceId', '==', resId), limit(120))
        : query(collection(db, 'communityAuthorRecords'), where('authorUid', '==', user.uid), limit(80));
      const authorSnap = await getDocs(authorQ).catch(() => null);
      if (authorSnap) {
        setCommunityAuthorRecords(
          authorSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommunityAuthorRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
          }))
        );
      } else {
        setCommunityAuthorRecords([]);
      }

      if (isResidenceModForRes) {
        const modSnap = await getDocs(
          query(collection(db, 'communityModerationStates'), where('residenceId', '==', resId), limit(100))
        ).catch(() => null);
        setCommunityModerationStates(
          modSnap
            ? modSnap.docs.map((d) => {
                const mData = d.data();
                return {
                  id: d.id,
                  ...(mData as Omit<CommunityModerationStateRecord, 'id'>),
                  restrictedUntil: mData.restrictedUntil ? tsToIso(mData.restrictedUntil) : undefined,
                  updatedAt: tsToIso(mData.updatedAt),
                };
              })
            : []
        );
      } else {
        const ownModSnap = await getDoc(doc(db, 'communityModerationStates', `${resId}_${user.uid}`)).catch(() => null);
        if (ownModSnap && ownModSnap.exists()) {
          const mData = ownModSnap.data();
          setCommunityModerationStates([
            {
              id: ownModSnap.id,
              ...(mData as Omit<CommunityModerationStateRecord, 'id'>),
              restrictedUntil: mData.restrictedUntil ? tsToIso(mData.restrictedUntil) : undefined,
              updatedAt: tsToIso(mData.updatedAt),
            },
          ]);
        } else {
          setCommunityModerationStates([]);
        }
      }

      if (isResidenceStaffForRes) {
        const [memSnap, staffSnap, codeSnap, logSnap] = await Promise.all([
          getDocs(query(collection(db, 'memberships'), where('residenceId', '==', resId), limit(150))),
          getDocs(query(collection(db, 'staff'), where('residenceId', '==', resId), limit(40))),
          isResidenceModForRes
            ? getDocs(query(collection(db, 'invitationCodes'), where('residenceId', '==', resId), limit(40)))
            : Promise.resolve(null),
          getDocs(query(collection(db, 'auditLogs'), where('residenceId', '==', resId), limit(50))),
        ]);
        setMemberships(
          memSnap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<MembershipRecord, 'id'>),
              createdAt: tsToIso(d.data().createdAt),
              updatedAt: tsToIso(d.data().updatedAt),
            }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
        setStaff(
          staffSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StaffMemberRecord, 'id'>),
            createdAt: tsToIso(d.data().createdAt),
            updatedAt: tsToIso(d.data().updatedAt),
          }))
        );
        if (codeSnap) {
          setInviteCodes(
            codeSnap.docs.map((d) => {
              const cData = d.data();
              return {
                ...(cData as InvitationCodeRecord),
                expiresAt: cData.expiresAt ? tsToIso(cData.expiresAt) : undefined,
                createdAt: tsToIso(cData.createdAt),
                updatedAt: tsToIso(cData.updatedAt),
              };
            })
          );
        } else {
          setInviteCodes([]);
        }
        setAuditLogs(
          logSnap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AuditLogRecord, 'id'>),
              createdAt: tsToIso(d.data().createdAt),
            }))
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load residence records.');
    } finally {
      setLoading(false);
    }
  }, [
    mode,
    authReady,
    user,
    selectedResidenceIdState,
    staffAssignments,
    activeStaff,
    activeMembership,
    profile,
    isStaffUser,
  ]);

  useEffect(() => {
    if (mode === 'live') {
      void loadLiveData();
    }
  }, [mode, loadLiveData]);

  // ------------------------------------------------------------------
  // Student & Resident Actions
  // ------------------------------------------------------------------
  const submitMaintenanceRequest: PortalDataContextValue['submitMaintenanceRequest'] = async (input) => {
    const title = sanitizeText(input.title, 120);
    const description = sanitizeText(input.description, 1500);
    if (title.length < 3 || description.length < 5) {
      throw new Error('Please enter a descriptive title (3+ chars) and issue details (5+ chars).');
    }

    const files = input.files?.slice(0, 3) || [];
    if (files.length > 0) {
      const check = validateAttachmentFiles(files);
      if (!check.ok) {
        throw new Error(check.error);
      }
    }

    if (mode === 'demo') {
      const id = `fix_${Date.now()}`;
      const newReq: MaintenanceRequestRecord = {
        id,
        residenceId: DEMO_RESIDENCE.id,
        uid: DEMO_STUDENT.uid,
        studentName: DEMO_STUDENT.displayName,
        roomNumber: DEMO_STUDENT.roomNumber,
        category: input.category,
        title,
        description,
        priority: input.priority,
        status: 'Submitted',
        photoUrls: files.length ? files.map((f) => f.name) : undefined,
        studentConfirmed: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setMaintenanceRequests((prev) => [newReq, ...prev]);
      return;
    }

    if (!user || !targetResidenceId) throw new Error('Active verified residence membership required.');
    const photoUrls: string[] = [];
    if (files.length > 0) {
      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storageRef = ref(storage, `maintenance/${targetResidenceId}/${user.uid}/${Date.now()}_${safeName}`);
        try {
          await uploadBytes(storageRef, file, { contentType: file.type });
          const url = await getDownloadURL(storageRef);
          photoUrls.push(url);
        } catch (storageErr) {
          const msg = storageErr instanceof Error ? storageErr.message : 'Storage upload failed';
          throw new Error(
            `Photo upload failed (${msg}). Verify Firebase Storage is enabled and storage.rules are deployed.`
          );
        }
      }
    }

    try {
      const payload: Record<string, unknown> = {
        residenceId: targetResidenceId,
        uid: user.uid,
        studentName: sanitizeText(profile?.displayName || user.displayName || 'Resident', 80),
        roomNumber: sanitizeText(activeMembership?.roomNumber || profile?.activeRoomNumber || 'TBD', 24),
        category: input.category,
        title,
        description,
        priority: input.priority,
        status: 'Submitted',
        studentConfirmed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoUrls.length > 0) {
        payload.photoUrls = photoUrls;
      }
      await addDoc(collection(db, 'maintenanceRequests'), payload);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'maintenanceRequests');
    }
  };

  const withdrawMaintenanceRequest = async (requestId: string) => {
    if (mode === 'demo') {
      setMaintenanceRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: 'Withdrawn', updatedAt: new Date().toISOString() } : r))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'maintenanceRequests', requestId), {
        status: 'Withdrawn',
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceRequests/${requestId}`);
    }
  };

  const confirmMaintenanceResolved = async (requestId: string) => {
    if (mode === 'demo') {
      setMaintenanceRequests((prev) =>
        prev.map((r) =>
          r.id === requestId ? { ...r, studentConfirmed: true, updatedAt: new Date().toISOString() } : r
        )
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'maintenanceRequests', requestId), {
        studentConfirmed: true,
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceRequests/${requestId}`);
    }
  };

  const assertNotCommunityMuted = () => {
    const state = myCommunityModerationState;
    if (!state) return;
    if (state.isMutedPermanently) {
      throw new Error('Your community posting privileges are muted by Residence Management.');
    }
    if (state.restrictedUntil && new Date(state.restrictedUntil).getTime() > Date.now()) {
      throw new Error(
        `Community posting is restricted until ${new Date(state.restrictedUntil).toLocaleString()}.`
      );
    }
  };

  const createCommunityPost: PortalDataContextValue['createCommunityPost'] = async (input) => {
    const title = sanitizeText(input.title, 140);
    const body = sanitizeText(input.body, 2000);
    if (title.length < 3 || body.length < 3) {
      throw new Error('Please provide a title and message.');
    }

    const asManagement = Boolean(input.asManagement) && (mode === 'demo' || canModerateCommunity(activeResidenceRole));
    const isAnonymous = !asManagement && Boolean(input.isAnonymous);

    if (!asManagement) {
      assertNotCommunityMuted();
    }

    if (mode === 'demo') {
      const postId = `post_${Date.now()}`;
      const nowIso = new Date().toISOString();
      const post: CommunityPostRecord = {
        id: postId,
        residenceId: DEMO_RESIDENCE.id,
        authorUid: isAnonymous ? 'anonymous' : asManagement ? DEMO_MANAGER.uid : DEMO_STUDENT.uid,
        authorName: isAnonymous ? 'Anonymous Member' : asManagement ? 'Residence Management' : DEMO_STUDENT.displayName,
        ...(isAnonymous || asManagement ? {} : { authorRoom: DEMO_STUDENT.roomNumber }),
        isAnonymous,
        authorType: isAnonymous ? 'anonymous' : asManagement ? 'management' : 'student',
        title,
        body,
        category: input.category,
        pinned: false,
        reportedCount: 0,
        hiddenByMod: false,
        commentsCount: 0,
        reactionsCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setCommunityPosts((prev) => [post, ...prev]);
      if (isAnonymous) {
        setCommunityAuthorRecords((prev) => [
          {
            id: postId,
            targetType: 'post',
            targetId: postId,
            residenceId: DEMO_RESIDENCE.id,
            authorUid: DEMO_STUDENT.uid,
            authorName: DEMO_STUDENT.displayName,
            authorRoom: DEMO_STUDENT.roomNumber,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      }
      return;
    }

    if (!user || !targetResidenceId) throw new Error('Residence access required.');
    try {
      const postRef = doc(collection(db, 'communityPosts'));
      const cleanName = sanitizeText(profile?.displayName || user.displayName || 'Resident', 80);
      const cleanRoom = sanitizeText(activeMembership?.roomNumber || profile?.activeRoomNumber || '', 24);

      if (isAnonymous) {
        const batch = writeBatch(db);
        batch.set(postRef, {
          residenceId: targetResidenceId,
          authorUid: 'anonymous',
          authorName: 'Anonymous Member',
          isAnonymous: true,
          authorType: 'anonymous',
          title,
          body,
          category: input.category,
          pinned: false,
          reportedCount: 0,
          hiddenByMod: false,
          commentsCount: 0,
          reactionsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const authorPayload: Record<string, unknown> = {
          id: postRef.id,
          targetType: 'post',
          targetId: postRef.id,
          residenceId: targetResidenceId,
          authorUid: user.uid,
          authorName: cleanName,
          createdAt: serverTimestamp(),
        };
        if (cleanRoom) authorPayload.authorRoom = cleanRoom;
        batch.set(doc(db, 'communityAuthorRecords', postRef.id), authorPayload);
        await batch.commit();
      } else {
        const payload: Record<string, unknown> = {
          residenceId: targetResidenceId,
          authorUid: user.uid,
          authorName: asManagement ? 'Residence Management' : cleanName,
          isAnonymous: false,
          authorType: asManagement ? 'management' : 'student',
          title,
          body,
          category: input.category,
          pinned: false,
          reportedCount: 0,
          hiddenByMod: false,
          commentsCount: 0,
          reactionsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (!asManagement && cleanRoom) {
          payload.authorRoom = cleanRoom;
        }
        await setDoc(postRef, payload);
      }
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'communityPosts');
    }
  };

  const editCommunityPost: PortalDataContextValue['editCommunityPost'] = async (input) => {
    const title = sanitizeText(input.title, 140);
    const body = sanitizeText(input.body, 2000);
    if (title.length < 3 || body.length < 3) {
      throw new Error('Title and message body are required.');
    }

    if (mode === 'demo') {
      const nowIso = new Date().toISOString();
      setCommunityPosts((prev) =>
        prev.map((p) =>
          p.id === input.postId
            ? { ...p, title, body, category: input.category, editedAt: nowIso, updatedAt: nowIso }
            : p
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'communityPosts', input.postId), {
        title,
        body,
        category: input.category,
        editedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityPosts/${input.postId}`);
    }
  };

  const addComment: PortalDataContextValue['addComment'] = async (input) => {
    const body = sanitizeText(input.body, 1000);
    if (!body) throw new Error('Reply cannot be empty.');

    const asManagement = Boolean(input.asManagement) && (mode === 'demo' || canModerateCommunity(activeResidenceRole));
    const isAnonymous = !asManagement && Boolean(input.isAnonymous);

    if (!asManagement) {
      assertNotCommunityMuted();
    }

    if (mode === 'demo') {
      const commentId = `c_${Date.now()}`;
      const nowIso = new Date().toISOString();
      const c: CommentRecord = {
        id: commentId,
        postId: input.postId,
        residenceId: DEMO_RESIDENCE.id,
        parentCommentId: input.parentCommentId,
        authorUid: isAnonymous ? 'anonymous' : asManagement ? DEMO_MANAGER.uid : DEMO_STUDENT.uid,
        authorName: isAnonymous ? 'Anonymous Member' : asManagement ? 'Residence Management' : DEMO_STUDENT.displayName,
        authorRole: asManagement ? 'residence_admin' : 'student',
        isAnonymous,
        authorType: isAnonymous ? 'anonymous' : asManagement ? 'management' : 'student',
        reportedCount: 0,
        hiddenByMod: false,
        body,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setComments((prev) => [...prev, c]);
      if (isAnonymous) {
        setCommunityAuthorRecords((prev) => [
          ...prev,
          {
            id: commentId,
            targetType: 'comment',
            targetId: commentId,
            residenceId: DEMO_RESIDENCE.id,
            authorUid: DEMO_STUDENT.uid,
            authorName: DEMO_STUDENT.displayName,
            authorRoom: DEMO_STUDENT.roomNumber,
            createdAt: nowIso,
          },
        ]);
      }
      setCommunityPosts((prev) =>
        prev.map((p) => (p.id === input.postId ? { ...p, commentsCount: p.commentsCount + 1 } : p))
      );
      return;
    }

    if (!user || !targetResidenceId) throw new Error('Verified account required.');
    try {
      const commentRef = doc(collection(db, 'comments'));
      const cleanName = sanitizeText(profile?.displayName || user.displayName || 'Resident', 80);
      const cleanRoom = sanitizeText(activeMembership?.roomNumber || profile?.activeRoomNumber || '', 24);
      const commentRole = asManagement
        ? activeResidenceRole === 'residence_owner'
          ? 'residence_owner'
          : 'residence_admin'
        : 'student';

      if (isAnonymous) {
        const batch = writeBatch(db);
        const commentPayload: Record<string, unknown> = {
          postId: input.postId,
          residenceId: targetResidenceId,
          authorUid: 'anonymous',
          authorName: 'Anonymous Member',
          authorRole: 'student',
          isAnonymous: true,
          authorType: 'anonymous',
          reportedCount: 0,
          hiddenByMod: false,
          body,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.parentCommentId) commentPayload.parentCommentId = input.parentCommentId;
        batch.set(commentRef, commentPayload);

        const authorPayload: Record<string, unknown> = {
          id: commentRef.id,
          targetType: 'comment',
          targetId: commentRef.id,
          residenceId: targetResidenceId,
          authorUid: user.uid,
          authorName: cleanName,
          createdAt: serverTimestamp(),
        };
        if (cleanRoom) authorPayload.authorRoom = cleanRoom;
        batch.set(doc(db, 'communityAuthorRecords', commentRef.id), authorPayload);

        const targetPost = communityPosts.find((p) => p.id === input.postId);
        if (targetPost) {
          batch.update(doc(db, 'communityPosts', input.postId), {
            commentsCount: targetPost.commentsCount + 1,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        const payload: Record<string, unknown> = {
          postId: input.postId,
          residenceId: targetResidenceId,
          authorUid: user.uid,
          authorName: asManagement ? 'Residence Management' : cleanName,
          authorRole: commentRole,
          isAnonymous: false,
          authorType: asManagement ? 'management' : 'student',
          reportedCount: 0,
          hiddenByMod: false,
          body,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.parentCommentId) payload.parentCommentId = input.parentCommentId;
        await setDoc(commentRef, payload);
        const targetPost = communityPosts.find((p) => p.id === input.postId);
        if (targetPost) {
          await updateDoc(doc(db, 'communityPosts', input.postId), {
            commentsCount: targetPost.commentsCount + 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'comments');
    }
  };

  const editComment: PortalDataContextValue['editComment'] = async (input) => {
    const body = sanitizeText(input.body, 1000);
    if (!body) throw new Error('Comment cannot be empty.');
    if (mode === 'demo') {
      const nowIso = new Date().toISOString();
      setComments((prev) =>
        prev.map((c) => (c.id === input.commentId ? { ...c, body, updatedAt: nowIso } : c))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'comments', input.commentId), {
        body,
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `comments/${input.commentId}`);
    }
  };

  const deleteComment: PortalDataContextValue['deleteComment'] = async (commentId) => {
    const target = comments.find((c) => c.id === commentId);
    if (mode === 'demo') {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setCommunityAuthorRecords((prev) => prev.filter((r) => r.targetId !== commentId));
      if (target) {
        setCommunityPosts((prev) =>
          prev.map((p) =>
            p.id === target.postId ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) } : p
          )
        );
      }
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'comments', commentId));
      if (target?.isAnonymous) {
        batch.delete(doc(db, 'communityAuthorRecords', commentId));
      }
      if (target) {
        const parentPost = communityPosts.find((p) => p.id === target.postId);
        if (parentPost && parentPost.commentsCount > 0) {
          batch.update(doc(db, 'communityPosts', parentPost.id), {
            commentsCount: parentPost.commentsCount - 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `comments/${commentId}`);
    }
  };

  const toggleReaction = async (postId: string) => {
    if (mode === 'demo') {
      const existing = reactions.find((r) => r.postId === postId && r.uid === DEMO_STUDENT.uid);
      if (existing) {
        setReactions((prev) => prev.filter((r) => r.id !== existing.id));
        setCommunityPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, reactionsCount: Math.max(0, p.reactionsCount - 1) } : p))
        );
      } else {
        setReactions((prev) => [
          ...prev,
          {
            id: `${postId}_${DEMO_STUDENT.uid}`,
            postId,
            residenceId: DEMO_RESIDENCE.id,
            uid: DEMO_STUDENT.uid,
            type: 'like',
            createdAt: new Date().toISOString(),
          },
        ]);
        setCommunityPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, reactionsCount: p.reactionsCount + 1 } : p))
        );
      }
      return;
    }

    if (!user || !targetResidenceId) return;
    const reactionId = `${postId}_${user.uid}`;
    const existing = reactions.find((r) => r.id === reactionId);
    const targetPost = communityPosts.find((p) => p.id === postId);
    try {
      if (existing) {
        await deleteDoc(doc(db, 'reactions', reactionId));
        if (targetPost) {
          await updateDoc(doc(db, 'communityPosts', postId), {
            reactionsCount: Math.max(0, targetPost.reactionsCount - 1),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        await setDoc(doc(db, 'reactions', reactionId), {
          postId,
          residenceId: targetResidenceId,
          uid: user.uid,
          type: 'like',
          createdAt: serverTimestamp(),
        });
        if (targetPost) {
          await updateDoc(doc(db, 'communityPosts', postId), {
            reactionsCount: targetPost.reactionsCount + 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `reactions/${reactionId}`);
    }
  };

  const reportCommunityPost = async (postId: string) => {
    if (mode === 'demo') {
      setCommunityPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, reportedCount: p.reportedCount + 1 } : p))
      );
      return;
    }
    const targetPost = communityPosts.find((p) => p.id === postId);
    if (!targetPost) return;
    try {
      await updateDoc(doc(db, 'communityPosts', postId), {
        reportedCount: targetPost.reportedCount + 1,
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityPosts/${postId}`);
    }
  };

  const reportComment = async (commentId: string) => {
    if (mode === 'demo') {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, reportedCount: (c.reportedCount || 0) + 1 } : c))
      );
      return;
    }
    const target = comments.find((c) => c.id === commentId);
    if (!target) return;
    try {
      await updateDoc(doc(db, 'comments', commentId), {
        reportedCount: (target.reportedCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `comments/${commentId}`);
    }
  };

  const confirmDeliveryCollected = async (deliveryId: string) => {
    if (mode === 'demo') {
      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === deliveryId
            ? {
                ...d,
                status: 'Collected',
                collectedConfirmedByResident: true,
                updatedAt: new Date().toISOString(),
              }
            : d
        )
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'deliveries', deliveryId), {
        status: 'Collected',
        collectedConfirmedByResident: true,
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `deliveries/${deliveryId}`);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    if (mode === 'demo') {
      setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)));
      return;
    }
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
        updatedAt: serverTimestamp(),
      });
      setNotifications((prev) => prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    if (mode === 'demo') {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const item of unread.slice(0, 20)) {
        batch.update(doc(db, 'notifications', item.id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  };

  // ------------------------------------------------------------------
  // Management Actions
  // ------------------------------------------------------------------
  const writeAudit = async (action: string, targetCollection: string, targetId: string, summary: string) => {
    if (mode === 'demo') {
      setAuditLogs((prev) => [
        {
          id: `log_${Date.now()}`,
          residenceId: DEMO_RESIDENCE.id,
          actorUid: DEMO_MANAGER.uid,
          actorName: DEMO_MANAGER.displayName,
          action,
          targetCollection,
          targetId,
          summary,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      return;
    }
    if (!user || !targetResidenceId) return;
    await addDoc(collection(db, 'auditLogs'), {
      residenceId: targetResidenceId,
      actorUid: user.uid,
      actorName: sanitizeText(profile?.displayName || user.displayName || 'Manager', 80),
      action: sanitizeText(action, 80),
      targetCollection: sanitizeText(targetCollection, 64),
      targetId: sanitizeText(targetId, 128),
      summary: sanitizeText(summary, 300),
      createdAt: serverTimestamp(),
    });
  };

  const reviewMembership: PortalDataContextValue['reviewMembership'] = async (input) => {
    const targetMem = memberships.find((m) => m.id === input.membershipId);
    if (!targetMem) return;

    const occupancyDelta = computeRoomOccupancyTransitions({
      rooms,
      previousStatus: targetMem.status,
      previousRoomId: targetMem.roomId,
      nextStatus: input.status,
      nextRoomId: input.roomId,
    });
    if (occupancyDelta.error) {
      throw new Error(occupancyDelta.error);
    }

    const historyEntry: MembershipHistoryEntry = {
      status: input.status,
      actorUid: mode === 'demo' ? DEMO_MANAGER.uid : user?.uid || '',
      actorName: mode === 'demo' ? DEMO_MANAGER.displayName : sanitizeText(profile?.displayName || user?.displayName || 'Manager', 80),
      ...(input.roomNumber || targetMem.roomNumber ? { roomNumber: input.roomNumber || targetMem.roomNumber } : {}),
      ...(input.note ? { note: sanitizeText(input.note, 200) } : {}),
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...(targetMem.history || []), historyEntry].slice(-50);

    if (mode === 'demo') {
      setMemberships((prev) =>
        prev.map((m) =>
          m.id === input.membershipId
            ? {
                ...m,
                status: input.status,
                roomId: input.roomId ?? m.roomId,
                roomNumber: input.roomNumber ?? m.roomNumber,
                note: input.note ?? m.note,
                reviewedBy: DEMO_MANAGER.uid,
                history: nextHistory,
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );
      if (occupancyDelta.updates.length > 0) {
        setRooms((prev) =>
          prev.map((r) => {
            const u = occupancyDelta.updates.find((item) => item.roomId === r.id);
            return u ? { ...r, occupiedCount: u.occupiedCount, status: u.status, updatedAt: new Date().toISOString() } : r;
          })
        );
      }
      await writeAudit(
        `MEMBERSHIP_${input.status.toUpperCase()}`,
        'memberships',
        input.membershipId,
        `${input.status} ${targetMem.studentName}${input.roomNumber ? ` (${input.roomNumber})` : ''}`
      );
      return;
    }

    if (!user) return;
    await verifyManagementMutation(targetMem.residenceId, 'membership_review');
    try {
      const batch = writeBatch(db);
      const memUpdate: Record<string, unknown> = {
        status: input.status,
        reviewedBy: user.uid,
        history: nextHistory,
        updatedAt: serverTimestamp(),
      };
      if (input.roomId) memUpdate.roomId = input.roomId;
      if (input.roomNumber) memUpdate.roomNumber = sanitizeText(input.roomNumber, 24);
      if (input.note) memUpdate.note = sanitizeText(input.note, 300);

      batch.update(doc(db, 'memberships', input.membershipId), memUpdate);
      batch.update(doc(db, 'users', targetMem.uid), {
        activeResidenceId: targetMem.residenceId,
        activeResidenceName: targetMem.residenceName || activeResidence?.name || '',
        activeRoomNumber: input.roomNumber ? sanitizeText(input.roomNumber, 24) : targetMem.roomNumber || '',
        membershipStatus: input.status,
        updatedAt: serverTimestamp(),
      });

      for (const roomChange of occupancyDelta.updates) {
        batch.update(doc(db, 'rooms', roomChange.roomId), {
          occupiedCount: roomChange.occupiedCount,
          status: roomChange.status,
          updatedAt: serverTimestamp(),
        });
      }

      // Atomically increment invite code usesCount on first approval (respecting expiry/limits)
      if (input.status === 'approved' && targetMem.status !== 'approved' && targetMem.inviteCode) {
        const codeSnap = await getDoc(doc(db, 'invitationCodes', targetMem.inviteCode));
        if (codeSnap.exists()) {
          const rawCode = codeSnap.data();
          const normalizedCode: InvitationCodeRecord = {
            ...(rawCode as InvitationCodeRecord),
            expiresAt: rawCode.expiresAt ? tsToIso(rawCode.expiresAt) : undefined,
          };
          if (isInviteCodeUsable(normalizedCode).usable) {
            batch.update(doc(db, 'invitationCodes', targetMem.inviteCode), {
              usesCount: normalizedCode.usesCount + 1,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      const notifRef = doc(collection(db, 'notifications'));
      batch.set(notifRef, {
        uid: targetMem.uid,
        residenceId: targetMem.residenceId,
        type: 'membership',
        title:
          input.status === 'approved'
            ? 'Residence Membership Approved'
            : `Membership ${input.status}`,
        body:
          input.status === 'approved'
            ? `Welcome to ${targetMem.residenceName || 'your residence'}${input.roomNumber ? ` · Room ${input.roomNumber}` : ''}.`
            : input.note || 'Your residence membership status was updated by management.',
        link: '/student',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await writeAudit(
        `MEMBERSHIP_${input.status.toUpperCase()}`,
        'memberships',
        input.membershipId,
        `${input.status} ${targetMem.studentName}${input.roomNumber ? ` (${input.roomNumber})` : ''}`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `memberships/${input.membershipId}`);
    }
  };

  const createAnnouncement: PortalDataContextValue['createAnnouncement'] = async (input) => {
    const title = sanitizeText(input.title, 140);
    const body = sanitizeText(input.body, 2000);
    if (title.length < 3 || body.length < 5) throw new Error('Title and notice body are required.');

    if (mode === 'demo') {
      const ann: AnnouncementRecord = {
        id: `ann_${Date.now()}`,
        residenceId: DEMO_RESIDENCE.id,
        title,
        body,
        category: input.category,
        pinned: input.pinned,
        authorUid: DEMO_MANAGER.uid,
        authorName: DEMO_MANAGER.displayName,
        authorRole: 'residence_admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setAnnouncements((prev) => [ann, ...prev]);
      await writeAudit('ANNOUNCEMENT_CREATED', 'announcements', ann.id, `Published: ${title}`);
      return;
    }

    if (!user || !targetResidenceId) throw new Error('Management access required.');
    try {
      const docRef = await addDoc(collection(db, 'announcements'), {
        residenceId: targetResidenceId,
        title,
        body,
        category: input.category,
        pinned: input.pinned,
        authorUid: user.uid,
        authorName: sanitizeText(profile?.displayName || user.displayName || 'Residence Management', 80),
        authorRole:
          activeResidenceRole === 'platform_admin' ||
          activeResidenceRole === 'residence_owner' ||
          activeResidenceRole === 'caretaker'
            ? activeResidenceRole
            : 'residence_admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAudit('ANNOUNCEMENT_CREATED', 'announcements', docRef.id, `Published: ${title}`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'announcements');
    }
  };

  const updateAnnouncement: PortalDataContextValue['updateAnnouncement'] = async (announcementId, input) => {
    const title = sanitizeText(input.title, 140);
    const body = sanitizeText(input.body, 2000);
    if (title.length < 3 || body.length < 5) throw new Error('Title and notice body are required.');

    if (mode === 'demo') {
      setAnnouncements((prev) =>
        prev
          .map((a) =>
            a.id === announcementId
              ? {
                  ...a,
                  title,
                  body,
                  category: input.category,
                  pinned: input.pinned,
                  updatedAt: new Date().toISOString(),
                }
              : a
          )
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
      );
      await writeAudit('ANNOUNCEMENT_UPDATED', 'announcements', announcementId, `Updated: ${title}`);
      return;
    }

    try {
      await updateDoc(doc(db, 'announcements', announcementId), {
        title,
        body,
        category: input.category,
        pinned: input.pinned,
        updatedAt: serverTimestamp(),
      });
      await writeAudit('ANNOUNCEMENT_UPDATED', 'announcements', announcementId, `Updated: ${title}`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${announcementId}`);
    }
  };

  const toggleAnnouncementPin = async (announcementId: string, pinned: boolean) => {
    const existing = announcements.find((a) => a.id === announcementId);
    if (!existing) return;
    if (mode === 'demo') {
      setAnnouncements((prev) =>
        prev
          .map((a) => (a.id === announcementId ? { ...a, pinned } : a))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'announcements', announcementId), {
        pinned,
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${announcementId}`);
    }
  };

  const deleteAnnouncement = async (announcementId: string) => {
    if (mode === 'demo') {
      setAnnouncements((prev) => prev.filter((a) => a.id !== announcementId));
      return;
    }
    try {
      await deleteDoc(doc(db, 'announcements', announcementId));
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${announcementId}`);
    }
  };

  const updateMaintenanceTicket: PortalDataContextValue['updateMaintenanceTicket'] = async (input) => {
    const ticket = maintenanceRequests.find((m) => m.id === input.requestId);
    if (!ticket) return;

    if (mode === 'demo') {
      setMaintenanceRequests((prev) =>
        prev.map((m) =>
          m.id === input.requestId
            ? {
                ...m,
                status: input.status,
                assignedStaffName: input.assignedStaffName ?? m.assignedStaffName,
                publicResponse: input.publicResponse ?? m.publicResponse,
                updatedAt: new Date().toISOString(),
              }
            : m
        )
      );
      const newUpdates: MaintenanceUpdateRecord[] = [];
      if (input.publicResponse) {
        newUpdates.push({
          id: `mu_${Date.now()}_pub`,
          requestId: input.requestId,
          requestOwnerUid: ticket.uid,
          residenceId: DEMO_RESIDENCE.id,
          authorUid: DEMO_MANAGER.uid,
          authorName: DEMO_MANAGER.displayName,
          authorRole: 'residence_admin',
          message: input.publicResponse,
          statusTo: input.status,
          isInternal: false,
          createdAt: new Date().toISOString(),
        });
      }
      if (input.internalNote) {
        newUpdates.push({
          id: `mu_${Date.now()}_int`,
          requestId: input.requestId,
          requestOwnerUid: ticket.uid,
          residenceId: DEMO_RESIDENCE.id,
          authorUid: DEMO_MANAGER.uid,
          authorName: DEMO_MANAGER.displayName,
          authorRole: 'residence_admin',
          message: input.internalNote,
          statusTo: input.status,
          isInternal: true,
          createdAt: new Date().toISOString(),
        });
      }
      if (newUpdates.length > 0) setMaintenanceUpdates((prev) => [...prev, ...newUpdates]);
      await writeAudit('FIXIT_UPDATED', 'maintenanceRequests', input.requestId, `Status -> ${input.status}`);
      return;
    }

    if (!user || !targetResidenceId) return;
    try {
      const updatePayload: Record<string, unknown> = {
        status: input.status,
        updatedAt: serverTimestamp(),
      };
      if (input.assignedStaffName !== undefined) {
        updatePayload.assignedStaffName = sanitizeText(input.assignedStaffName, 80);
      }
      if (input.publicResponse !== undefined && input.publicResponse.trim()) {
        updatePayload.publicResponse = sanitizeText(input.publicResponse, 600);
      }
      await updateDoc(doc(db, 'maintenanceRequests', input.requestId), updatePayload);

      const authorRole =
        activeResidenceRole === 'platform_admin' ||
        activeResidenceRole === 'residence_owner' ||
        activeResidenceRole === 'caretaker'
          ? activeResidenceRole
          : 'residence_admin';
      const authorName = sanitizeText(profile?.displayName || user.displayName || 'Staff', 80);

      if (input.publicResponse?.trim()) {
        await addDoc(collection(db, 'maintenanceUpdates'), {
          requestId: input.requestId,
          requestOwnerUid: ticket.uid,
          residenceId: targetResidenceId,
          authorUid: user.uid,
          authorName,
          authorRole,
          message: sanitizeText(input.publicResponse, 800),
          statusTo: input.status,
          isInternal: false,
          createdAt: serverTimestamp(),
        });
      }
      if (input.internalNote?.trim()) {
        await addDoc(collection(db, 'maintenanceUpdates'), {
          requestId: input.requestId,
          requestOwnerUid: ticket.uid,
          residenceId: targetResidenceId,
          authorUid: user.uid,
          authorName,
          authorRole,
          message: sanitizeText(input.internalNote, 800),
          statusTo: input.status,
          isInternal: true,
          createdAt: serverTimestamp(),
        });
      }
      await addDoc(collection(db, 'notifications'), {
        uid: ticket.uid,
        residenceId: targetResidenceId,
        type: 'maintenance',
        title: `FixIt "${ticket.title}" updated to ${input.status}`,
        body: input.publicResponse?.trim() || `Your request status changed to ${input.status}.`,
        link: '/student/fixit',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAudit('FIXIT_UPDATED', 'maintenanceRequests', input.requestId, `Status -> ${input.status}`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `maintenanceRequests/${input.requestId}`);
    }
  };

  const logDelivery: PortalDataContextValue['logDelivery'] = async (input) => {
    const courier = sanitizeText(input.courier, 80);
    const description = sanitizeText(input.description, 240);
    if (courier.length < 2 || description.length < 2) throw new Error('Courier and parcel description are required.');

    if (mode === 'demo') {
      const del: DeliveryRecord = {
        id: `del_${Date.now()}`,
        residenceId: DEMO_RESIDENCE.id,
        residentUid: input.residentUid,
        residentName: input.residentName,
        roomNumber: input.roomNumber,
        courier,
        trackingRef: input.trackingRef?.trim() || undefined,
        description,
        status: 'Awaiting Collection',
        loggedByUid: DEMO_MANAGER.uid,
        loggedByName: DEMO_MANAGER.displayName,
        collectedConfirmedByResident: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setDeliveries((prev) => [del, ...prev]);
      await writeAudit('DELIVERY_LOGGED', 'deliveries', del.id, `Logged ${courier} parcel for ${input.residentName}`);
      return;
    }

    if (!user || !targetResidenceId) return;
    try {
      const payload: Record<string, unknown> = {
        residenceId: targetResidenceId,
        residentUid: input.residentUid,
        residentName: sanitizeText(input.residentName, 80),
        roomNumber: sanitizeText(input.roomNumber || 'Desk', 24),
        courier,
        description,
        status: 'Awaiting Collection',
        loggedByUid: user.uid,
        loggedByName: sanitizeText(profile?.displayName || user.displayName || 'Caretaker', 80),
        collectedConfirmedByResident: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.trackingRef?.trim()) payload.trackingRef = sanitizeText(input.trackingRef, 64);

      const docRef = await addDoc(collection(db, 'deliveries'), payload);
      await addDoc(collection(db, 'notifications'), {
        uid: input.residentUid,
        residenceId: targetResidenceId,
        type: 'delivery',
        title: `Parcel arrived (${courier})`,
        body: `${description}. Ready for collection at the residence front desk.`,
        link: '/student/services',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAudit('DELIVERY_LOGGED', 'deliveries', docRef.id, `Logged ${courier} parcel for ${input.residentName}`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'deliveries');
    }
  };

  const markDeliveryCollectedByStaff = async (deliveryId: string) => {
    if (mode === 'demo') {
      setDeliveries((prev) =>
        prev.map((d) => (d.id === deliveryId ? { ...d, status: 'Collected', updatedAt: new Date().toISOString() } : d))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'deliveries', deliveryId), {
        status: 'Collected',
        updatedAt: serverTimestamp(),
      });
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `deliveries/${deliveryId}`);
    }
  };

  const moderatePost: PortalDataContextValue['moderatePost'] = async (input) => {
    if (mode === 'demo') {
      setCommunityPosts((prev) =>
        prev.map((p) =>
          p.id === input.postId
            ? {
                ...p,
                pinned: input.pinned !== undefined ? input.pinned : p.pinned,
                hiddenByMod: input.hiddenByMod !== undefined ? input.hiddenByMod : p.hiddenByMod,
              }
            : p
        )
      );
      return;
    }
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.pinned !== undefined) payload.pinned = input.pinned;
    if (input.hiddenByMod !== undefined) payload.hiddenByMod = input.hiddenByMod;
    try {
      await updateDoc(doc(db, 'communityPosts', input.postId), payload);
      await writeAudit(
        'COMMUNITY_POST_MODERATED',
        'communityPosts',
        input.postId,
        `Updated post moderation (pinned=${String(input.pinned)}, hidden=${String(input.hiddenByMod)})`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityPosts/${input.postId}`);
    }
  };

  const moderateComment: PortalDataContextValue['moderateComment'] = async (input) => {
    if (mode === 'demo') {
      setComments((prev) =>
        prev.map((c) => (c.id === input.commentId ? { ...c, hiddenByMod: input.hiddenByMod } : c))
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'comments', input.commentId), {
        hiddenByMod: input.hiddenByMod,
        updatedAt: serverTimestamp(),
      });
      await writeAudit(
        'COMMUNITY_COMMENT_MODERATED',
        'comments',
        input.commentId,
        `${input.hiddenByMod ? 'Hid' : 'Restored'} community comment`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `comments/${input.commentId}`);
    }
  };

  const deleteCommunityPost = async (postId: string) => {
    const existing = communityPosts.find((p) => p.id === postId);
    if (mode === 'demo') {
      setCommunityPosts((prev) => prev.filter((p) => p.id !== postId));
      setCommunityAuthorRecords((prev) => prev.filter((r) => r.targetId !== postId));
      await writeAudit('POST_DELETED', 'communityPosts', postId, 'Removed community post');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'communityPosts', postId));
      if (existing?.isAnonymous) {
        batch.delete(doc(db, 'communityAuthorRecords', postId));
      }
      await batch.commit();
      if (canModerateCommunity(activeResidenceRole)) {
        await writeAudit('POST_DELETED', 'communityPosts', postId, 'Removed community post via moderation');
      }
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `communityPosts/${postId}`);
    }
  };

  const revealAnonymousAuthor: PortalDataContextValue['revealAnonymousAuthor'] = async (input) => {
    if (!canModerateCommunity(activeResidenceRole) && mode !== 'demo') {
      throw new Error('Only the Residence Owner or Residence Administrator can inspect anonymous author records.');
    }
    const matched = communityAuthorRecords.find((r) => r.targetId === input.targetId) || null;
    if (mode === 'demo') {
      await writeAudit(
        'ANONYMOUS_AUTHOR_INSPECTED',
        'communityAuthorRecords',
        input.targetId,
        `Inspected anonymous ${input.targetType} identity${input.reason ? ` (${sanitizeText(input.reason, 120)})` : ''}`
      );
      return matched;
    }
    try {
      const snap = await getDoc(doc(db, 'communityAuthorRecords', input.targetId));
      if (!snap.exists()) return null;
      const data = snap.data();
      const record: CommunityAuthorRecord = {
        ...(data as Omit<CommunityAuthorRecord, 'id'>),
        id: snap.id,
        createdAt: tsToIso(data.createdAt),
      };
      await writeAudit(
        'ANONYMOUS_AUTHOR_INSPECTED',
        'communityAuthorRecords',
        input.targetId,
        `Inspected anonymous ${input.targetType} author (${record.authorName})${
          input.reason ? ` · Reason: ${sanitizeText(input.reason, 120)}` : ''
        }`
      );
      await loadLiveData();
      return record;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `communityAuthorRecords/${input.targetId}`);
    }
  };

  const warnOrMuteResident: PortalDataContextValue['warnOrMuteResident'] = async (input) => {
    if (!canModerateCommunity(activeResidenceRole) && mode !== 'demo') {
      throw new Error('Only Residence Owners and Administrators can warn or mute community members.');
    }
    const cleanUid = sanitizeText(input.targetUid, 128);
    const cleanName = sanitizeText(input.targetName, 80);
    if (!cleanUid || cleanUid === 'anonymous' || cleanUid === 'deleted') {
      throw new Error('A valid resident account is required to apply moderation actions.');
    }
    const resId = mode === 'demo' ? DEMO_RESIDENCE.id : targetResidenceId;
    if (!resId) return;
    const stateId = `${resId}_${cleanUid}`;
    const existing = communityModerationStates.find((m) => m.id === stateId);
    const nextWarnings = input.clearRestriction
      ? existing?.warningCount || 0
      : (existing?.warningCount || 0) + 1;
    const restrictedUntilDate =
      !input.clearRestriction && input.restrictedHours && input.restrictedHours > 0
        ? new Date(Date.now() + input.restrictedHours * 3_600_000)
        : undefined;

    if (mode === 'demo') {
      const nextRecord: CommunityModerationStateRecord = {
        id: stateId,
        residenceId: resId,
        uid: cleanUid,
        displayName: cleanName,
        warningCount: nextWarnings,
        lastWarningNote: input.clearRestriction ? 'Restriction cleared by management.' : sanitizeText(input.warningNote || 'Community guideline reminder', 300),
        restrictedUntil: restrictedUntilDate?.toISOString(),
        isMutedPermanently: input.clearRestriction ? false : Boolean(input.isMutedPermanently),
        updatedBy: DEMO_MANAGER.uid,
        updatedAt: new Date().toISOString(),
      };
      setCommunityModerationStates((prev) => {
        const others = prev.filter((m) => m.id !== stateId);
        return [nextRecord, ...others];
      });
      await writeAudit('COMMUNITY_RESIDENT_MODERATED', 'communityModerationStates', stateId, `Updated moderation for ${cleanName}`);
      return;
    }

    if (!user) return;
    try {
      const payload: Record<string, unknown> = {
        id: stateId,
        residenceId: resId,
        uid: cleanUid,
        displayName: cleanName,
        warningCount: nextWarnings,
        isMutedPermanently: input.clearRestriction ? false : Boolean(input.isMutedPermanently),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (input.warningNote?.trim()) {
        payload.lastWarningNote = sanitizeText(input.warningNote, 300);
      } else if (input.clearRestriction) {
        payload.lastWarningNote = 'Restriction cleared by Residence Management.';
      }
      if (restrictedUntilDate) {
        payload.restrictedUntil = Timestamp.fromDate(restrictedUntilDate);
      }
      await setDoc(doc(db, 'communityModerationStates', stateId), payload);

      await addDoc(collection(db, 'notifications'), {
        uid: cleanUid,
        residenceId: resId,
        type: 'community',
        title: input.clearRestriction
          ? 'Community Posting Restriction Cleared'
          : input.isMutedPermanently
          ? 'Community Posting Muted'
          : restrictedUntilDate
          ? 'Community Posting Temporarily Restricted'
          : 'Community Moderation Warning',
        body: sanitizeText(
          input.clearRestriction
            ? 'Residence Management restored your community posting access.'
            : input.warningNote || 'Please follow residence community guidelines when posting.',
          320
        ),
        link: '/student/community',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await writeAudit(
        'COMMUNITY_RESIDENT_MODERATED',
        'communityModerationStates',
        stateId,
        `${input.clearRestriction ? 'Cleared restriction' : input.isMutedPermanently ? 'Muted' : 'Warned'} ${cleanName}`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `communityModerationStates/${stateId}`);
    }
  };

  const directPostToFixIt: PortalDataContextValue['directPostToFixIt'] = async (input) => {
    const cleanNote = sanitizeText(
      input.note || 'Maintenance and safety repairs are handled directly through FixIt tickets.',
      300
    );
    const post = communityPosts.find((p) => p.id === input.postId);
    if (!post) return;

    if (mode === 'demo') {
      setCommunityPosts((prev) =>
        prev.map((p) =>
          p.id === input.postId ? { ...p, directedToFixIt: true, fixItNote: cleanNote } : p
        )
      );
      await writeAudit('COMMUNITY_DIRECTED_TO_FIXIT', 'communityPosts', input.postId, `Directed "${post.title}" to FixIt`);
      return;
    }

    if (!user || !targetResidenceId) return;
    try {
      await updateDoc(doc(db, 'communityPosts', input.postId), {
        directedToFixIt: true,
        fixItNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      let targetUid = post.authorUid !== 'anonymous' && post.authorUid !== 'deleted' ? post.authorUid : '';
      if (!targetUid && post.isAnonymous) {
        const mapped = communityAuthorRecords.find((r) => r.targetId === post.id);
        if (mapped) targetUid = mapped.authorUid;
      }
      if (targetUid && targetUid !== user.uid) {
        await addDoc(collection(db, 'notifications'), {
          uid: targetUid,
          residenceId: targetResidenceId,
          type: 'community',
          title: 'Please log this issue in FixIt',
          body: cleanNote,
          link: '/student/fixit',
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await writeAudit(
        'COMMUNITY_DIRECTED_TO_FIXIT',
        'communityPosts',
        input.postId,
        `Directed community post "${post.title}" to FixIt`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communityPosts/${input.postId}`);
    }
  };

  const addRoom: PortalDataContextValue['addRoom'] = async (input) => {
    const roomNumber = sanitizeText(input.roomNumber, 24);
    if (!roomNumber) throw new Error('Room number is required.');
    if (mode === 'demo') {
      setRooms((prev) => [
        ...prev,
        {
          id: `room_${Date.now()}`,
          residenceId: DEMO_RESIDENCE.id,
          roomNumber,
          block: input.block,
          floor: input.floor,
          roomType: input.roomType,
          capacity: input.capacity,
          occupiedCount: 0,
          status: 'Available',
          monthlyRentKes: input.monthlyRentKes,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
      return;
    }
    if (!targetResidenceId) return;
    try {
      const payload: Record<string, unknown> = {
        residenceId: targetResidenceId,
        roomNumber,
        roomType: input.roomType,
        capacity: Math.max(1, Math.min(10, Math.round(input.capacity))),
        occupiedCount: 0,
        status: 'Available',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.block?.trim()) payload.block = sanitizeText(input.block, 32);
      if (input.floor?.trim()) payload.floor = sanitizeText(input.floor, 24);
      if (input.monthlyRentKes) payload.monthlyRentKes = Math.round(input.monthlyRentKes);
      await addDoc(collection(db, 'rooms'), payload);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'rooms');
    }
  };

  const updateResidenceDetails: PortalDataContextValue['updateResidenceDetails'] = async (input) => {
    const name = sanitizeText(input.name, 120);
    const area = sanitizeText(input.area, 80);
    const city = sanitizeText(input.city || activeResidence?.city || 'Nairobi', 60);
    const address = sanitizeText(input.address, 180);
    const description = sanitizeText(input.description || '', 1000);
    const totalRooms = Math.max(1, Math.min(5000, Math.round(input.totalRooms)));
    if (name.length < 2 || area.length < 2 || address.length < 3) {
      throw new Error('Residence name, area, and street address are required.');
    }

    const extraUpdates: Record<string, unknown> = {
      name,
      area,
      city,
      address,
      description,
      totalRooms,
    };
    if (input.propertyType !== undefined) extraUpdates.propertyType = sanitizeText(input.propertyType, 80);
    if (input.contactPhone !== undefined) extraUpdates.contactPhone = sanitizeText(input.contactPhone, 32);
    if (input.contactEmail !== undefined) extraUpdates.contactEmail = sanitizeText(input.contactEmail, 160);
    if (input.ownerName !== undefined) extraUpdates.ownerName = sanitizeText(input.ownerName, 80);
    if (input.buildingCount !== undefined) {
      extraUpdates.buildingCount = Math.max(1, Math.min(50, Math.round(input.buildingCount)));
    }
    if (input.buildings !== undefined) {
      extraUpdates.buildings = input.buildings.map((b) => sanitizeText(b, 60)).filter(Boolean).slice(0, 50);
    }
    if (input.totalBedCapacity !== undefined) {
      extraUpdates.totalBedCapacity = Math.max(1, Math.min(20000, Math.round(input.totalBedCapacity)));
    }
    if (input.facilities !== undefined) {
      extraUpdates.facilities = input.facilities.map((f) => sanitizeText(f, 60)).filter(Boolean).slice(0, 30);
    }

    if (mode === 'demo') {
      setResidences((prev) =>
        prev.map((r) =>
          r.id === DEMO_RESIDENCE.id
            ? { ...r, ...extraUpdates, updatedAt: new Date().toISOString() }
            : r
        )
      );
      await writeAudit('RESIDENCE_UPDATED', 'residences', DEMO_RESIDENCE.id, `Updated details for ${name}`);
      return;
    }

    if (!user || !targetResidenceId) return;
    await verifyManagementMutation(targetResidenceId, 'settings_update');
    try {
      await updateDoc(doc(db, 'residences', targetResidenceId), {
        ...extraUpdates,
        updatedAt: serverTimestamp(),
      });
      await writeAudit('RESIDENCE_UPDATED', 'residences', targetResidenceId, `Updated details for ${name}`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `residences/${targetResidenceId}`);
    }
  };

  const createResidence: PortalDataContextValue['createResidence'] = async (input) => {
    const name = sanitizeText(input.name, 120);
    const area = sanitizeText(input.area, 80);
    const city = sanitizeText(input.city, 60);
    const address = sanitizeText(input.address, 180);
    const description = sanitizeText(input.description || '', 1000);
    const totalRooms = Math.max(1, Math.min(5000, Math.round(input.totalRooms)));

    if (name.length < 2 || area.length < 2 || city.length < 2 || address.length < 3) {
      throw new Error('Residence name, neighborhood/campus area, city, and street address are required.');
    }

    const slug = (input.id || name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    const resId = `${slug || 'residence'}_${Date.now().toString(36)}`;

    if (mode === 'demo') {
      const created: Residence = {
        id: resId,
        name,
        area,
        city,
        address,
        description,
        totalRooms,
        occupiedRooms: 0,
        active: true,
        verificationStatus: 'approved',
        ownerUid: DEMO_MANAGER.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setResidences((prev) => [...prev, created]);
      return resId;
    }

    if (!user || !isPlatformAdmin) {
      throw new Error('Platform Administrator permissions are required to register a new residence directly.');
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'residences', resId), {
        id: resId,
        name,
        area,
        city,
        address,
        description,
        totalRooms,
        occupiedRooms: 0,
        active: true,
        verificationStatus: 'approved',
        ownerUid: user.uid,
        approvedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'staff', `${resId}_${user.uid}`), {
        uid: user.uid,
        residenceId: resId,
        displayName: sanitizeText(profile?.displayName || user.displayName || 'Residence Owner', 80),
        staffEmail: user.email || '',
        role: 'residence_owner',
        active: true,
        assignedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'residenceSettings', resId), {
        residenceId: resId,
        wifiSsid: `${name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18) || 'Residence'}_WiFi`,
        wifiPasswordHint: 'Issued at reception upon room check-in',
        caretakerName: sanitizeText(profile?.displayName || 'On-duty Caretaker', 80),
        caretakerPhone: 'Not configured',
        securityPhone: 'Not configured',
        officeHours: 'Mon–Sat · 08:00 – 18:00',
        rules: ['Quiet hours 22:30 – 06:30', 'All guests sign in at front security desk'],
        facilities: ['Student Study Lounge', 'High-Speed Wi-Fi'],
        schedules: ['Corridor Cleaning: Mon / Wed / Fri'],
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSelectedResidenceIdState(resId);
      await loadLiveData();
      return resId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `residences/${resId}`);
    }
  };

  const saveResidenceSettings: PortalDataContextValue['saveResidenceSettings'] = async (input) => {
    if (mode === 'demo') {
      setSettings((prev) => (prev ? { ...prev, ...input, updatedAt: new Date().toISOString() } : prev));
      return;
    }
    if (!user || !targetResidenceId) return;
    await verifyManagementMutation(targetResidenceId, 'settings_update');
    try {
      const payload = {
        residenceId: targetResidenceId,
        wifiSsid: sanitizeText(input.wifiSsid ?? settings?.wifiSsid ?? 'Residence_WiFi', 64),
        wifiPasswordHint: sanitizeText(input.wifiPasswordHint ?? settings?.wifiPasswordHint ?? '', 120),
        wifiScheduleNote: sanitizeText(input.wifiScheduleNote ?? settings?.wifiScheduleNote ?? '', 240),
        caretakerName: sanitizeText(input.caretakerName ?? settings?.caretakerName ?? '', 80),
        caretakerPhone: sanitizeText(input.caretakerPhone ?? settings?.caretakerPhone ?? '', 32),
        securityPhone: sanitizeText(input.securityPhone ?? settings?.securityPhone ?? '', 32),
        officeHours: sanitizeText(input.officeHours ?? settings?.officeHours ?? '', 120),
        rules: (input.rules ?? settings?.rules ?? []).slice(0, 30),
        facilities: (input.facilities ?? settings?.facilities ?? []).slice(0, 30),
        schedules: (input.schedules ?? settings?.schedules ?? []).slice(0, 30),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      const existingDoc = await getDoc(doc(db, 'residenceSettings', targetResidenceId));
      if (existingDoc.exists()) {
        await updateDoc(doc(db, 'residenceSettings', targetResidenceId), payload);
      } else {
        await setDoc(doc(db, 'residenceSettings', targetResidenceId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      await writeAudit('SETTINGS_UPDATED', 'residenceSettings', targetResidenceId, 'Updated residence operations settings');
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `residenceSettings/${targetResidenceId}`);
    }
  };

  const generateInviteCode = async (maxUses: number, expiresInDays = 30) => {
    const resId = activeResidence?.id || targetResidenceId || 'residence';
    const areaTag = (activeResidence?.area || 'RES').slice(0, 6);
    const clampedDays = Math.max(1, Math.min(365, Math.round(expiresInDays)));
    const expiryDate = new Date(Date.now() + clampedDays * 86_400_000);

    if (mode === 'demo') {
      const rand = Math.random().toString(16).slice(2, 6).toUpperCase().padEnd(4, 'A');
      const code = `KAA-DEMO-${rand}2026`.slice(0, 32);
      const record: InvitationCodeRecord = {
        code,
        residenceId: DEMO_RESIDENCE.id,
        residenceName: DEMO_RESIDENCE.name,
        maxUses,
        usesCount: 0,
        active: true,
        expiresAt: expiryDate.toISOString(),
        createdBy: DEMO_MANAGER.uid,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setInviteCodes((prev) => [record, ...prev]);
      await writeAudit('INVITE_CODE_GENERATED', 'invitationCodes', code, `Generated code ${code} (${maxUses} uses, ${clampedDays}d)`);
      return code;
    }

    if (!user || !targetResidenceId) throw new Error('Management authentication required.');
    const idToken = await user.getIdToken();
    const resp = await fetch('/api/invitations/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ residenceId: resId, areaTag }),
    });
    const data = await resp.json();
    if (!resp.ok || !data?.ok || !data?.code) {
      throw new Error(data?.error || 'Backend failed to generate signed invitation code.');
    }
    const code: string = data.code;

    try {
      await setDoc(doc(db, 'invitationCodes', code), {
        code,
        residenceId: targetResidenceId,
        residenceName: sanitizeText(activeResidence?.name || 'KaaLink Residence', 120),
        maxUses: Math.max(1, Math.min(5000, Math.round(maxUses))),
        usesCount: 0,
        active: true,
        expiresAt: Timestamp.fromDate(expiryDate),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAudit('INVITE_CODE_GENERATED', 'invitationCodes', code, `Generated code ${code} (${maxUses} uses, ${clampedDays}d)`);
      await loadLiveData();
      return code;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `invitationCodes/${code}`);
    }
  };

  const toggleInviteCodeActive = async (code: string, active: boolean) => {
    if (mode === 'demo') {
      setInviteCodes((prev) => prev.map((c) => (c.code === code ? { ...c, active } : c)));
      await writeAudit('INVITE_CODE_TOGGLED', 'invitationCodes', code, `${active ? 'Reactivated' : 'Revoked'} invite code ${code}`);
      return;
    }
    if (!targetResidenceId) return;
    await verifyManagementMutation(targetResidenceId, 'settings_update');
    try {
      await updateDoc(doc(db, 'invitationCodes', code), {
        active,
        updatedAt: serverTimestamp(),
      });
      await writeAudit('INVITE_CODE_TOGGLED', 'invitationCodes', code, `${active ? 'Reactivated' : 'Revoked'} invite code ${code}`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invitationCodes/${code}`);
    }
  };

  const upsertStaffMember: PortalDataContextValue['upsertStaffMember'] = async (input) => {
    const cleanUid = sanitizeText(input.uid, 128);
    const cleanName = sanitizeText(input.displayName, 80);
    if (!cleanUid || cleanName.length < 2) throw new Error('Valid User UID and Display Name required.');

    if (!canManageStaffRole({ actorRole: activeResidenceRole, targetRole: input.role })) {
      throw new Error(`Your role (${activeResidenceRole}) cannot assign the ${input.role} role.`);
    }

    if (mode === 'demo') {
      const id = `${DEMO_RESIDENCE.id}_${cleanUid}`;
      setStaff((prev) => {
        const exists = prev.some((s) => s.id === id);
        if (exists) {
          return prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  displayName: cleanName,
                  role: input.role,
                  active: input.active,
                  canPreviewStudent:
                    input.canPreviewStudent !== undefined ? input.canPreviewStudent : s.canPreviewStudent,
                }
              : s
          );
        }
        return [
          ...prev,
          {
            id,
            uid: cleanUid,
            residenceId: DEMO_RESIDENCE.id,
            displayName: cleanName,
            staffEmail: input.staffEmail,
            role: input.role,
            active: input.active,
            canPreviewStudent: Boolean(input.canPreviewStudent),
            assignedBy: DEMO_MANAGER.uid,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ];
      });
      await writeAudit('STAFF_UPDATED', 'staff', id, `Assigned ${cleanName} as ${input.role}`);
      return;
    }

    if (!user || !targetResidenceId) return;
    await verifyManagementMutation(targetResidenceId, 'staff_assign', input.role);
    const staffId = `${targetResidenceId}_${cleanUid}`;
    try {
      const existingDoc = await getDoc(doc(db, 'staff', staffId));
      const payload: Record<string, unknown> = {
        uid: cleanUid,
        residenceId: targetResidenceId,
        displayName: cleanName,
        role: input.role,
        active: input.active,
        assignedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (input.staffEmail?.trim()) payload.staffEmail = sanitizeText(input.staffEmail, 160);
      if (input.canPreviewStudent !== undefined) {
        payload.canPreviewStudent = input.canPreviewStudent;
      }

      if (existingDoc.exists()) {
        await updateDoc(doc(db, 'staff', staffId), payload);
      } else {
        await setDoc(doc(db, 'staff', staffId), {
          ...payload,
          canPreviewStudent: Boolean(input.canPreviewStudent),
          createdAt: serverTimestamp(),
        });
      }
      await writeAudit('STAFF_UPDATED', 'staff', staffId, `Assigned ${cleanName} as ${input.role} (${input.active ? 'active' : 'inactive'})`);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `staff/${staffId}`);
    }
  };

  const toggleStaffStudentPreview: PortalDataContextValue['toggleStaffStudentPreview'] = async (input) => {
    const member = staff.find((s) => s.id === input.staffId);
    if (!member) return;

    if (mode === 'demo') {
      setStaff((prev) =>
        prev.map((s) => (s.id === input.staffId ? { ...s, canPreviewStudent: input.canPreviewStudent } : s))
      );
      await writeAudit(
        'CARETAKER_PREVIEW_TOGGLED',
        'staff',
        input.staffId,
        `${input.canPreviewStudent ? 'Granted' : 'Revoked'} student preview for ${member.displayName}`
      );
      return;
    }

    if (!user || !targetResidenceId) return;
    await verifyManagementMutation(targetResidenceId, 'staff_assign', member.role);
    try {
      await updateDoc(doc(db, 'staff', input.staffId), {
        canPreviewStudent: input.canPreviewStudent,
        updatedAt: serverTimestamp(),
      });
      await writeAudit(
        'CARETAKER_PREVIEW_TOGGLED',
        'staff',
        input.staffId,
        `${input.canPreviewStudent ? 'Granted' : 'Revoked'} student preview for ${member.displayName}`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staff/${input.staffId}`);
    }
  };

  const updateResidenceOperatingStatus: PortalDataContextValue['updateResidenceOperatingStatus'] = async (input) => {
    if (activeResidenceRole !== 'residence_owner' && mode !== 'demo') {
      throw new Error('Only the Residence Owner can update residence operating status.');
    }

    if (mode === 'demo') {
      setResidences((prev) =>
        prev.map((r) =>
          r.id === DEMO_RESIDENCE.id
            ? {
                ...r,
                operatingStatus: input.status,
                active: false,
                inactivityReason: input.reason ?? r.inactivityReason,
                reactivationNotes: input.notes ?? r.reactivationNotes,
                updatedAt: new Date().toISOString(),
              }
            : r
        )
      );
      return;
    }

    if (!user || !activeResidence) return;
    const resId = activeResidence.id;
    try {
      if (input.status === 'temporarily_inactive') {
        const cleanReason = sanitizeText(input.reason || '', 300);
        if (cleanReason.length < 5) {
          throw new Error('Please provide a clear reason (5+ characters) for marking the residence temporarily inactive.');
        }
        const closureEligibleDate = new Date(Date.now() + 180 * 86_400_000);
        await updateDoc(doc(db, 'residences', resId), {
          operatingStatus: 'temporarily_inactive',
          active: false,
          inactivityReason: cleanReason,
          inactiveSince: serverTimestamp(),
          closureEligibleAt: Timestamp.fromDate(closureEligibleDate),
          updatedAt: serverTimestamp(),
        });

        // Notify active staff and approved residents about temporary pause
        const notifyUids = new Set<string>();
        for (const s of staff) {
          if (s.active && s.uid !== user.uid) notifyUids.add(s.uid);
        }
        for (const m of memberships) {
          if (m.status === 'approved' && m.uid !== user.uid) notifyUids.add(m.uid);
        }
        const batch = writeBatch(db);
        for (const uid of Array.from(notifyUids).slice(0, 60)) {
          const nRef = doc(collection(db, 'notifications'));
          batch.set(nRef, {
            uid,
            residenceId: resId,
            type: 'platform',
            title: `${activeResidence.name} Marked Temporarily Inactive`,
            body: `Owner notice: ${cleanReason}. Normal invitations and new bookings are paused.`,
            link: '/portals',
            read: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        await writeAudit(
          'RESIDENCE_MARKED_INACTIVE',
          'residences',
          resId,
          `Marked temporarily inactive: ${cleanReason}`
        );
      } else {
        const cleanNotes = sanitizeText(input.notes || 'Owner requested operational reactivation.', 300);
        await updateDoc(doc(db, 'residences', resId), {
          operatingStatus: 'pending_reactivation',
          pendingReactivationRequestedAt: serverTimestamp(),
          reactivationNotes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
        await writeAudit(
          'RESIDENCE_REACTIVATION_REQUESTED',
          'residences',
          resId,
          `Requested Platform Admin reactivation: ${cleanNotes}`
        );
      }
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `residences/${resId}`);
    }
  };

  const transferResidenceOwnership: PortalDataContextValue['transferResidenceOwnership'] = async (input) => {
    const targetUid = sanitizeText(input.targetUid, 128);
    const targetName = sanitizeText(input.targetName, 80);
    if (!targetUid || targetName.length < 2) {
      throw new Error('New owner UID and display name are required.');
    }
    if (activeResidenceRole !== 'residence_owner' && mode !== 'demo') {
      throw new Error('Only the current Residence Owner can transfer primary ownership.');
    }
    if (user && targetUid === user.uid) {
      throw new Error('Select a different verified account to transfer ownership.');
    }

    if (mode === 'demo') {
      setResidences((prev) =>
        prev.map((r) =>
          r.id === DEMO_RESIDENCE.id
            ? { ...r, ownerUid: targetUid, ownerName: targetName, updatedAt: new Date().toISOString() }
            : r
        )
      );
      await writeAudit('OWNERSHIP_TRANSFERRED', 'residences', DEMO_RESIDENCE.id, `Transferred ownership to ${targetName}`);
      return;
    }

    if (!user || !activeResidence) return;
    const resId = activeResidence.id;
    const targetStaffId = `${resId}_${targetUid}`;
    const currentStaffId = `${resId}_${user.uid}`;

    try {
      const targetStaffSnap = await getDoc(doc(db, 'staff', targetStaffId));
      const currentStaffSnap = await getDoc(doc(db, 'staff', currentStaffId));
      const batch = writeBatch(db);

      const newOwnerPayload: Record<string, unknown> = {
        uid: targetUid,
        residenceId: resId,
        displayName: targetName,
        role: 'residence_owner',
        active: true,
        assignedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (input.targetEmail?.trim()) {
        newOwnerPayload.staffEmail = sanitizeText(input.targetEmail, 160);
      }
      if (targetStaffSnap.exists()) {
        batch.update(doc(db, 'staff', targetStaffId), newOwnerPayload);
      } else {
        batch.set(doc(db, 'staff', targetStaffId), {
          ...newOwnerPayload,
          canPreviewStudent: true,
          createdAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'residences', resId), {
        ownerUid: targetUid,
        ownerName: targetName,
        ownershipTransferredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (currentStaffSnap.exists()) {
        batch.update(doc(db, 'staff', currentStaffId), {
          role: input.demoteSelfToAdmin ? 'residence_admin' : currentStaffSnap.data().role,
          active: input.demoteSelfToAdmin,
          updatedAt: serverTimestamp(),
        });
      }

      const notifRef = doc(collection(db, 'notifications'));
      batch.set(notifRef, {
        uid: targetUid,
        residenceId: resId,
        type: 'platform',
        title: `Ownership Transferred: ${activeResidence.name}`,
        body: `You are now the primary Residence Owner of ${activeResidence.name}.`,
        link: `/management?residence=${encodeURIComponent(resId)}`,
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await writeAudit(
        'OWNERSHIP_TRANSFERRED',
        'residences',
        resId,
        `Transferred primary ownership to ${targetName} (${targetUid})`
      );
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `residences/${resId}`);
    }
  };

  // Explicit user-triggered Firestore initialization for Platform Admin
  const seedInitialResidence = async () => {
    if (mode === 'demo' || !user) return;
    const resId = 'chiromo_court_uon';
    try {
      const existing = await getDoc(doc(db, 'residences', resId));
      if (existing.exists()) {
        await loadLiveData();
        return;
      }
      const batch = writeBatch(db);
      batch.set(doc(db, 'residences', resId), {
        id: resId,
        name: 'Chiromo Court Residence',
        area: 'Chiromo / Riverside',
        city: 'Nairobi',
        address: 'Riverside Drive Lane 4',
        description: DEMO_RESIDENCE.description,
        totalRooms: 48,
        occupiedRooms: 12,
        active: true,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'staff', `${resId}_${user.uid}`), {
        uid: user.uid,
        residenceId: resId,
        displayName: sanitizeText(profile?.displayName || user.displayName || 'Platform Admin', 80),
        staffEmail: user.email || '',
        role: 'residence_admin',
        active: true,
        assignedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'residenceSettings', resId), {
        residenceId: resId,
        wifiSsid: DEMO_SETTINGS.wifiSsid,
        wifiPasswordHint: DEMO_SETTINGS.wifiPasswordHint,
        wifiScheduleNote: DEMO_SETTINGS.wifiScheduleNote,
        caretakerName: DEMO_SETTINGS.caretakerName,
        caretakerPhone: DEMO_SETTINGS.caretakerPhone,
        securityPhone: DEMO_SETTINGS.securityPhone,
        officeHours: DEMO_SETTINGS.officeHours,
        rules: DEMO_SETTINGS.rules,
        facilities: DEMO_SETTINGS.facilities,
        schedules: DEMO_SETTINGS.schedules,
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'invitationCodes', 'KAA-CHIR-2026'), {
        code: 'KAA-CHIR-2026',
        residenceId: resId,
        residenceName: 'Chiromo Court Residence',
        maxUses: 50,
        usesCount: 0,
        active: true,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'rooms', 'chiromo_a101'), {
        residenceId: resId,
        roomNumber: 'A-101',
        block: 'Block A',
        floor: '1st Floor',
        roomType: 'Single Studio',
        capacity: 1,
        occupiedCount: 0,
        status: 'Available',
        monthlyRentKes: 18500,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'rooms', 'chiromo_b204'), {
        residenceId: resId,
        roomNumber: 'B-204',
        block: 'Block B',
        floor: '2nd Floor',
        roomType: 'Ensuite',
        capacity: 1,
        occupiedCount: 0,
        status: 'Available',
        monthlyRentKes: 21000,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'announcements', 'chiromo_welcome_notice'), {
        residenceId: resId,
        title: 'Welcome to KaaLink at Chiromo Court',
        body: 'Use FixIt for any room maintenance, check Services for Wi-Fi and parcel collection, and stay updated with official notices here.',
        category: 'General',
        pinned: true,
        authorUid: user.uid,
        authorName: sanitizeText(profile?.displayName || user.displayName || 'Residence Admin', 80),
        authorRole: 'residence_admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSelectedResidenceIdState(resId);
      await loadLiveData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'residences/chiromo_court_uon');
    }
  };

  const value: PortalDataContextValue = {
    mode,
    loading,
    error,
    activeResidence,
    residences,
    selectedResidenceId: targetResidenceId,
    setSelectedResidenceId: setSelectedResidenceIdState,
    rooms,
    memberships,
    announcements,
    maintenanceRequests,
    maintenanceUpdates,
    communityPosts,
    comments,
    communityAuthorRecords,
    myAnonymousTargetIds,
    communityModerationStates,
    myCommunityModerationState,
    reactions,
    deliveries,
    notifications,
    settings,
    staff,
    activeStaffRecord,
    inviteCodes,
    auditLogs,
    demoActor: DEMO_STUDENT,
    demoManager: DEMO_MANAGER,
    refreshData: loadLiveData,
    submitMaintenanceRequest,
    withdrawMaintenanceRequest,
    confirmMaintenanceResolved,
    createCommunityPost,
    editCommunityPost,
    addComment,
    editComment,
    deleteComment,
    toggleReaction,
    reportCommunityPost,
    reportComment,
    confirmDeliveryCollected,
    markNotificationRead,
    markAllNotificationsRead,
    reviewMembership,
    createAnnouncement,
    updateAnnouncement,
    toggleAnnouncementPin,
    deleteAnnouncement,
    updateMaintenanceTicket,
    logDelivery,
    markDeliveryCollectedByStaff,
    moderatePost,
    moderateComment,
    deleteCommunityPost,
    revealAnonymousAuthor,
    warnOrMuteResident,
    directPostToFixIt,
    addRoom,
    updateResidenceDetails,
    updateResidenceOperatingStatus,
    transferResidenceOwnership,
    createResidence,
    saveResidenceSettings,
    generateInviteCode,
    toggleInviteCodeActive,
    upsertStaffMember,
    toggleStaffStudentPreview,
    seedInitialResidence,
    activeResidenceRole,
    activeResidenceOperational,
  };

  return <PortalDataContext.Provider value={value}>{children}</PortalDataContext.Provider>;
};

export function usePortalData() {
  const ctx = useContext(PortalDataContext);
  if (!ctx) throw new Error('usePortalData must be used within PortalDataProvider');
  return ctx;
}
