export type SkillLevel = "Beginner" | "Intermediate" | "Advanced";
export type BookingStatus = "Booked" | "Completed" | "Cancelled";
export type LedgerEntryType = "booking" | "refund" | "earning";

export interface MemberSummary {
  id: string;
  name: string;
  tagline: string;
  avatarColor: string;
  startingCredits: number;
  balance: number;
  activeBookingsCount: number;
  completedTaughtCount: number;
}

export interface SlotInfo {
  id: string;
  offerId: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
  isPast: boolean;
}

export interface OfferWithSlots {
  id: string;
  mentorId: string;
  mentorName: string;
  mentorAvatarColor: string;
  title: string;
  description: string;
  category: string;
  level: SkillLevel;
  durationMinutes: 30 | 60;
  creditCost: number;
  averageRating: number | null;
  ratingCount: number;
  openSlotsCount: number;
  isFullyBooked: boolean;
  slots: SlotInfo[];
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  bookingId: string | null;
  entryType: LedgerEntryType;
  amount: number;
  description: string;
  skillTitle: string | null;
  createdAt: string;
}

export interface LearnerSession {
  id: string;
  offerId: string;
  slotId: string;
  skillTitle: string;
  category: string;
  level: SkillLevel;
  durationMinutes: 30 | 60;
  mentorId: string;
  mentorName: string;
  startTime: string;
  endTime: string;
  creditsPaid: number;
  status: BookingStatus;
  refundCredits: number | null;
  rating: number | null;
  ratedAt: string | null;
  bookedAt: string;
  cancelledAt: string | null;
  completedAt: string | null;
}

export interface MentorBooking {
  id: string;
  offerId: string;
  skillTitle: string;
  category: string;
  durationMinutes: 30 | 60;
  learnerId: string;
  learnerName: string;
  startTime: string;
  endTime: string;
  creditsPaid: number;
  status: BookingStatus;
  rating: number | null;
  bookedAt: string;
  completedAt: string | null;
  canComplete: boolean;
}

export interface LeaderboardEntry {
  mentorId: string;
  mentorName: string;
  avatarColor: string;
  completedSessions: number;
  averageRating: number | null;
  totalCreditsEarned: number;
}

export interface AppStatePayload {
  serverNow: string;
  activeMember: MemberSummary;
  members: MemberSummary[];
  offers: OfferWithSlots[];
  categories: string[];
  ledger: LedgerEntry[];
  mySessions: LearnerSession[];
  mentorBookings: MentorBooking[];
  recommendedOfferIds: string[];
  leaderboard: LeaderboardEntry[];
}
