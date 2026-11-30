import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Copy,
  FileDown,
  FileSpreadsheet,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Sparkles,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectorNotice,
  DirectorTabId,
  EventDeadlineMap,
  InPersonMeetingSchedule,
  ParsedTeacherImport,
  PreCouncilReport,
  Question,
  QuestionSection,
  ReminderSchedule,
  SchoolClass,
  Student,
  TeacherVisualReminder,
  User,
} from './types';
import {
  CURRENT_YEAR,
  DIRECTOR_NOTICES_STORAGE_KEY,
  EVENT_DEADLINES_STORAGE_KEY,
  MEETING_SCHEDULES_STORAGE_KEY,
  NOTICE_READS_STORAGE_KEY,
  REMINDER_SCHEDULES_STORAGE_KEY,
  TEACHER_REMINDERS_STORAGE_KEY,
  SCHOOL_NAME,
  SCHOOL_SHORT_NAME,
  SEED_CLASSES,
  SEED_NOTICES,
  SEED_QUESTIONS,
  SEED_SECTIONS,
  SEED_STUDENTS,
  SEED_SUBJECTS,
  SEED_USERS,
  extractTeacherClasses,
  extractTeacherSubjects,
  normalizeEventLabel,
  sameClassGroup,
  sameText,
} from './data/constants';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { ChristmasAtmosphere } from './components/ChristmasAtmosphere';
import { CUSTOM_LOGO_STORAGE_KEY, SchoolCrest } from './components/SchoolCrest';
import { LoginScreen } from './components/LoginScreen';
import { QuestionManagement } from './components/QuestionManagement';
import { ReleaseReportManagement } from './components/ReleaseReportManagement';
import { SchoolEntitiesManager } from './components/SchoolEntitiesManager';
import { ClassChartsDashboard } from './components/ClassChartsDashboard';
import { ReportForm } from './components/ReportForm';
import { ReportViewModal } from './components/ReportViewModal';
import { TeacherAccountSettings } from './components/TeacherAccountSettings';
import { DirectorNoticesManager } from './components/DirectorNoticesManager';
import { TeacherNoticesCard } from './components/TeacherNoticesCard';
import { TeacherNoticePopupModal } from './components/TeacherNoticePopupModal';
import {
  ReportCardDeadlineLine,
  TeacherDeadlineCountdown,
} from './components/TeacherDeadlineCountdown';
import { DirectorSubmissionSummary } from './components/DirectorSubmissionSummary';
import { type SendVisualReminderPayload } from './components/PendingTeachersReminderCard';
import {
  type CreateInPersonMeetingPayload,
  type CreateReminderSchedulePayload,
} from './components/ReminderSchedulerCard';
import { TeacherVisualReminderBanner } from './components/TeacherVisualReminderBanner';
import { TeacherUrgentAlertModal } from './components/TeacherUrgentAlertModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { downloadReportPdf } from './lib/exportReportPdf';
import { sendBrowserNotification } from './lib/browserNotifications';
import {
  formatMeetingDatePtBr,
  getLocalDateKey,
  isScheduleDueNow,
} from './lib/reminderScheduler';

const DIRECTOR_NAV: Array<{
  id: DirectorTabId;
  label: string;
  shortLabel: string;
  icon: typeof ClipboardList;
}> = [
  { id: 'overview', label: '00. Painel Inicial', shortLabel: 'Painel Inicial', icon: LayoutDashboard },
  { id: 'questions', label: '01. Perguntas do Conselho', shortLabel: 'Perguntas', icon: ClipboardList },
  { id: 'release', label: '02. Eventos e Fichas', shortLabel: 'Eventos & Fichas', icon: CalendarClock },
  { id: 'teachers', label: '03. Professores', shortLabel: 'Professores', icon: Users },
  { id: 'subjects', label: '04. Matérias', shortLabel: 'Matérias', icon: BookOpen },
  { id: 'classes', label: '05. Turmas', shortLabel: 'Turmas', icon: GraduationCap },
  { id: 'students', label: '06. Alunos (Excel)', shortLabel: 'Alunos', icon: FileSpreadsheet },
  { id: 'charts', label: '07. Gráfico por Turma', shortLabel: 'Gráficos', icon: BarChart3 },
  { id: 'notices', label: '08. Avisos da Direção', shortLabel: 'Avisos', icon: Megaphone },
];

