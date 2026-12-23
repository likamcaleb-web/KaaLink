export type ThemePreference = 'light' | 'dark' | 'system';

export type AccountStatus = 'active' | 'suspended' | 'deleted';

export type AccountType = 'student' | 'residence_applicant' | 'staff' | 'platform_admin';

export type OperatingStatus =
  | 'active'
  | 'temporarily_inactive'
  | 'pending_reactivation'
  | 'permanently_closed';

export type MembershipStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'suspended';

export type StaffRole = 'caretaker' | 'residence_admin' | 'residence_owner';

export type EffectivePortalRole =
  | 'platform_admin'
  | 'residence_owner'
  | 'residence_admin'
  | 'caretaker'
  | 'student'
  | 'guest';

export type VerificationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'info_requested';

export type PropertyType =
  | 'Student Hostel'
  | 'Purpose-Built Student Housing'
  | 'Shared Apartment Block'
  | 'University-Affiliated Hall'
  | 'Private Studio Residence';

export type MaintenanceStatus = 'Submitted' | 'Under Review' | 'In Progress' | 'Resolved' | 'Withdrawn';

export type MaintenanceCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Wi-Fi & Network'
  | 'Furniture & Locks'
  | 'Cleaning'
  | 'Other';

export type MaintenancePriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type AnnouncementCategory = 'General' | 'Utilities' | 'Security' | 'Events' | 'Urgent';

export type CommunityCategory = 'Discussion' | 'Study Group' | 'Marketplace' | 'Lost & Found' | 'Question';

export type CommunityAuthorType = 'student' | 'anonymous' | 'management' | 'deleted';

export type DeliveryStatus = 'Awaiting Collection' | 'Collected';

export interface UserProfile {
  uid: string;
  displayName: string;
  course?: string;
  yearOfStudy?: string;
  activeResidenceId?: string;
  activeResidenceName?: string;
  activeRoomNumber?: string;
  membershipStatus: MembershipStatus;
  accountStatus?: AccountStatus;
  accountType?: AccountType;
  deletedAt?: string;
  themePreference: ThemePreference;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  phone?: string;
  universityId?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notifyAnnouncements: boolean;
  notifyMaintenance: boolean;
  notifyDeliveries: boolean;
  notifyCommunity: boolean;
  pushEnabled: boolean;
  fcmToken?: string;
  updatedAt: string;
}

