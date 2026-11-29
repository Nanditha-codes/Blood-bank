export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export type UserRole = 'donor' | 'bank_admin' | 'super_admin';

export interface UserSession {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  bankId: number | null;
  phone: string | null;
  phoneVerified: boolean;
}

export interface DonorProfile {
  id: number;
  userId: number;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  phone: string;
  age: number;
  weight: number;
  lastDonationDate: string | null;
  available: boolean;
  consentGiven: boolean;
  leaderboardOptIn: boolean;
  donationsCount: number;
  verified: boolean;
  eligible: boolean;
  daysUntilEligible: number;
  nextEligibleDate: string | null;
  createdAt: string;
}

export interface DonationRecord {
  id: number;
  donorId: number;
  bankId: number | null;
  bankName: string;
  bloodGroup: BloodGroup;
  units: number;
  donatedAt: string;
  certificateCode: string;
}

export interface StockBatch {
  id: number;
  bankId: number;
  bloodGroup: BloodGroup;
  units: number;
  collectionDate: string;
  expiryDate: string;
  isExpiringSoon?: boolean;
  isExpired?: boolean;
}

export interface BloodBank {
  id: number;
  name: string;
  city: string;
  address: string;
  phone: string;
  hours: string;
  lat: number;
  lng: number;
  verified: boolean;
  status: 'pending' | 'approved' | 'rejected';
  imageUrl: string;
  stockByGroup: Record<BloodGroup, number>;
  expiringSoonCount: number;
  lowStockGroups: BloodGroup[];
  batches?: StockBatch[];
  distanceKm?: number;
}

export interface RequestResponder {
  id: number;
  donorId: number;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  phone?: string;
  message: string;
  createdAt: string;
}

export interface BloodRequest {
  id: number;
  requesterId: number;
  patientName: string;
  bloodGroup: BloodGroup;
  units: number;
  hospital: string;
  city: string;
  urgency: 'normal' | 'urgent' | 'emergency';
  contactPhone: string;
  verifiedHospital: boolean;
  status: 'open' | 'fulfilled';
  responseCount: number;
  responders?: RequestResponder[];
  hasResponded?: boolean;
  createdAt: string;
}

export interface TransferRecord {
  id: number;
  fromBankId: number;
  fromBankName: string;
  toBankId: number;
  toBankName: string;
  bloodGroup: BloodGroup;
  units: number;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentRecord {
  id: number;
  donorId: number;
  donorName: string;
  donorBloodGroup: BloodGroup;
  donorPhone: string;
  bankId: number;
  bankName: string;
  appointmentDate: string;
  slot: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  notes: string;
  createdAt: string;
}

export interface CampEvent {
  id: number;
  title: string;
  organizer: string;
  city: string;
  venue: string;
  eventDate: string;
  timeRange: string;
  description: string;
  imageUrl: string;
  rsvpCount: number;
}

export interface AppNotification {
  id: number;
  userId: number;
  type: string;
  title: string;
  body: string;
  linkPage: string;
  read: boolean;
  createdAt: string;
}

export interface ReportItem {
  id: number;
  requestId: number;
  patientName: string;
  hospital: string;
  reporterName: string;
  reason: string;
  status: 'pending' | 'reviewed' | 'dismissed';
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actorId: number | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface PublicStats {
  totalDonations: number;
  requestsFulfilled: number;
  activeBanks: number;
  totalUnitsAvailable: number;
  stockByGroup: { group: BloodGroup; units: number }[];
  monthlyDonations: { month: string; donations: number; fulfilled: number }[];
}

export interface AnnouncementConfig {
  enabled: boolean;
  text: string;
}