const TEACHER_STATUS_LABELS: Record<PreCouncilReport['status'], { text: string; tone: string }> = {
  pendente: { text: 'Pendente de preenchimento', tone: 'text-amber-700' },
  rascunho: { text: 'Rascunho salvo', tone: 'text-blue-700' },
  enviado: { text: 'Enviado à Direção', tone: 'text-emerald-700' },
  visto: { text: 'Homologado pela Direção', tone: 'text-slate-900 font-semibold' },
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<DirectorTabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [christmasMode, setChristmasMode] = useState(true);
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CUSTOM_LOGO_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [users, setUsers] = useState<User[]>(SEED_USERS);
  const [classes, setClasses] = useState<SchoolClass[]>(SEED_CLASSES);
  const [students, setStudents] = useState<Student[]>(SEED_STUDENTS);
  const [subjects, setSubjects] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('pre_conselho_subjects');
      const parsed = saved ? JSON.parse(saved) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_SUBJECTS;
    } catch {
      return SEED_SUBJECTS;
    }
  });
  const [sections, setSections] = useState<QuestionSection[]>(SEED_SECTIONS);
  const [questions, setQuestions] = useState<Question[]>(SEED_QUESTIONS);
  const [reports, setReports] = useState<PreCouncilReport[]>([]);
  const [notices, setNotices] = useState<DirectorNotice[]>(() => {
    try {
      const saved = localStorage.getItem(DIRECTOR_NOTICES_STORAGE_KEY);
      if (saved === null) {
        try {
          localStorage.setItem(DIRECTOR_NOTICES_STORAGE_KEY, JSON.stringify(SEED_NOTICES));
        } catch {
          // Ignore storage quota issues
        }
        return SEED_NOTICES;
      }
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : SEED_NOTICES;
    } catch {
      return SEED_NOTICES;
    }
  });
  const [noticeReadsByTeacher, setNoticeReadsByTeacher] = useState<
    Record<string, Record<string, string>>
  >(() => {
    try {
      const saved = localStorage.getItem(NOTICE_READS_STORAGE_KEY);
      if (!saved) return {};
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  // In-memory session-only dismissals for priority notices (important or pinned).
  // Resets on every page reload and login/logout so priority pop-ups keep alerting
  // the teacher until the Director removes priority.
  const [sessionDismissedPriorityNotices, setSessionDismissedPriorityNotices] = useState<
    Record<string, string>
  >({});
  const [eventDeadlines, setEventDeadlines] = useState<EventDeadlineMap>(() => {
    try {
      const saved = localStorage.getItem(EVENT_DEADLINES_STORAGE_KEY);
      if (!saved) return {};
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [teacherReminders, setTeacherReminders] = useState<TeacherVisualReminder[]>(() => {
    try {
      const saved = localStorage.getItem(TEACHER_REMINDERS_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [reminderSchedules, setReminderSchedules] = useState<ReminderSchedule[]>(() => {
    try {
      const saved = localStorage.getItem(REMINDER_SCHEDULES_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [meetingSchedules, setMeetingSchedules] = useState<InPersonMeetingSchedule[]>(() => {
    try {
      const saved = localStorage.getItem(MEETING_SCHEDULES_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [editingReport, setEditingReport] = useState<PreCouncilReport | null>(null);
  const [viewingReport, setViewingReport] = useState<PreCouncilReport | null>(null);
  const [teacherEventFilter, setTeacherEventFilter] = useState('all');
  const pushedAlertIdsRef = useRef<Set<string>>(new Set());

  const persistNoticesLocal = (nextNotices: DirectorNotice[]) => {
    try {
      localStorage.setItem(DIRECTOR_NOTICES_STORAGE_KEY, JSON.stringify(nextNotices));
    } catch {
      // Ignore storage quota issues while keeping in-memory state active
    }
  };

  const persistNoticeReadsLocal = (nextReads: Record<string, Record<string, string>>) => {
    try {
      localStorage.setItem(NOTICE_READS_STORAGE_KEY, JSON.stringify(nextReads));
    } catch {
      // Ignore storage quota issues
    }
  };

  const persistEventDeadlinesLocal = (nextDeadlines: EventDeadlineMap) => {
    try {
      localStorage.setItem(EVENT_DEADLINES_STORAGE_KEY, JSON.stringify(nextDeadlines));
    } catch {
      // Ignore storage quota issues
    }
  };

  const persistTeacherRemindersLocal = (nextReminders: TeacherVisualReminder[]) => {
    try {
      localStorage.setItem(TEACHER_REMINDERS_STORAGE_KEY, JSON.stringify(nextReminders));
    } catch {
      // Ignore storage quota issues
    }
  };

  const persistReminderSchedulesLocal = (nextSchedules: ReminderSchedule[]) => {
    try {
      localStorage.setItem(REMINDER_SCHEDULES_STORAGE_KEY, JSON.stringify(nextSchedules));
    } catch {
      // Ignore storage quota issues
    }
  };

  const persistMeetingSchedulesLocal = (nextMeetings: InPersonMeetingSchedule[]) => {
    try {
      localStorage.setItem(MEETING_SCHEDULES_STORAGE_KEY, JSON.stringify(nextMeetings));
    } catch {
      // Ignore storage quota issues
    }
  };

  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === DIRECTOR_NOTICES_STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : [];
          if (Array.isArray(parsed)) {
            setNotices(parsed);
          }
        } catch {
          // Ignore malformed storage updates
        }
      } else if (e.key === NOTICE_READS_STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : {};
          if (parsed && typeof parsed === 'object') {
            setNoticeReadsByTeacher(parsed);
          }
        } catch {
          // Ignore malformed storage updates
        }
      } else if (e.key === EVENT_DEADLINES_STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : {};
          if (parsed && typeof parsed === 'object') {
            setEventDeadlines(parsed);
          }
        } catch {
          // Ignore malformed storage updates
        }
      } else if (e.key === TEACHER_REMINDERS_STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : [];
          if (Array.isArray(parsed)) {
            setTeacherReminders(parsed);
          }
        } catch {
          // Ignore malformed storage updates
        }
      } else if (e.key === REMINDER_SCHEDULES_STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : [];
          if (Array.isArray(parsed)) {
            setReminderSchedules(parsed);
          }
        } catch {
          // Ignore malformed storage updates
        }
      } else if (e.key === MEETING_SCHEDULES_STORAGE_KEY) {
        try {
          const parsed = e.newValue ? JSON.parse(e.newValue) : [];
          if (Array.isArray(parsed)) {
            setMeetingSchedules(parsed);
          }
        } catch {
          // Ignore malformed storage updates
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  useEffect(() => {
    if (!customLogoUrl) return;
    const iconLinks = document.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
    );
    iconLinks.forEach((link) => {
      link.href = customLogoUrl;
      if (link.rel !== 'apple-touch-icon') {
        link.type = customLogoUrl.startsWith('data:image/png')
          ? 'image/png'
          : customLogoUrl.startsWith('data:image/webp')
          ? 'image/webp'
          : customLogoUrl.startsWith('data:image/svg')
          ? 'image/svg+xml'
          : 'image/jpeg';
      }
    });
  }, [customLogoUrl]);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'professor') return;
    const pendingUrgent = teacherReminders.filter(
      (r) => r.teacherId === currentUser.id && r.urgentModal && !r.acknowledgedAt
    );
    pendingUrgent.forEach((alert) => {
      if (pushedAlertIdsRef.current.has(alert.id)) return;
      pushedAlertIdsRef.current.add(alert.id);
      const isMeeting = alert.reminderKind === 'in_person_meeting';
      void sendBrowserNotification({
        title: isMeeting
          ? `Reunião Presencial — ${alert.classGroup || 'Conselho de Classe'}`
          : alert.classGroup
          ? `Aviso Imediato — ${alert.classGroup}`
          : 'Aviso Imediato da Direção',
        body: isMeeting
          ? `${formatMeetingDatePtBr(alert.meetingDate)} às ${alert.meetingTime || ''} · Local: ${
              alert.meetingLocation || ''
            }. ${alert.message}`
          : alert.message,
        tag: alert.id,
      });
    });
  }, [currentUser, teacherReminders]);

  const handleUploadCustomLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (dataUrl) {
        setCustomLogoUrl(dataUrl);
        try {
          localStorage.setItem(CUSTOM_LOGO_STORAGE_KEY, dataUrl);
        } catch {
          // Ignore storage quota issues while keeping in-memory logo active
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const reportDbError = (error: { message?: string } | null, actionLabel: string) => {
    if (!error) return;
    console.error(`Erro Supabase (${actionLabel}):`, error);
    setDbError(`Erro ao sincronizar (${actionLabel}): ${error.message || 'falha de conexão'}`);
    setTimeout(() => setDbError(null), 6000);
  };

  useEffect(() => {
    async function loadData() {
      if (!supabase) {
        setLoading(false);
        return;
      }
      try {
        const [uRes, subjRes, cRes, sRes, secRes, qRes, rRes, nRes, dRes] = await Promise.all([
          supabase.from('users').select('*'),
          supabase.from('school_subjects').select('*').order('name'),
          supabase.from('school_classes').select('*'),
          supabase.from('students').select('*'),
          supabase.from('question_sections').select('*').order('order'),
          supabase.from('questions').select('*').order('order'),
          supabase.from('pre_council_reports').select('*').order('created_at', { ascending: false }),
          supabase.from('director_notices').select('*').order('created_at', { ascending: false }),
          supabase.from('event_deadlines').select('*'),
        ]);

        if (uRes.error) {
          console.error('Erro Supabase ao carregar usuários:', uRes.error);
          setDbError(
            `Não foi possível carregar os usuários do Supabase: ${uRes.error.message || 'falha de autenticação/conexão'}`
          );
        } else if (uRes.data?.length) {
          const normalizedUsers: User[] = uRes.data.map((u) => {
            const parsedSubjs = extractTeacherSubjects(u, []);
            const parsedClasses = extractTeacherClasses(u);
            const cleanName = String(u.name || u.username || 'Usuário');
            return {
              id: String(u.id),
              name: cleanName,
              username: String(u.username || cleanName),
              email: String(u.email || ''),
              password: String(u.password ?? ''),
              role: u.role === 'diretora' ? 'diretora' : 'professor',
              subjects: parsedSubjs,
              subject: parsedSubjs.join(', ') || String(u.subject || ''),
              classes: parsedClasses,
            };
          });
          setUsers(normalizedUsers);
          setDbError(null);
        }
        if (subjRes.data?.length) {
          const loadedSubjs = subjRes.data
            .map((s) => String(s.name || '').trim())
            .filter(Boolean);
          if (loadedSubjs.length > 0) {
            setSubjects(loadedSubjs);
            try {
              localStorage.setItem('pre_conselho_subjects', JSON.stringify(loadedSubjs));
            } catch {
              // Ignore localStorage failures
            }
          }
        }
        if (cRes.data?.length) {
          setClasses(
            cRes.data.map((c) => ({
              id: String(c.id),
              name: String(c.name || '').trim(),
              grade: String(c.grade || c.name || '').trim(),
              shift: String(c.shift || 'Matutino'),
              year: Number(c.year) || CURRENT_YEAR,
              room: String(c.room || ''),
            }))
          );
        }
        if (sRes.data) {
          setStudents(
            sRes.data.map((r) => ({
              id: String(r.id),
              name: String(r.name || ''),
              rollNumber: String(r.roll_number || ''),
              classGroup: String(r.class_group || '').trim(),
              status: String(r.status || 'ativo'),
              notes: String(r.notes || ''),
            }))
          );
        }
        if (secRes.data?.length) {
          setSections(
            secRes.data.map((sec, idx) => ({
              id: String(sec.id),
              title: String(sec.title || ''),
              order: Number(sec.order) || idx + 1,
            }))
          );
        }
        if (qRes.data?.length) {
          setQuestions(
            qRes.data.map((r, idx) => ({
              id: String(r.id),
              sectionId: String(r.section_id || ''),
              prompt: String(r.prompt || ''),
              placeholder: String(r.placeholder || ''),
              required: Boolean(r.required),
              order: Number(r.order) || idx + 1,
            }))
          );
        }
        if (rRes.data) {
          setReports(
            rRes.data.map((r) => ({
              id: String(r.id),
              schoolName: String(r.school_name || SCHOOL_NAME),
              schoolSubtitle: String(r.school_subtitle || ''),
              title: String(r.title || ''),
              teacherId: String(r.teacher_id || ''),
              teacherName: String(r.teacher_name || ''),
              component: String(r.component || ''),
              classGroup: String(r.class_group || '').trim(),
              date: String(r.date || ''),
              trimester: normalizeEventLabel(r.trimester),
              answers: r.answers && typeof r.answers === 'object' ? r.answers : {},
              dimensionRatings:
                r.dimension_ratings && typeof r.dimension_ratings === 'object'
                  ? r.dimension_ratings
                  : {},
              studentRatings:
                r.student_ratings && typeof r.student_ratings === 'object'
                  ? r.student_ratings
                  : {},
              status: r.status || 'pendente',
              pedagogaSignature: r.pedagoga_signature || { signed: false },
              diretoraSignature: r.diretora_signature || { signed: false },
            }))
          );
        }
        if (!nRes.error && Array.isArray(nRes.data)) {
          let cachedNoticesById: Record<string, DirectorNotice> = {};
          try {
            const savedRaw = localStorage.getItem(DIRECTOR_NOTICES_STORAGE_KEY);
            const savedList = savedRaw ? JSON.parse(savedRaw) : [];
            if (Array.isArray(savedList)) {
              savedList.forEach((item: DirectorNotice) => {
                if (item && item.id) cachedNoticesById[item.id] = item;
              });
            }
          } catch {
            cachedNoticesById = {};
          }

          const resolveCreatedAt = (id: string, rawCreatedAt: unknown): string => {
            const dbVal = typeof rawCreatedAt === 'string' ? rawCreatedAt.trim() : '';
            if (dbVal) return dbVal;
            const cachedVal = cachedNoticesById[id]?.createdAt;
            if (cachedVal) return cachedVal;
            const idTimestampMatch = /^notice-(\d{13})$/.exec(id);
            if (idTimestampMatch) {
              const ms = Number(idTimestampMatch[1]);
              if (Number.isFinite(ms)) return new Date(ms).toISOString();
            }
            return '';
          };

          const loadedNotices: DirectorNotice[] = nRes.data.map((n) => {
            const noticeId = String(n.id);
            const rawTargets = Array.isArray(n.target_classes)
              ? n.target_classes.map((c: unknown) => String(c || '').trim()).filter(Boolean)
              : cachedNoticesById[noticeId]?.targetClasses;
            return {
              id: noticeId,
              title: String(n.title || ''),
              message: String(n.message || ''),
              authorName: String(n.author_name || 'Direção Escolar'),
              createdAt: resolveCreatedAt(noticeId, n.created_at),
              updatedAt: n.updated_at ? String(n.updated_at) : undefined,
              pinned: Boolean(n.pinned),
              important: Boolean(n.important),
              targetClasses: rawTargets && rawTargets.length > 0 ? rawTargets : undefined,
            };
          });
          setNotices(loadedNotices);
          persistNoticesLocal(loadedNotices);
        }
        if (!dRes.error && Array.isArray(dRes.data)) {
          const loadedDeadlines: EventDeadlineMap = {};
          dRes.data.forEach((row) => {
            const label = normalizeEventLabel(row.event_label);
            const iso = String(row.deadline_at || '').trim();
            if (label && iso) {
              loadedDeadlines[label] = iso;
            }
          });
          setEventDeadlines(loadedDeadlines);
          persistEventDeadlinesLocal(loadedDeadlines);
        }
      } catch (err) {
        console.error('Erro ao carregar Supabase:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleSaveOwnAccount = async (updatedUser: User) => {
    if (supabase) {
      const { error } = await supabase
        .from('users')
        .update({
          name: updatedUser.name,
          username: updatedUser.username,
          password: updatedUser.password,
        })
        .eq('id', updatedUser.id);

      if (error) {
        reportDbError(error, 'atualizar seus dados de acesso');
        throw new Error(
          'Não foi possível salvar no banco de dados. Confira a conexão e tente novamente.'
        );
      }
    }

    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    setCurrentUser(updatedUser);
  };

  const handleAddSection = async (title: string) => {
    const newSec: QuestionSection = {
      id: `sec-${Date.now()}`,
      title,
      order: sections.length + 1,
    };
    setSections((prev) => [...prev, newSec]);
    if (supabase) {
      const { error } = await supabase.from('question_sections').insert(newSec);
      reportDbError(error, 'criar seção');
    }
  };

  const handleDeleteSection = async (secId: string) => {
    setSections((prev) => prev.filter((s) => s.id !== secId));
    setQuestions((prev) => prev.filter((q) => q.sectionId !== secId));
    if (supabase) {
      const { error } = await supabase.from('question_sections').delete().eq('id', secId);
      reportDbError(error, 'excluir seção');
    }
  };

  const handleAddQuestion = async (q: Question) => {
    setQuestions((prev) => [...prev, q]);
    if (supabase) {
      const { error } = await supabase.from('questions').insert({
        id: q.id,
        section_id: q.sectionId,
        prompt: q.prompt,
        placeholder: q.placeholder,
        required: q.required,
        order: q.order,
      });
      reportDbError(error, 'cadastrar pergunta');
    }
  };

  const handleUpdateQuestion = async (q: Question) => {
    setQuestions((prev) => prev.map((item) => (item.id === q.id ? q : item)));
    if (supabase) {
      const { error } = await supabase
        .from('questions')
        .update({
          section_id: q.sectionId,
          prompt: q.prompt,
          placeholder: q.placeholder,
          required: q.required,
        })
        .eq('id', q.id);
      reportDbError(error, 'atualizar pergunta');
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
    if (supabase) {
      const { error } = await supabase.from('questions').delete().eq('id', qId);
      reportDbError(error, 'excluir pergunta');
    }
  };

  const handleAddSubject = async (subjectName: string) => {
    const updated = [...subjects, subjectName].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    setSubjects(updated);
    localStorage.setItem('pre_conselho_subjects', JSON.stringify(updated));
    if (supabase) {
      const { error } = await supabase.from('school_subjects').insert({
        id: `subj-${Date.now()}`,
        name: subjectName,
      });
      reportDbError(error, 'cadastrar matéria');
    }
  };

  const handleDeleteSubject = async (subjectName: string) => {
    const updated = subjects.filter((s) => s !== subjectName);
    setSubjects(updated);
    localStorage.setItem('pre_conselho_subjects', JSON.stringify(updated));
    if (supabase) {
      const { error } = await supabase.from('school_subjects').delete().eq('name', subjectName);
      reportDbError(error, 'excluir matéria');
    }
  };

  const handleAddTeacher = async (t: User) => {
    setUsers((prev) => [...prev, t]);
    if (supabase) {
      const basePayload = {
        id: t.id,
        name: t.name,
        username: t.username,
        email: t.email,
        password: t.password,
        role: t.role,
        subject: t.subject,
        classes: t.classes,
      };
      let { error } = await supabase.from('users').insert({ ...basePayload, subjects: t.subjects });
      if (error && String(error.message || '').toLowerCase().includes('subjects')) {
        const retry = await supabase.from('users').insert(basePayload);
        error = retry.error;
      }
      reportDbError(error, 'cadastrar professor');
    }
  };

  const handleUpdateTeacher = async (updatedTeacher: User) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedTeacher.id ? updatedTeacher : u)));
    if (supabase) {
      const basePayload = {
        name: updatedTeacher.name,
        username: updatedTeacher.username,
        subject: updatedTeacher.subject,
        password: updatedTeacher.password,
        classes: updatedTeacher.classes,
      };
      let { error } = await supabase
        .from('users')
        .update({ ...basePayload, subjects: updatedTeacher.subjects })
        .eq('id', updatedTeacher.id);

      if (error && String(error.message || '').toLowerCase().includes('subjects')) {
        const retry = await supabase
          .from('users')
          .update(basePayload)
          .eq('id', updatedTeacher.id);
        error = retry.error;
      }
      reportDbError(error, 'atualizar professor');
    }
  };

  const handleUpsertMultipleTeachers = async (parsedTeachers: ParsedTeacherImport[]) => {
    let createdCount = 0;
    let updatedCount = 0;

    const nextUsers = [...users];
    const newSubjectsToCreate: string[] = [];
    const newClassesToCreate: SchoolClass[] = [];

    parsedTeachers.forEach((item, idx) => {
      const finalSubjects =
        item.subjects.length > 0 ? item.subjects : [subjects[0] || 'Componente Curricular'];
      const finalClasses = item.classes;

      finalSubjects.forEach((s) => {
        if (
          !subjects.some((ex) => sameText(ex, s)) &&
          !newSubjectsToCreate.some((ex) => sameText(ex, s))
        ) {
          newSubjectsToCreate.push(s);
        }
      });

      finalClasses.forEach((c) => {
        if (
          !classes.some((ex) => sameClassGroup(ex.name, c)) &&
          !newClassesToCreate.some((ex) => sameClassGroup(ex.name, c))
        ) {
          newClassesToCreate.push({
            id: `cls-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            name: c,
            grade: c,
            shift: 'Matutino',
            year: CURRENT_YEAR,
            room: '',
          });
        }
      });

      const existingIdx = nextUsers.findIndex(
        (u) => u.role === 'professor' && sameText(u.name, item.name)
      );

      if (existingIdx >= 0) {
        const existing = nextUsers[existingIdx];
        const mergedSubjects = Array.from(
          new Set([...extractTeacherSubjects(existing, []), ...finalSubjects])
        );
        const mergedClasses = Array.from(
          new Set([...extractTeacherClasses(existing), ...finalClasses])
        );
        nextUsers[existingIdx] = {
          ...existing,
          password: item.password || existing.password || '123',
          subject: mergedSubjects.join(', '),
          subjects: mergedSubjects,
          classes: mergedClasses,
        };
        updatedCount += 1;
      } else {
        nextUsers.push({
          id: `prof-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          name: item.name,
          username: item.name,
          email: `${item.name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, '.')}@escola.gov.br`,
          password: item.password || '123',
          role: 'professor',
          subject: finalSubjects.join(', '),
          subjects: finalSubjects,
          classes: finalClasses,
        });
        createdCount += 1;
      }
    });

    setUsers(nextUsers);

    if (newSubjectsToCreate.length > 0) {
      const updatedSubjs = [...subjects, ...newSubjectsToCreate].sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      );
      setSubjects(updatedSubjs);
      localStorage.setItem('pre_conselho_subjects', JSON.stringify(updatedSubjs));
      if (supabase) {
        await supabase.from('school_subjects').insert(
          newSubjectsToCreate.map((s, i) => ({ id: `subj-${Date.now()}-${i}`, name: s }))
        );
      }
    }

    if (newClassesToCreate.length > 0) {
      setClasses((prev) => [...prev, ...newClassesToCreate]);
      if (supabase) {
        await supabase.from('school_classes').insert(newClassesToCreate);
      }
    }

    if (supabase) {
      const profsToSync = nextUsers.filter((u) => u.role === 'professor');
      for (const p of profsToSync) {
        const basePayload = {
          id: p.id,
          name: p.name,
          username: p.username,
          email: p.email,
          password: p.password,
          role: 'professor',
          subject: p.subject,
          classes: p.classes,
        };
        let { error } = await supabase.from('users').upsert({ ...basePayload, subjects: p.subjects });
        if (error && String(error.message || '').toLowerCase().includes('subjects')) {
          const retry = await supabase.from('users').upsert(basePayload);
          error = retry.error;
        }
        if (error) reportDbError(error, 'importar professores');
      }
    }

    return { createdCount, updatedCount };
  };

  const handleDeleteTeacher = async (id: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
    if (supabase) {
      const { error } = await supabase.from('users').delete().eq('id', id);
      reportDbError(error, 'excluir professor');
    }
  };

  const handleAddClass = async (c: SchoolClass) => {
    const cleanClass: SchoolClass = {
      id: c.id,
      name: String(c.name || '').trim(),
      grade: String(c.grade || c.name || '').trim(),
      shift: c.shift || 'Matutino',
      year: Number(c.year) || CURRENT_YEAR,
      room: c.room || '',
    };
    setClasses((prev) => [...prev, cleanClass]);
    if (supabase) {
      const { error } = await supabase.from('school_classes').insert(cleanClass);
      reportDbError(error, 'cadastrar turma');
    }
  };

  const handleDeleteClass = async (id: string) => {
    setClasses((prev) => prev.filter((c) => c.id !== id));
    if (supabase) {
      const { error } = await supabase.from('school_classes').delete().eq('id', id);
      reportDbError(error, 'excluir turma');
    }
  };

  const handleAddStudent = async (s: Student) => {
    setStudents((prev) => [...prev, s]);
    if (supabase) {
      const { error } = await supabase.from('students').insert({
        id: s.id,
        name: s.name,
        roll_number: s.rollNumber,
        class_group: s.classGroup,
        status: s.status,
        notes: s.notes,
      });
      reportDbError(error, 'cadastrar aluno');
    }
  };

  const handleUpdateStudent = async (updatedStd: Student) => {
    setStudents((prev) => prev.map((s) => (s.id === updatedStd.id ? updatedStd : s)));
    if (supabase) {
      const { error } = await supabase
        .from('students')
        .update({
          name: updatedStd.name,
          roll_number: updatedStd.rollNumber,
          class_group: updatedStd.classGroup,
          status: updatedStd.status,
          notes: updatedStd.notes,
        })
        .eq('id', updatedStd.id);
      reportDbError(error, 'atualizar aluno');
    }
  };

  const handleAddMultipleStudents = async (list: Student[]) => {
    setStudents((prev) => [...prev, ...list]);
    if (supabase) {
      const { error } = await supabase.from('students').insert(
        list.map((s) => ({
          id: s.id,
          name: s.name,
          roll_number: s.rollNumber,
          class_group: s.classGroup,
          status: s.status,
          notes: s.notes,
        }))
      );
      reportDbError(error, 'importar alunos');
    }
  };

  const handleDeleteStudent = async (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
    if (supabase) {
      const { error } = await supabase.from('students').delete().eq('id', id);
      reportDbError(error, 'excluir aluno');
    }
  };

  const handleDeleteStudentsByClass = async (classGroupName: string) => {
    const idsToRemove = students
      .filter((s) => sameClassGroup(s.classGroup, classGroupName))
      .map((s) => s.id);
    setStudents((prev) => prev.filter((s) => !sameClassGroup(s.classGroup, classGroupName)));
    if (supabase && idsToRemove.length > 0) {
      const { error } = await supabase.from('students').delete().in('id', idsToRemove);
      reportDbError(error, 'limpar alunos da turma');
    }
  };

  const handleReleaseReports = async (newReports: PreCouncilReport[]) => {
    setReports((prev) => [...newReports, ...prev]);
    if (supabase) {
      const { error } = await supabase.from('pre_council_reports').insert(
        newReports.map((r) => ({
          id: r.id,
          school_name: r.schoolName,
          school_subtitle: r.schoolSubtitle,
          title: r.title,
          teacher_id: r.teacherId,
          teacher_name: r.teacherName,
          component: r.component,
          class_group: r.classGroup,
          date: r.date,
          trimester: normalizeEventLabel(r.trimester),
          answers: r.answers,
          dimension_ratings: r.dimensionRatings,
          student_ratings: r.studentRatings,
          status: r.status,
          pedagoga_signature: r.pedagogaSignature,
          diretora_signature: r.diretoraSignature,
        }))
      );
      reportDbError(error, 'liberar fichas');
    }
  };

  const handleDeleteReport = async (id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
    if (viewingReport?.id === id) setViewingReport(null);
    if (supabase) {
      const { error } = await supabase.from('pre_council_reports').delete().eq('id', id);
      reportDbError(error, 'excluir avaliação');
    }
  };

  const handleReopenReport = async (id: string) => {
    const resetSig = { signed: false };
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'pendente',
              diretoraSignature: resetSig,
              updatedAt: new Date().toISOString(),
            }
          : r
      )
    );
    if (supabase) {
      const { error } = await supabase
        .from('pre_council_reports')
        .update({
          status: 'pendente',
          diretora_signature: resetSig,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);
      reportDbError(error, 'reabrir ficha');
    }
  };

  const handleSaveReport = async (
    updated: PreCouncilReport,
    options?: { keepOpen?: boolean }
  ) => {
    const enrichedStudentRatings: PreCouncilReport['studentRatings'] = {};
    if (updated.studentRatings) {
      Object.entries(updated.studentRatings).forEach(([stdId, data]) => {
        const stdObj = students.find((s) => s.id === stdId);
        enrichedStudentRatings[stdId] = {
          ...data,
          studentName: stdObj?.name || data.studentName || '',
          rollNumber: stdObj?.rollNumber || data.rollNumber || '',
        };
      });
    }

    const finalReport: PreCouncilReport = {
      ...updated,
      trimester: normalizeEventLabel(updated.trimester),
      studentRatings: enrichedStudentRatings,
    };

    setReports((prev) => prev.map((r) => (r.id === finalReport.id ? finalReport : r)));
    if (!options?.keepOpen) {
      setEditingReport(null);
    }
    if (supabase) {
      const { error } = await supabase.from('pre_council_reports').upsert({
        id: finalReport.id,
        school_name: finalReport.schoolName,
        school_subtitle: finalReport.schoolSubtitle,
        title: finalReport.title,
        teacher_id: finalReport.teacherId,
        teacher_name: finalReport.teacherName,
        component: finalReport.component,
        class_group: finalReport.classGroup,
        date: finalReport.date,
        trimester: finalReport.trimester,
        answers: finalReport.answers,
        dimension_ratings: finalReport.dimensionRatings,
        student_ratings: finalReport.studentRatings,
        status: finalReport.status,
        pedagoga_signature: finalReport.pedagogaSignature,
        diretora_signature: finalReport.diretoraSignature,
        updated_at: new Date().toISOString(),
      });
      reportDbError(error, 'salvar ficha');
    }
  };

  const handleSignReport = async (reportId: string) => {
    if (!currentUser) return;
    const sig = {
      signed: true,
      signedBy: currentUser.name,
      signedAt: new Date().toISOString(),
    };
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId ? { ...r, status: 'visto', diretoraSignature: sig } : r
      )
    );
    setViewingReport((prev) =>
      prev ? { ...prev, status: 'visto', diretoraSignature: sig } : null
    );
    if (supabase) {
      const { error } = await supabase
        .from('pre_council_reports')
        .update({
          status: 'visto',
          diretora_signature: sig,
          updated_at: new Date().toISOString(),
        })
        .eq('id', reportId);
      reportDbError(error, 'homologar visto');
    }
  };

  const isMissingNoticesTable = (error: { code?: string; message?: string } | null) => {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    return (
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      msg.includes('director_notices') ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table')
    );
  };

  const handlePublishNotice = async ({
    title,
    message,
    pinned,
    important,
    targetClasses,
  }: {
    title: string;
    message: string;
    pinned: boolean;
    important: boolean;
    targetClasses?: string[];
  }) => {
    const cleanTargetClasses = (targetClasses || [])
      .map((c) => String(c || '').trim())
      .filter(Boolean);
    const newNotice: DirectorNotice = {
      id: `notice-${Date.now()}`,
      title,
      message,
      authorName: currentUser?.name || 'Direção Escolar',
      createdAt: new Date().toISOString(),
      pinned,
      important,
      targetClasses: cleanTargetClasses.length > 0 ? cleanTargetClasses : undefined,
    };
    setNotices((prev) => {
      const updated = [newNotice, ...prev];
      persistNoticesLocal(updated);
      return updated;
    });
    if (supabase) {
      const basePayload = {
        id: newNotice.id,
        title: newNotice.title,
        message: newNotice.message,
        author_name: newNotice.authorName,
        created_at: newNotice.createdAt,
        pinned: newNotice.pinned,
      };
      const fullPayload = {
        ...basePayload,
        important: newNotice.important,
        target_classes: newNotice.targetClasses || null,
      };
      let { error } = await supabase.from('director_notices').insert(fullPayload);
      if (
        error &&
        String(error.message || '').toLowerCase().includes('target_classes')
      ) {
        const retryWithoutTargets = await supabase
          .from('director_notices')
          .insert({ ...basePayload, important: newNotice.important });
        error = retryWithoutTargets.error;
      }
      if (error && String(error.message || '').toLowerCase().includes('important')) {
        const retry = await supabase.from('director_notices').insert(basePayload);
        error = retry.error;
      }
      if (error && !isMissingNoticesTable(error)) {
        reportDbError(error, 'publicar aviso');
      }
    }
  };

  const handleTogglePinNotice = async (id: string) => {
    let nextPinned = false;
    setNotices((prev) => {
      const updated = prev.map((n) => {
        if (n.id !== id) return n;
        nextPinned = !n.pinned;
        return { ...n, pinned: nextPinned };
      });
      persistNoticesLocal(updated);
      return updated;
    });
    if (supabase) {
      const { error } = await supabase
        .from('director_notices')
        .update({ pinned: nextPinned })
        .eq('id', id);
      if (error && !isMissingNoticesTable(error)) {
        reportDbError(error, 'atualizar fixação do aviso');
      }
    }
  };

  const handleToggleImportantNotice = async (id: string) => {
    let nextImportant = false;
    setNotices((prev) => {
      const updated = prev.map((n) => {
        if (n.id !== id) return n;
        nextImportant = !n.important;
        return { ...n, important: nextImportant };
      });
      persistNoticesLocal(updated);
      return updated;
    });
    if (supabase) {
      const { error } = await supabase
        .from('director_notices')
        .update({ important: nextImportant })
        .eq('id', id);
      if (
        error &&
        !isMissingNoticesTable(error) &&
        !String(error.message || '').toLowerCase().includes('important')
      ) {
        reportDbError(error, 'atualizar importância do aviso');
      }
    }
  };

  const handleUpdateNotice = async ({
    id,
    title,
    message,
    pinned,
    important,
    targetClasses,
  }: {
    id: string;
    title: string;
    message: string;
    pinned: boolean;
    important: boolean;
    targetClasses?: string[];
  }) => {
    const updatedAt = new Date().toISOString();
    const cleanTargetClasses = (targetClasses || [])
      .map((c) => String(c || '').trim())
      .filter(Boolean);
    const normalizedTargets = cleanTargetClasses.length > 0 ? cleanTargetClasses : undefined;
    setNotices((prev) => {
      const updated = prev.map((n) =>
        n.id === id
          ? {
              ...n,
              title,
              message,
              pinned,
              important,
              targetClasses: normalizedTargets,
              updatedAt,
            }
          : n
      );
      persistNoticesLocal(updated);
      return updated;
    });
    if (supabase) {
      const basePayload = {
        title,
        message,
        pinned,
      };
      let { error } = await supabase
        .from('director_notices')
        .update({
          ...basePayload,
          important,
          updated_at: updatedAt,
          target_classes: normalizedTargets || null,
        })
        .eq('id', id);
      if (
        error &&
        String(error.message || '').toLowerCase().includes('target_classes')
      ) {
        const retryWithoutTargets = await supabase
          .from('director_notices')
          .update({ ...basePayload, important, updated_at: updatedAt })
          .eq('id', id);
        error = retryWithoutTargets.error;
      }
      if (
        error &&
        (String(error.message || '').toLowerCase().includes('important') ||
          String(error.message || '').toLowerCase().includes('updated_at'))
      ) {
        const retry = await supabase
          .from('director_notices')
          .update(basePayload)
          .eq('id', id);
        error = retry.error;
      }
      if (error && !isMissingNoticesTable(error)) {
        reportDbError(error, 'editar aviso');
      }
    }
  };

  const handleDeleteNotice = async (id: string) => {
    setNotices((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      persistNoticesLocal(updated);
      return updated;
    });
    if (supabase) {
      const { error } = await supabase.from('director_notices').delete().eq('id', id);
      if (error && !isMissingNoticesTable(error)) {
        reportDbError(error, 'excluir aviso');
      }
    }
  };

  const isPriorityNotice = (notice: DirectorNotice) =>
    Boolean(notice.important || notice.pinned);

  const handleAcknowledgeNotices = (acknowledgedList: DirectorNotice[]) => {
    if (!currentUser) return;

    // Priority notices (important/pinned) are dismissed only for the current in-memory session
    // so they reappear on every new login or page reload until the Director removes priority.
    const priorityItems = acknowledgedList.filter(isPriorityNotice);
    if (priorityItems.length > 0) {
      setSessionDismissedPriorityNotices((prev) => {
        const next = { ...prev };
        priorityItems.forEach((notice) => {
          const version = notice.updatedAt || notice.createdAt || 'v1';
          next[`${currentUser.id}::${notice.id}`] = version;
        });
        return next;
      });
    }

    // Also persist read version so once the Director removes priority (or for regular notices),
    // teachers who already confirmed reading will not be prompted again for the same version.
    setNoticeReadsByTeacher((prev) => {
      const existingForTeacher = { ...(prev[currentUser.id] || {}) };
      acknowledgedList.forEach((notice) => {
        existingForTeacher[notice.id] = notice.updatedAt || notice.createdAt || 'v1';
      });
      const updated = {
        ...prev,
        [currentUser.id]: existingForTeacher,
      };
      persistNoticeReadsLocal(updated);
      return updated;
    });
  };

  const isMissingDeadlinesTable = (error: { code?: string; message?: string } | null) => {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    return (
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      msg.includes('event_deadlines') ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table')
    );
  };

  const handleSetEventDeadline = async (eventLabel: string, deadlineIso: string | null) => {
    const cleanLabel = normalizeEventLabel(eventLabel);
    setEventDeadlines((prev) => {
      const updated: EventDeadlineMap = { ...prev };
      if (deadlineIso) {
        updated[cleanLabel] = deadlineIso;
      } else {
        delete updated[cleanLabel];
      }
      persistEventDeadlinesLocal(updated);
      return updated;
    });

    if (supabase) {
      if (deadlineIso) {
        const { error } = await supabase.from('event_deadlines').upsert(
          {
            event_label: cleanLabel,
            deadline_at: deadlineIso,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'event_label' }
        );
        if (error && !isMissingDeadlinesTable(error)) {
          reportDbError(error, 'salvar data limite do evento');
        }
      } else {
        const { error } = await supabase
          .from('event_deadlines')
          .delete()
          .eq('event_label', cleanLabel);
        if (error && !isMissingDeadlinesTable(error)) {
          reportDbError(error, 'remover data limite do evento');
        }
      }
    }
  };

  const handleSendTeacherRemindersBatch = (payloads: SendVisualReminderPayload[]) => {
    if (payloads.length === 0) return;
    const nowIso = new Date().toISOString();
    const senderName = currentUser?.name || 'Direção Escolar';

    const buildReminderKey = (
      teacherId: string,
      eventLabel: string,
      classGroup?: string,
      reminderKind?: TeacherVisualReminder['reminderKind'],
      meetingDate?: string,
      meetingTime?: string
    ) =>
      `${teacherId}::${normalizeEventLabel(eventLabel)}::${String(classGroup || '')
        .trim()
        .toLowerCase()}::${reminderKind || 'pending'}::${meetingDate || ''}::${meetingTime || ''}`;

    setTeacherReminders((prev) => {
      const incomingKeys = new Set(
        payloads.map((p) =>
          buildReminderKey(
            p.teacherId,
            p.eventLabel,
            p.classGroup,
            p.reminderKind,
            p.meetingDate,
            p.meetingTime
          )
        )
      );
      const kept = prev.filter(
        (existing) =>
          !incomingKeys.has(
            buildReminderKey(
              existing.teacherId,
              existing.eventLabel,
              existing.classGroup,
              existing.reminderKind,
              existing.meetingDate,
              existing.meetingTime
            )
          )
      );
      const created: TeacherVisualReminder[] = payloads.map((p, idx) => ({
        id: `rem-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        teacherId: p.teacherId,
        teacherName: p.teacherName,
        eventLabel: normalizeEventLabel(p.eventLabel),
        classGroup: p.classGroup,
        components: p.components,
        urgentModal: Boolean(p.urgentModal),
        reminderKind: p.reminderKind || 'pending',
        meetingDate: p.meetingDate,
        meetingTime: p.meetingTime,
        meetingLocation: p.meetingLocation,
        message: p.message,
        pendingCount: p.pendingCount,
        notStartedCount: p.notStartedCount,
        draftCount: p.draftCount,
        sentBy: senderName,
        sentAt: nowIso,
      }));
      const updated = [...created, ...kept];
      persistTeacherRemindersLocal(updated);
      return updated;
    });
  };

  const handleSendTeacherReminder = (payload: SendVisualReminderPayload) => {
    handleSendTeacherRemindersBatch([payload]);
  };

  const handleAcknowledgeTeacherRemindersBatch = (reminderIds: string[]) => {
    if (reminderIds.length === 0) return;
    const idSet = new Set(reminderIds);
    const acknowledgedAt = new Date().toISOString();
    setTeacherReminders((prev) => {
      const updated = prev.map((r) =>
        idSet.has(r.id) ? { ...r, acknowledgedAt } : r
      );
      persistTeacherRemindersLocal(updated);
      return updated;
    });
  };

  const handleAcknowledgeTeacherReminder = (reminderId: string) => {
    handleAcknowledgeTeacherRemindersBatch([reminderId]);
  };

  const dispatchRemindersForSchedule = (schedule: ReminderSchedule): number => {
    const targetEvent = normalizeEventLabel(schedule.eventLabel);
    const pendingReportsForEvent = reports.filter(
      (r) =>
        normalizeEventLabel(r.trimester) === targetEvent &&
        (r.status === 'pendente' || r.status === 'rascunho')
    );

    const teacherById = new Map(users.map((u) => [u.id, u]));
    const groupedByTeacher = new Map<string, PreCouncilReport[]>();

    pendingReportsForEvent.forEach((r) => {
      const list = groupedByTeacher.get(r.teacherId) || [];
      list.push(r);
      groupedByTeacher.set(r.teacherId, list);
    });

    const payloads: SendVisualReminderPayload[] = [];
    groupedByTeacher.forEach((tReports, teacherId) => {
      const notStartedCount = tReports.filter((r) => r.status === 'pendente').length;
      const draftCount = tReports.filter((r) => r.status === 'rascunho').length;
      const teacherName =
        teacherById.get(teacherId)?.name || tReports[0]?.teacherName || 'Professor';
      const components = Array.from(
        new Set(tReports.map((r) => r.component).filter(Boolean))
      );

      payloads.push({
        teacherId,
        teacherName,
        eventLabel: targetEvent,
        components,
        urgentModal: schedule.urgentModal,
        message: schedule.message,
        pendingCount: notStartedCount + draftCount,
        notStartedCount,
        draftCount,
      });
    });

    const now = new Date();
    const nowIso = now.toISOString();
    const todayKey = getLocalDateKey(now);

    if (payloads.length > 0) {
      handleSendTeacherRemindersBatch(payloads);
      if (schedule.enablePush) {
        void sendBrowserNotification({
          title: `Lembrete Agendado — ${targetEvent}`,
          body: `Notificação automática enviada para ${payloads.length} docente${
            payloads.length === 1 ? '' : 's'
          } com fichas pendentes.`,
          tag: `schedule-${schedule.id}-${todayKey}`,
        });
      }
    }

    setReminderSchedules((prev) => {
      const updated = prev.map((s) =>
        s.id === schedule.id
          ? {
              ...s,
              lastRunAt: nowIso,
              lastRunKey: todayKey,
              lastRecipientCount: payloads.length,
              totalDispatches: (s.totalDispatches || 0) + (payloads.length > 0 ? 1 : 0),
            }
          : s
      );
      persistReminderSchedulesLocal(updated);
      return updated;
    });

    return payloads.length;
  };

  const handleCreateReminderSchedule = (payload: CreateReminderSchedulePayload) => {
    const nowIso = new Date().toISOString();
    const created: ReminderSchedule = {
      id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      eventLabel: normalizeEventLabel(payload.eventLabel),
      recurrence: payload.recurrence,
      dayOfWeek: payload.recurrence === 'weekly' ? payload.dayOfWeek ?? 1 : undefined,
      timeOfDay: payload.timeOfDay || '08:00',
      message: payload.message,
      urgentModal: payload.urgentModal,
      enablePush: payload.enablePush,
      active: true,
      createdBy: currentUser?.name || 'Direção Escolar',
      createdAt: nowIso,
      totalDispatches: 0,
    };

    setReminderSchedules((prev) => {
      const updated = [created, ...prev];
      persistReminderSchedulesLocal(updated);
      return updated;
    });
  };

  const handleToggleReminderSchedule = (scheduleId: string) => {
    setReminderSchedules((prev) => {
      const updated = prev.map((s) =>
        s.id === scheduleId ? { ...s, active: !s.active } : s
      );
      persistReminderSchedulesLocal(updated);
      return updated;
    });
  };

  const handleDeleteReminderSchedule = (scheduleId: string) => {
    setReminderSchedules((prev) => {
      const updated = prev.filter((s) => s.id !== scheduleId);
      persistReminderSchedulesLocal(updated);
      return updated;
    });
  };

  const handleRunReminderScheduleNow = (scheduleId: string): number => {
    const target = reminderSchedules.find((s) => s.id === scheduleId);
    if (!target) return 0;
    return dispatchRemindersForSchedule(target);
  };

  const dispatchMeetingNotifications = (meeting: InPersonMeetingSchedule): number => {
    const formattedDate = formatMeetingDatePtBr(meeting.meetingDate);
    const baseMsg = `Convocação para Reunião Presencial do Conselho de Classe da turma ${meeting.classGroup} (${meeting.eventLabel}), agendada para ${formattedDate} às ${meeting.meetingTime}, no local: ${meeting.location}.`;
    const fullMessage = meeting.notes ? `${baseMsg}\n\nPauta / Observações: ${meeting.notes}` : baseMsg;

    const payloads: SendVisualReminderPayload[] = meeting.recipientTeacherIds.map((teacherId, idx) => ({
      teacherId,
      teacherName: meeting.recipientTeacherNames[idx] || 'Professor',
      eventLabel: meeting.eventLabel,
      classGroup: meeting.classGroup,
      urgentModal: meeting.urgentModal,
      reminderKind: 'in_person_meeting',
      meetingDate: meeting.meetingDate,
      meetingTime: meeting.meetingTime,
      meetingLocation: meeting.location,
      message: fullMessage,
      pendingCount: 0,
      notStartedCount: 0,
      draftCount: 0,
    }));

    if (payloads.length > 0) {
      handleSendTeacherRemindersBatch(payloads);
      if (meeting.enablePush) {
        void sendBrowserNotification({
          title: `Reunião Presencial — ${meeting.classGroup}`,
          body: `${formattedDate} às ${meeting.meetingTime} · Local: ${meeting.location} (${payloads.length} docente${
            payloads.length === 1 ? '' : 's'
          } notificado${payloads.length === 1 ? '' : 's'}).`,
          tag: `meeting-${meeting.id}`,
        });
      }
    }

    return payloads.length;
  };

  const handleCreateMeetingSchedule = (payload: CreateInPersonMeetingPayload): number => {
    const nowIso = new Date().toISOString();
    const created: InPersonMeetingSchedule = {
      id: `meet-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      classGroup: payload.classGroup,
      eventLabel: normalizeEventLabel(payload.eventLabel),
      meetingDate: payload.meetingDate,
      meetingTime: payload.meetingTime,
      location: payload.location,
      notes: payload.notes,
      recipientTeacherIds: payload.recipientTeacherIds,
      recipientTeacherNames: payload.recipientTeacherNames,
      urgentModal: payload.urgentModal,
      enablePush: payload.enablePush,
      createdBy: currentUser?.name || 'Direção Escolar',
      createdAt: nowIso,
      lastDispatchedAt: nowIso,
    };

    setMeetingSchedules((prev) => {
      const updated = [created, ...prev];
      persistMeetingSchedulesLocal(updated);
      return updated;
    });

    return dispatchMeetingNotifications(created);
  };

  const handleResendMeetingSchedule = (meetingId: string): number => {
    const target = meetingSchedules.find((m) => m.id === meetingId);
    if (!target) return 0;
    const nowIso = new Date().toISOString();
    setMeetingSchedules((prev) => {
      const updated = prev.map((m) =>
        m.id === meetingId ? { ...m, lastDispatchedAt: nowIso } : m
      );
      persistMeetingSchedulesLocal(updated);
      return updated;
    });
    return dispatchMeetingNotifications(target);
  };

  const handleDeleteMeetingSchedule = (meetingId: string) => {
    setMeetingSchedules((prev) => {
      const updated = prev.filter((m) => m.id !== meetingId);
      persistMeetingSchedulesLocal(updated);
      return updated;
    });
  };

  const schedulerTickRef = useRef<() => void>(() => {});
  schedulerTickRef.current = () => {
    if (loading || reminderSchedules.length === 0 || reports.length === 0) return;
    const now = new Date();
    reminderSchedules.forEach((schedule) => {
      const deadlineIso = eventDeadlines[normalizeEventLabel(schedule.eventLabel)];
      if (isScheduleDueNow(schedule, deadlineIso, now)) {
        dispatchRemindersForSchedule(schedule);
      }
    });
  };

  useEffect(() => {
    schedulerTickRef.current();
    const intervalId = window.setInterval(() => {
      schedulerTickRef.current();
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [loading, reminderSchedules.length, reports.length]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F6F7F6] text-slate-600">
        <ChristmasAtmosphere enabled={christmasMode} surfaceTone="light" showHorizon={false} />
        <SchoolCrest size="md" christmasMode={christmasMode} customLogoUrl={customLogoUrl} />
        <p className="text-sm font-medium">Carregando Sistema de Pré-Conselho...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <ChristmasAtmosphere
          enabled={christmasMode}
          surfaceTone="dark"
          showHorizon={false}
        />
        <LoginScreen
          users={users}
          christmasMode={christmasMode}
          customLogoUrl={customLogoUrl}
          dbError={dbError}
          onToggleChristmas={() => setChristmasMode((prev) => !prev)}
          onLogin={(u) => {
            setSessionDismissedPriorityNotices({});
            setCurrentUser(u);
            setActiveTab('overview');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const teachers = users.filter((u) => u.role === 'professor');
  const activeNavMeta = DIRECTOR_NAV.find((n) => n.id === activeTab) || DIRECTOR_NAV[0];

  const myReports = reports.filter((r) => r.teacherId === currentUser.id);
  const myEvents = Array.from(
    new Set(myReports.map((r) => normalizeEventLabel(r.trimester)))
  ).sort((a, b) => b.localeCompare(a, 'pt-BR'));
  const visibleTeacherReports = myReports.filter(
    (r) =>
      teacherEventFilter === 'all' ||
      normalizeEventLabel(r.trimester) === teacherEventFilter
  );

  const teacherClassGroups =
    currentUser.role === 'professor'
      ? Array.from(
          new Set([
            ...extractTeacherClasses(currentUser),
            ...myReports.map((r) => String(r.classGroup || '').trim()).filter(Boolean),
          ])
        )
      : [];

  const isNoticeVisibleToTeacher = (notice: DirectorNotice): boolean => {
    if (!notice.targetClasses || notice.targetClasses.length === 0) return true;
    return notice.targetClasses.some((targetCls) =>
      teacherClassGroups.some((tCls) => sameClassGroup(tCls, targetCls))
    );
  };

  const visibleTeacherNotices =
    currentUser.role === 'professor' ? notices.filter(isNoticeVisibleToTeacher) : [];

  const currentTeacherNoticeReads = noticeReadsByTeacher[currentUser.id] || {};
  const unreadTeacherNotices =
    currentUser.role === 'professor'
      ? visibleTeacherNotices.filter((n) => {
          const version = n.updatedAt || n.createdAt || 'v1';
          if (isPriorityNotice(n)) {
            return sessionDismissedPriorityNotices[`${currentUser.id}::${n.id}`] !== version;
          }
          return currentTeacherNoticeReads[n.id] !== version;
        })
      : [];

  const urgentTeacherAlerts =
    currentUser.role === 'professor'
      ? teacherReminders.filter(
          (r) => r.teacherId === currentUser.id && r.urgentModal && !r.acknowledgedAt
        )
      : [];

  const findPendingReportForAlert = (alert: TeacherVisualReminder) =>
    myReports.find(
      (r) =>
        (r.status === 'pendente' || r.status === 'rascunho') &&
        (!alert.classGroup || sameClassGroup(r.classGroup, alert.classGroup)) &&
        normalizeEventLabel(r.trimester) === normalizeEventLabel(alert.eventLabel)
    ) ||
    myReports.find(
      (r) =>
        (r.status === 'pendente' || r.status === 'rascunho') &&
        (!alert.classGroup || sameClassGroup(r.classGroup, alert.classGroup))
    );

  // =========================================================================
  // DIREÇÃO WORKSPACE (Sidebar + Clean Top Bar + Content Canvas)
  // =========================================================================
  if (currentUser.role === 'diretora') {
    return (
      <div className={`min-h-screen flex bg-[#F6F7F6] ${christmasMode ? 'pt-7' : ''}`}>
        <ChristmasAtmosphere enabled={christmasMode} surfaceTone="light" />

        {/* Mobile Drawer Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Institutional Left Sidebar */}
        <aside
          className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-[#0F2A22] text-emerald-50 flex flex-col justify-between transition-transform duration-200 ${
            christmasMode ? 'lg:top-7 lg:h-[calc(100vh-1.75rem)]' : ''
          } ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        >
          <div className="p-5 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-5 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <SchoolCrest
                  size="sm"
                  christmasMode={christmasMode}
                  darkSurface
                  customLogoUrl={customLogoUrl}
                />
                <div className="min-w-0">
                  <p className="font-serif text-sm font-bold text-white truncate">
                    Pré-Conselho
                  </p>
                  <p className="text-[11px] text-emerald-200/70 truncate">
                    Frei Graciano Droessler
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-1 text-emerald-200 hover:text-white cursor-pointer"
                aria-label="Fechar menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="mt-5 space-y-1" aria-label="Navegação da Direção">
              {DIRECTOR_NAV.map((item) => {
                const IconComp = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? christmasMode
                          ? 'bg-red-800 text-white shadow-xs'
                          : 'bg-white/15 text-white'
                        : 'text-emerald-100/75 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    <IconComp className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-white/10 space-y-2.5">
            <PWAInstallButton variant="sidebar" />

            <label className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border bg-white/5 border-white/10 text-emerald-100/85 hover:bg-white/10 transition-colors cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-emerald-200" />
                <span>Alterar Logomarca</span>
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleUploadCustomLogo}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setChristmasMode((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                christmasMode
                  ? 'bg-amber-500/15 border-amber-400/35 text-amber-200 hover:bg-amber-500/20'
                  : 'bg-white/5 border-white/10 text-emerald-100/80 hover:bg-white/10'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Clima de Natal</span>
              </span>
              <span className="font-mono text-[11px]">{christmasMode ? 'ON' : 'OFF'}</span>
            </button>

            <div className="px-1 text-[11px] text-emerald-200/60">
              {isSupabaseConfigured ? 'Sincronização em nuvem ativa' : 'Modo demonstração local'}
            </div>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Clean Top Bar */}
          <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
            {christmasMode && <div className="h-[2px] w-full xmas-gold-rule" />}
            <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                  aria-label="Abrir menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2 text-sm truncate">
                  <span className="text-slate-400 hidden sm:inline">Direção</span>
                  <span className="text-slate-300 hidden sm:inline">/</span>
                  <span className="font-semibold text-slate-900 truncate">
                    {activeNavMeta.shortLabel}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-slate-900 leading-tight">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] text-slate-500">Direção Escolar</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentUser(null);
                    setEditingReport(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sair</span>
                </button>
              </div>
            </div>
          </header>

          {dbError && (
            <div className="max-w-6xl mx-auto w-full px-4 sm:px-8 pt-5">
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm font-medium">
                {dbError}
              </div>
            </div>
          )}

          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 pb-16">
            {activeTab === 'overview' && (
              <DirectorSubmissionSummary
                reports={reports}
                classes={classes}
                teachers={teachers}
                students={students}
                reminders={teacherReminders}
                reminderSchedules={reminderSchedules}
                meetingSchedules={meetingSchedules}
                eventDeadlines={eventDeadlines}
                onSendReminder={handleSendTeacherReminder}
                onSendRemindersBatch={handleSendTeacherRemindersBatch}
                onCreateSchedule={handleCreateReminderSchedule}
                onToggleSchedule={handleToggleReminderSchedule}
                onDeleteSchedule={handleDeleteReminderSchedule}
                onRunScheduleNow={handleRunReminderScheduleNow}
                onCreateMeetingSchedule={handleCreateMeetingSchedule}
                onResendMeetingSchedule={handleResendMeetingSchedule}
                onDeleteMeetingSchedule={handleDeleteMeetingSchedule}
                onNavigate={(nextTab) => setActiveTab(nextTab)}
              />
            )}
            {activeTab === 'questions' && (
              <QuestionManagement
                questions={questions}
                sections={sections}
                onAddQuestion={handleAddQuestion}
                onUpdateQuestion={handleUpdateQuestion}
                onDeleteQuestion={handleDeleteQuestion}
                onAddSection={handleAddSection}
                onDeleteSection={handleDeleteSection}
              />
            )}
            {activeTab === 'release' && (
              <ReleaseReportManagement
                teachers={teachers}
                reports={reports}
                classes={classes}
                subjects={subjects}
                eventDeadlines={eventDeadlines}
                onSetEventDeadline={handleSetEventDeadline}
                onReleaseReports={handleReleaseReports}
                onDeleteReport={handleDeleteReport}
                onReopenReport={handleReopenReport}
                onOpenReport={(r) => setViewingReport(r)}
              />
            )}
            {(activeTab === 'teachers' ||
              activeTab === 'subjects' ||
              activeTab === 'classes' ||
              activeTab === 'students') && (
              <SchoolEntitiesManager
                tab={activeTab}
                teachers={teachers}
                classes={classes}
                students={students}
                subjects={subjects}
                onAddSubject={handleAddSubject}
                onDeleteSubject={handleDeleteSubject}
                onAddTeacher={handleAddTeacher}
                onUpdateTeacher={handleUpdateTeacher}
                onUpsertMultipleTeachers={handleUpsertMultipleTeachers}
                onDeleteTeacher={handleDeleteTeacher}
                onAddClass={handleAddClass}
                onDeleteClass={handleDeleteClass}
                onAddStudent={handleAddStudent}
                onUpdateStudent={handleUpdateStudent}
                onAddMultipleStudents={handleAddMultipleStudents}
                onDeleteStudent={handleDeleteStudent}
                onDeleteStudentsByClass={handleDeleteStudentsByClass}
              />
            )}
            {activeTab === 'charts' && (
              <ClassChartsDashboard
                classes={classes}
                teachers={teachers}
                students={students}
                reports={reports}
              />
            )}
            {activeTab === 'notices' && (
              <DirectorNoticesManager
                notices={notices}
                authorName={currentUser.name}
                classes={classes}
                teachers={teachers}
                reports={reports}
                onPublishNotice={handlePublishNotice}
                onUpdateNotice={handleUpdateNotice}
                onTogglePinNotice={handleTogglePinNotice}
                onToggleImportantNotice={handleToggleImportantNotice}
                onDeleteNotice={handleDeleteNotice}
              />
            )}
          </main>

          <footer className="no-print border-t border-slate-200 bg-white/90 py-4 px-4 sm:px-8 mb-5">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                Desenvolvido por Robson Serpe
              </span>
              <span>
                © 2026 · Todos os direitos reservados — {SCHOOL_NAME}
              </span>
            </div>
          </footer>
        </div>

        {viewingReport && (
          <ReportViewModal
            report={viewingReport}
            questions={questions}
            sections={sections}
            students={students}
            currentUser={currentUser}
            onClose={() => setViewingReport(null)}
            onSignReport={handleSignReport}
          />
        )}
        <OfflineIndicator />
      </div>
    );
  }

  // =========================================================================
  // PROFESSOR WORKSPACE
  // =========================================================================
  return (
    <div className={`min-h-screen flex flex-col bg-[#F6F7F6] ${christmasMode ? 'pt-7' : ''}`}>
      <ChristmasAtmosphere enabled={christmasMode} surfaceTone="light" />

      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        {christmasMode && <div className="h-[2px] w-full xmas-gold-rule" />}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolCrest
              size="sm"
              christmasMode={christmasMode}
              customLogoUrl={customLogoUrl}
            />
            <span className="font-serif font-bold text-slate-900 text-base whitespace-nowrap shrink-0">
              Pré-Conselho Digital
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setChristmasMode((prev) => !prev)}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                christmasMode
                  ? 'bg-[#0F2A22] text-amber-100 border-[#0F2A22]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{christmasMode ? 'Natal ON' : 'Natal OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAccountSettings(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>Minha conta</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSessionDismissedPriorityNotices({});
                setCurrentUser(null);
                setEditingReport(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      {dbError && (
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-5">
          <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm font-medium">
            {dbError}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 pb-16">
        {editingReport ? (
          <ReportForm
            currentUser={currentUser}
            questions={questions}
            sections={sections}
            report={editingReport}
            sameClassReports={myReports}
            students={students}
            subjects={subjects}
            onSaveReport={handleSaveReport}
            onCancel={() => setEditingReport(null)}
          />
        ) : (
          <div className="space-y-6">
            <div className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-red-800">{SCHOOL_SHORT_NAME}</p>
                <h1 className="font-serif text-2xl font-bold text-slate-900 mt-1">
                  Minhas Fichas de Pré-Conselho
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Docente: <strong className="text-slate-900">{currentUser.name}</strong> · Selecione o evento liberado pela Direção para preencher ou consultar.
                </p>
              </div>

              {myEvents.length > 0 && (
                <select
                  value={teacherEventFilter}
                  onChange={(e) => setTeacherEventFilter(e.target.value)}
                  className="bg-white border border-slate-300 text-slate-900 rounded-lg px-3.5 py-2 text-xs font-semibold outline-none focus:border-red-800 tabular-nums shrink-0"
                >
                  <option value="all">Todos os Eventos ({myReports.length})</option>
                  {myEvents.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <TeacherVisualReminderBanner
              reminders={teacherReminders.filter((r) => r.teacherId === currentUser.id)}
              onAcknowledgeReminder={handleAcknowledgeTeacherReminder}
            />

            <TeacherDeadlineCountdown
              pendingReports={visibleTeacherReports}
              eventDeadlines={eventDeadlines}
            />

            <TeacherNoticesCard
              notices={visibleTeacherNotices}
              acknowledgedVersions={currentTeacherNoticeReads}
            />

            {visibleTeacherReports.length === 0 ? (
              <div className="bg-white p-10 rounded-xl border border-slate-200 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  Nenhuma ficha liberada nesta seleção
                </p>
                <p className="text-xs text-slate-500">
                  Quando a Direção liberar novas fichas de Pré-Conselho para suas turmas, elas aparecerão aqui automaticamente.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {visibleTeacherReports.map((r) => {
                  const evLabel = normalizeEventLabel(r.trimester);
                  const statusMeta = TEACHER_STATUS_LABELS[r.status] || {
                    text: r.status,
                    tone: 'text-slate-600',
                  };
                  const isPendingOrDraft = r.status === 'pendente' || r.status === 'rascunho';
                  const eventDeadlineIso = eventDeadlines[evLabel];
                  const copyableSibling = isPendingOrDraft
                    ? myReports.find(
                        (other) =>
                          other.id !== r.id &&
                          other.teacherId === currentUser.id &&
                          sameClassGroup(other.classGroup, r.classGroup) &&
                          normalizeEventLabel(other.trimester) === evLabel &&
                          !sameText(other.component, r.component) &&
                          (other.status !== 'pendente' ||
                            Object.values(other.answers || {}).some(
                              (v) => String(v || '').trim().length > 0
                            ))
                      )
                    : undefined;
                  return (
                    <article
                      key={r.id}
                      className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between gap-5 hover:border-slate-300 transition-colors"
                    >
                      <div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          <span>{evLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-semibold text-slate-700">{r.classGroup}</span>
                        </p>
                        <h2 className="font-serif text-lg font-bold text-slate-900 mt-1.5">
                          {r.component}
                        </h2>
                        <p className={`text-xs mt-2 font-medium ${statusMeta.tone}`}>
                          {statusMeta.text}
                        </p>
                        {isPendingOrDraft && (
                          <ReportCardDeadlineLine deadlineIso={eventDeadlineIso} />
                        )}
                        {copyableSibling && (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0F2A22] bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md">
                            <Copy className="w-3 h-3 shrink-0" />
                            <span>
                              Você pode copiar respostas de{' '}
                              <strong>{copyableSibling.component}</strong> nesta turma
                            </span>
                          </p>
                        )}
                      </div>

                      {r.status === 'pendente' || r.status === 'rascunho' ? (
                        <button
                          type="button"
                          onClick={() => setEditingReport(r)}
                          className="w-full py-2.5 px-4 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          Preencher Ficha Agora
                        </button>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingReport(r)}
                            className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            Visualizar Ficha
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadReportPdf({
                                report: r,
                                questions,
                                sections,
                                students,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-red-800 hover:bg-red-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            title="Baixar ficha finalizada em PDF A4"
                          >
                            <FileDown className="w-4 h-4" />
                            <span>Exportar PDF</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white/90 py-4 px-4 sm:px-6 mb-5">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Desenvolvido por Robson Serpe</span>
          <span>© 2026 · Todos os direitos reservados — {SCHOOL_NAME}</span>
        </div>
      </footer>

      {showAccountSettings && (
        <TeacherAccountSettings
          user={currentUser}
          users={users}
          onSave={handleSaveOwnAccount}
          onClose={() => setShowAccountSettings(false)}
        />
      )}

      {viewingReport && (
        <ReportViewModal
          report={viewingReport}
          questions={questions}
          sections={sections}
          students={students}
          currentUser={currentUser}
          onClose={() => setViewingReport(null)}
          onSignReport={handleSignReport}
        />
      )}

      {urgentTeacherAlerts.length > 0 ? (
        <TeacherUrgentAlertModal
          alerts={urgentTeacherAlerts}
          teacherName={currentUser.name}
          onAcknowledgeAll={handleAcknowledgeTeacherRemindersBatch}
          hasPendingReportForAlert={(alert) => Boolean(findPendingReportForAlert(alert))}
          onOpenPendingForClass={(alert) => {
            handleAcknowledgeTeacherRemindersBatch(urgentTeacherAlerts.map((a) => a.id));
            const targetReport = findPendingReportForAlert(alert);
            if (targetReport) {
              setEditingReport(targetReport);
            }
          }}
        />
      ) : (
        unreadTeacherNotices.length > 0 && (
          <TeacherNoticePopupModal
            notices={unreadTeacherNotices}
            teacherName={currentUser.name}
            onAcknowledgeAll={handleAcknowledgeNotices}
          />
        )
      )}
      <OfflineIndicator />
    </div>
  );
}