export interface PlatformAdminRecord {
  uid: string;
  email: string;
  displayName?: string;
  active?: boolean;
  assignedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Residence {
  id: string;
  name: string;
  area: string;
  city: string;
  address: string;
  description?: string;
  propertyType?: PropertyType | string;
  contactPhone?: string;
  contactEmail?: string;
  ownerName?: string;
  buildingCount?: number;
  buildings?: string[];
  totalRooms: number;
  occupiedRooms: number;
  totalBedCapacity?: number;
  facilities?: string[];
  active: boolean;
  verificationStatus?: VerificationStatus;
  operatingStatus?: OperatingStatus;
  inactivityReason?: string;
  inactiveSince?: string;
  reminder30SentAt?: string;
  reminder90SentAt?: string;
  reminder150SentAt?: string;
  closureEligibleAt?: string;
  finalNoticeSentAt?: string;
  closureGraceDeadline?: string;
  closedAt?: string;
  closedBy?: string;
  closureReason?: string;
  retentionHoldUntil?: string;
  pendingReactivationRequestedAt?: string;
  reactivationNotes?: string;
  ownershipTransferredAt?: string;
  suspensionReason?: string;
  ownerUid: string;
  registrationId?: string;
  approvedBy?: string;
  approvedAt?: string;
  suspendedBy?: string;
  suspendedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationHistoryEntry {
  action: string;
  actorUid: string;
  actorName: string;
  statusTo: VerificationStatus;
  note?: string;
  createdAt: string;
}

export interface ResidenceRegistrationRecord {
  id: string;
  applicantUid: string;
  applicantEmail: string;
  ownerName: string;
  ownerPhone: string;
  ownerRoleTitle: string;
  residenceName: string;
  propertyType: PropertyType | string;
  area: string;
  city: string;
  address: string;
  locationNotes?: string;
  contactPhone: string;
  contactEmail: string;
  buildingCount: number;
  buildings: string[];
  approximateRooms: number;
  totalBedCapacity: number;
  facilities: string[];
  description: string;
  supportingInfo: string;
  supportingDocUrls?: string[];
  status: VerificationStatus;
  reviewerUid?: string;
  reviewerName?: string;
  reviewedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  reviewNotes?: string;
  approvedResidenceId?: string;
  history: VerificationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface RoomRecord {
  id: string;
  residenceId: string;
  roomNumber: string;
  block?: string;
  floor?: string;
  roomType: 'Single Studio' | 'Shared Twin' | 'Ensuite' | 'Bedsitter';
  capacity: number;
  occupiedCount: number;
  status: 'Available' | 'Occupied' | 'Maintenance';
  monthlyRentKes?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipHistoryEntry {
  status: MembershipStatus;
  actorUid: string;
  actorName: string;
  roomNumber?: string;
  note?: string;
  createdAt: string;
}

export interface MembershipRecord {
  id: string;
  uid: string;
  residenceId: string;
  residenceName?: string;
  studentName: string;
  studentUniversity?: string;
  roomId?: string;
  roomNumber?: string;
  inviteCode?: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  note?: string;
  reviewedBy?: string;
  history?: MembershipHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface InvitationCodeRecord {
  code: string;
  residenceId: string;
  residenceName: string;
  maxUses: number;
  usesCount: number;
  active: boolean;
  expiresAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffMemberRecord {
  id: string;
  uid: string;
  residenceId: string;
  displayName: string;
  staffEmail?: string;
  role: StaffRole;
  active: boolean;
  canPreviewStudent?: boolean;
  assignedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementRecord {
  id: string;
  residenceId: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  authorRole: 'caretaker' | 'residence_admin' | 'residence_owner' | 'platform_admin';
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceRequestRecord {
  id: string;
  residenceId: string;
  uid: string;
  studentName: string;
  roomNumber: string;
  category: MaintenanceCategory;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  photoUrls?: string[];
  assignedStaffUid?: string;
  assignedStaffName?: string;
  publicResponse?: string;
  studentConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceUpdateRecord {
  id: string;
  requestId: string;
  requestOwnerUid?: string;
  residenceId: string;
  authorUid: string;
  authorName: string;
  authorRole: 'student' | 'caretaker' | 'residence_admin' | 'residence_owner' | 'platform_admin';
  message: string;
  statusTo?: MaintenanceStatus;
  isInternal: boolean;
  createdAt: string;
}

export interface CommunityPostRecord {
  id: string;
  residenceId: string;
  authorUid: string;
  authorName: string;
  authorRoom?: string;
  isAnonymous?: boolean;
  authorType?: CommunityAuthorType;
  title: string;
  body: string;
  category: CommunityCategory;
  pinned: boolean;
  reportedCount: number;
  hiddenByMod: boolean;
  directedToFixIt?: boolean;
  fixItTicketId?: string;
  fixItNote?: string;
  commentsCount: number;
  reactionsCount: number;
  editedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommentRecord {
  id: string;
  postId: string;
  residenceId: string;
  parentCommentId?: string;
  authorUid: string;
  authorName: string;
  authorRole: 'student' | 'caretaker' | 'residence_admin' | 'residence_owner' | 'platform_admin';
  isAnonymous?: boolean;
  authorType?: CommunityAuthorType;
  reportedCount?: number;
  hiddenByMod?: boolean;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityAuthorRecord {
  id: string;
  targetType: 'post' | 'comment';
  targetId: string;
  residenceId: string;
  authorUid: string;
  authorName: string;
  authorRoom?: string;
  createdAt: string;
}

export interface CommunityModerationStateRecord {
  id: string;
  residenceId: string;
  uid: string;
  displayName?: string;
  warningCount: number;
  lastWarningNote?: string;
  restrictedUntil?: string;
  isMutedPermanently?: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface AccountDeletionRequestRecord {
  id: string;
  uid: string;
  userRoleAtDeletion: string;
  status: 'completed' | 'blocked_sole_owner';
  blockingResidenceIds?: string[];
  anonymisedItemsCount?: number;
  createdAt: string;
}

export interface InactivityMilestoneResult {
  isInactive: boolean;
  inactiveDays: number;
  dueReminder: 30 | 90 | 150 | 'final' | null;
  eligibleForClosureReview: boolean;
  eligibleForFinalClosure: boolean;
  closureEligibleAtIso?: string;
  defaultGraceDeadlineIso?: string;
}

export interface ReactionRecord {
  id: string;
  postId: string;
  residenceId: string;
  uid: string;
  type: 'like' | 'helpful' | 'celebrate';
  createdAt: string;
}

export interface DeliveryRecord {
  id: string;
  residenceId: string;
  residentUid: string;
  residentName: string;
  roomNumber: string;
  courier: string;
  trackingRef?: string;
  description: string;
  status: DeliveryStatus;
  loggedByUid: string;
  loggedByName: string;
  collectedConfirmedByResident: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  uid: string;
  residenceId?: string;
  type: 'announcement' | 'maintenance' | 'delivery' | 'membership' | 'community' | 'platform';
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ResidenceSettingsRecord {
  residenceId: string;
  wifiSsid: string;
  wifiPasswordHint?: string;
  wifiScheduleNote?: string;
  caretakerName: string;
  caretakerPhone: string;
  securityPhone: string;
  officeHours: string;
  rules?: string[];
  facilities?: string[];
  schedules?: string[];
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  residenceId: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  createdAt: string;
}
