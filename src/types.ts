export type UserRole = 'diretora' | 'professor';

export type ConceptRating = 'ruim' | 'regular' | 'bom' | 'otimo';

export type ReportStatus = 'pendente' | 'rascunho' | 'enviado' | 'visto';

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  subject?: string;
  subjects?: string[];
  classes?: string[];
}

export interface SchoolClass {
  id: string;
  name: string;
  grade: string;
  shift: string;
  year: number;
  room?: string;
}

export interface Student {
  id: string;
  name: string;
  rollNumber: string;
  classGroup: string;
  status: string;
  notes: string;
}

export interface QuestionSection {
  id: string;
  title: string;
  order: number;
}

export interface Question {
  id: string;
  sectionId: string;
  prompt: string;
  placeholder: string;
  required: boolean;
  order: number;
}

export interface SignatureRecord {
  signed: boolean;
  signedBy?: string;
  signedAt?: string;
}

export interface StudentRatingEntry {
  rating: ConceptRating;
  notes: string;
  studentName?: string;
  rollNumber?: string;
}

export interface PreCouncilReport {
  id: string;
  schoolName: string;
  schoolSubtitle: string;
  title: string;
  teacherId: string;
  teacherName: string;
  component: string;
  classGroup: string;
  date: string;
  trimester: string;
  answers: Record<string, string>;
  dimensionRatings: Record<string, ConceptRating>;
  studentRatings: Record<string, StudentRatingEntry>;
  status: ReportStatus;
  pedagogaSignature: SignatureRecord;
  diretoraSignature: SignatureRecord;
  createdAt?: string;
  updatedAt?: string;
}

export interface EvaluationDimension {
  id: string;
  name: string;
  description: string;
}

export interface ParsedTeacherImport {
  name: string;
  password: string;
  subjects: string[];
  classes: string[];
}

export interface DirectorNotice {
  id: string;
  title?: string;
  message: string;
  authorName: string;
  createdAt: string;
  updatedAt?: string;
  pinned?: boolean;
  important?: boolean;
  targetClasses?: string[];
}

export interface TeacherVisualReminder {
  id: string;
  teacherId: string;
  teacherName: string;
  eventLabel: string;
  classGroup?: string;
  components?: string[];
  urgentModal?: boolean;
  reminderKind?: 'pending' | 'in_person_meeting';
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
  message: string;
  pendingCount: number;
  notStartedCount: number;
  draftCount: number;
  sentBy: string;
  sentAt: string;
  acknowledgedAt?: string;
}

export type ReminderRecurrence = 'daily' | 'weekly';

export interface ReminderSchedule {
  id: string;
  eventLabel: string;
  recurrence: ReminderRecurrence;
  dayOfWeek?: number;
  timeOfDay: string;
  message: string;
  urgentModal: boolean;
  enablePush: boolean;
  active: boolean;
  createdBy: string;
  createdAt: string;
  lastRunAt?: string;
  lastRunKey?: string;
  lastRecipientCount?: number;
  totalDispatches: number;
}

export interface InPersonMeetingSchedule {
  id: string;
  classGroup: string;
  eventLabel: string;
  meetingDate: string;
  meetingTime: string;
  location: string;
  notes?: string;
  recipientTeacherIds: string[];
  recipientTeacherNames: string[];
  urgentModal: boolean;
  enablePush: boolean;
  createdBy: string;
  createdAt: string;
  lastDispatchedAt?: string;
}

export type EventDeadlineMap = Record<string, string>;

export type DirectorTabId =
  | 'overview'
  | 'questions'
  | 'release'
  | 'teachers'
  | 'subjects'
  | 'classes'
  | 'students'
  | 'charts'
  | 'notices';
