// ═══════════════════════════════════════════
// الأنواع الأساسية
// ═══════════════════════════════════════════

export type UserRole = "agent" | "admin";
export type OnlineStatus = "online" | "offline";
export type CaseStatus = "active" | "matched" | "delivered" | "archived";
export type CaseType = "lost" | "found";
export type CasePriority = "normal" | "urgent";
export type Gender = "male" | "female";
export type HealthStatus = "good" | "injured" | "critical" | "unknown";

export type CaseCategory = "person" | "belonging";

export type BelongingType =
  | "mobile"
  | "bag"
  | "id_card"
  | "wallet"
  | "keys"
  | "glasses"
  | "watch"
  | "documents"
  | "clothes"
  | "other";

// ⚡ عنصر واحد من المفقودات
export interface BelongingItem {
  id: string;
  type: BelongingType;
  description: string;
}

// ═══════════════════════════════════════════
// الصلاحيات
// ═══════════════════════════════════════════

export interface Permissions {
  canReportLost: boolean;
  canReportFound: boolean;
  canSearch: boolean;
  canViewAllCases: boolean;
  canSendLocation: boolean;
  canDeliverCase: boolean;
  canEditCase: boolean;
  canDeleteCase: boolean;
}

export const DEFAULT_AGENT_PERMISSIONS: Permissions = {
  canReportLost: true,
  canReportFound: true,
  canSearch: true,
  canViewAllCases: true,
  canSendLocation: true,
  canDeliverCase: false,
  canEditCase: false,
  canDeleteCase: false,
};

// ═══════════════════════════════════════════
// المستخدم
// ═══════════════════════════════════════════

export interface AgentLocation {
  lat: number;
  lng: number;
  pillar?: number;
  note?: string;
  at: number;
}

export interface User {
  code: string;
  employeeId: string;
  name: string;
  phone: string;
  role: UserRole;
  status: OnlineStatus;
  lastSeenAt: number;
  lastLocation?: AgentLocation;
  currentSessionStart?: number;
  accumulatedSeconds: number;
  active: boolean;
  createdAt: number;
  permissions?: Permissions;
}

// ═══════════════════════════════════════════
// جلسة
// ═══════════════════════════════════════════

export interface Session {
  id: string;
  agentCode: string;
  agentName: string;
  employeeId?: string;
  loginAt: number;
  logoutAt?: number;
  durationSeconds?: number;
}

// ═══════════════════════════════════════════
// الحالة
// ═══════════════════════════════════════════

export interface CaseLocation {
  lat: number;
  lng: number;
  pillar: number;
}

export interface DeliveryInfo {
  receiverName: string;
  relation: string;
  receiverPhone: string;
  signatureDataUrl?: string;
  photoDataUrl?: string;
  deliveredBy: string;
  deliveredByName: string;
  deliveredByEmployeeId?: string;
  deliveredAt: number;
  notes?: string;
}

export interface Case {
  id: string;
  caseNumber: string;
  category: CaseCategory;
  type: CaseType;
  priority: CasePriority;

  // شخص
  fullName?: string;
  age?: number;
  gender?: Gender;
  province?: string;
  healthStatus?: HealthStatus;

  // مفقودات — صاحب الشيء
  ownerName?: string;
  ownerPhone?: string;

  // ⚡ قائمة الأشياء المفقودة (متعددة)
  belongings?: BelongingItem[];

  // للتوافق (قديم — يُستخدم لحساب الأبعاد)
  belongingType?: BelongingType;

  // مشترك
  description: string;
  currentPillar: string;
  occurredAt: number;
  photoDataUrl?: string;

  reportedBy: string;
  reportedByName: string;
  reportedByEmployeeId?: string;
  reportedAt: number;
  reportedLocation: CaseLocation;

  status: CaseStatus;
  matchedWith?: string;
  delivery?: DeliveryInfo;
  updatedAt: number;

  // ⚡ جديد: إخفاء إشارة الحالة من الخريطة فقط
  hiddenOnMap?: boolean;
}

// ═══════════════════════════════════════════
// سجل المواقع
// ═══════════════════════════════════════════

export interface LocationHistory {
  lat: number;
  lng: number;
  pillar?: number;
  note?: string;
  at: number;
}

// ═══════════════════════════════════════════
// الإعدادات
// ═══════════════════════════════════════════

export interface SystemSettings {
  lastResetAt?: number;
  lastResetBy?: string;
  caseCounter: number;
  employeeCounter: number;
  maintenanceMode: boolean;
  appVersion: string;
}

// ═══════════════════════════════════════════
// سجل التدقيق
// ═══════════════════════════════════════════

export type AuditAction =
  | "login"
  | "logout"
  | "create_case"
  | "update_case"
  | "delete_case"
  | "deliver_case"
  | "add_agent"
  | "delete_agent"
  | "reset_data"
  | "export_data"
  | "update_permissions";

export interface AuditLog {
  id: string;
  action: AuditAction;
  by: string;
  byName: string;
  at: number;
  target?: string;
  details?: Record<string, unknown>;
}// ═══════════════════════════════════════════
// 💬 أنواع الدردشة (Chat)
// ═══════════════════════════════════════════

export interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  senderRole: "agent" | "admin";
  receiverId: string; // "public" للدردشة العامة، أو "code" العنصر للدردشة الخاصة
  receiverName: string; // اسم المستلم
  createdAt: number;
  status: "sending" | "sent" | "failed";
}