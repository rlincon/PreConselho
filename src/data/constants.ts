import type {
  DirectorNotice,
  EvaluationDimension,
  PreCouncilReport,
  Question,
  QuestionSection,
  SchoolClass,
  Student,
  User,
} from '../types';

export const SCHOOL_NAME = 'ESCOLA ESTADUAL DO CAMPO FREI GRACIANO DROESSLER';
export const SCHOOL_SHORT_NAME = 'E.E.C. Frei Graciano Droessler';
export const SCHOOL_SUBTITLE = 'ENSINO FUNDAMENTAL E MÉDIO';
export const REPORT_TITLE = 'FICHA INDIVIDUAL DE PRÉ-CONSELHO DE CLASSE';

export const CURRENT_YEAR = new Date().getFullYear();
export const SCHOOL_YEARS = [2025, 2026, 2027, 2028, 2029, 2030];
export const TRIMESTERS = ['1º Trimestre', '2º Trimestre', '3º Trimestre'];

export const formatEventLabel = (year: number | string, periodName?: string): string => {
  const cleanPeriod = String(periodName || '').trim();
  if (!cleanPeriod) return `${year} • 1º Trimestre`;
  if (/^\d{4}\s*[•\-]/.test(cleanPeriod)) return cleanPeriod;
  return `${year} • ${cleanPeriod}`;
};

export const normalizeEventLabel = (rawTrimester?: string): string => {
  const val = String(rawTrimester || '').trim();
  if (!val) return `${CURRENT_YEAR} • 1º Trimestre`;
  if (/^\d{4}\s*[•\-]/.test(val)) return val;
  return `2026 • ${val}`;
};

export const sameText = (a?: string, b?: string): boolean =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

export const sameClassGroup = (a?: string, b?: string): boolean => sameText(a, b);

export const extractTeacherSubjects = (
  teacher: Partial<User> | null | undefined,
  fallbackSubjects: string[] = []
): string[] => {
  if (!teacher) return fallbackSubjects.length ? [fallbackSubjects[0]] : ['Componente Curricular'];
  const combined: string[] = [];

  if (Array.isArray(teacher.subjects)) {
    teacher.subjects.forEach((s) => {
      const clean = String(s || '').trim();
      if (clean && !combined.some((x) => sameText(x, clean))) combined.push(clean);
    });
  }

  if (teacher.subject) {
    String(teacher.subject)
      .split(/[,;|/]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((clean) => {
        if (!combined.some((x) => sameText(x, clean))) combined.push(clean);
      });
  }

  if (combined.length > 0) return combined;
  return fallbackSubjects.length ? [fallbackSubjects[0]] : ['Componente Curricular'];
};

export const extractTeacherClasses = (teacher: Partial<User> | null | undefined): string[] => {
  if (!teacher) return [];
  const combined: string[] = [];

  if (Array.isArray(teacher.classes)) {
    teacher.classes.forEach((c) => {
      const clean = String(c || '').trim();
      if (clean && !combined.some((x) => sameClassGroup(x, clean))) combined.push(clean);
    });
  } else if (typeof teacher.classes === 'string' && String(teacher.classes).trim()) {
    String(teacher.classes)
      .split(/[,;|/]+/)
      .map((c) => c.trim())
      .filter(Boolean)
      .forEach((clean) => {
        if (!combined.some((x) => sameClassGroup(x, clean))) combined.push(clean);
      });
  }

  return combined;
};

export const collectAllClassNames = (
  classesList: Array<SchoolClass | string> = [],
  teachersList: User[] = [],
  reportsList: PreCouncilReport[] = [],
  studentsList: Student[] = []
): string[] => {
  const unique: string[] = [];
  const pushUnique = (raw?: string) => {
    const clean = String(raw || '').trim();
    if (clean && !unique.some((x) => sameClassGroup(x, clean))) {
      unique.push(clean);
    }
  };

  classesList.forEach((c) => pushUnique(typeof c === 'string' ? c : c?.name));
  teachersList.forEach((t) => extractTeacherClasses(t).forEach(pushUnique));
  reportsList.forEach((r) => pushUnique(r?.classGroup));
  studentsList.forEach((s) => pushUnique(s?.classGroup));

  return unique.sort((a, b) => a.localeCompare(b, 'pt-BR'));
};

export const isStudentTransferred = (student?: Student | null): boolean => {
  if (!student) return false;
  const statusStr = String(student.status || '').toLowerCase();
  const notesStr = String(student.notes || '').toLowerCase();
  return statusStr === 'transferido' || notesStr.includes('transfer');
};

export const SEED_SUBJECTS: string[] = [
  'Arte',
  'Biologia',
  'Ciências',
  'Educação Física',
  'Ensino Religioso',
  'Filosofia',
  'Física',
  'Geografia',
  'História',
  'Língua Inglesa',
  'Língua Portuguesa',
  'Matemática',
  'Projeto de Vida',
  'Química',
  'Sociologia',
];

export const EVALUATION_DIMENSIONS: EvaluationDimension[] = [
  {
    id: 'aprendizagem',
    name: 'Assimilação e Aprendizagem',
    description: 'Nível geral de compreensão dos conteúdos e habilidades.',
  },
  {
    id: 'participacao',
    name: 'Participação e Engajamento',
    description: 'Interesse, questionamentos e envolvimento nas aulas.',
  },
  {
    id: 'disciplina',
    name: 'Disciplina e Postura em Sala',
    description: 'Respeito às normas de convivência e atenção.',
  },
  {
    id: 'tarefas',
    name: 'Comprometimento com Tarefas',
    description: 'Pontualidade e capricho na entrega de atividades.',
  },
  {
    id: 'frequencia',
    name: 'Assiduidade e Pontualidade',
    description: 'Frequência regular às aulas e horários escolares.',
  },
  {
    id: 'convivencia',
    name: 'Relacionamento Interpessoal',
    description: 'Cooperação e respeito mútuo entre colegas e docentes.',
  },
];

export const SEED_USERS: User[] = [
  {
    id: 'dir-1',
    name: 'Diretora',
    username: 'Diretora',
    email: 'direcao@freigraciano.pr.gov.br',
    password: '123',
    role: 'diretora',
    subject: '',
    subjects: [],
    classes: [],
  },
  {
    id: 'prof-1',
    name: 'Ana Paula Ferreira',
    username: 'Ana Paula Ferreira',
    email: 'ana.ferreira@escola.gov.br',
    password: '123',
    role: 'professor',
    subject: 'Língua Portuguesa, Projeto de Vida',
    subjects: ['Língua Portuguesa', 'Projeto de Vida'],
    classes: ['6º Ano A', '7º Ano A'],
  },
  {
    id: 'prof-2',
    name: 'Carlos Eduardo Souza',
    username: 'Carlos Eduardo Souza',
    email: 'carlos.souza@escola.gov.br',
    password: '123',
    role: 'professor',
    subject: 'Matemática, Física',
    subjects: ['Matemática', 'Física'],
    classes: ['6º Ano A', '8º Ano A'],
  },
];

export const SEED_CLASSES: SchoolClass[] = [
  { id: 'cls-1', name: '6º Ano A', grade: '6º Ano EF', shift: 'Matutino', year: 2026, room: 'Sala 01' },
  { id: 'cls-2', name: '7º Ano A', grade: '7º Ano EF', shift: 'Matutino', year: 2026, room: 'Sala 02' },
  { id: 'cls-3', name: '8º Ano A', grade: '8º Ano EF', shift: 'Vespertino', year: 2026, room: 'Sala 03' },
];

export const SEED_SECTIONS: QuestionSection[] = [
  { id: 'sec-1', title: '1. PANORAMA DA TURMA', order: 1 },
  { id: 'sec-2', title: '2. APRENDIZAGEM E FREQUÊNCIA', order: 2 },
  { id: 'sec-3', title: '3. DESTAQUES E SITUAÇÕES QUE MERECEM ATENÇÃO', order: 3 },
  { id: 'sec-4', title: '4. ENCAMINHAMENTOS', order: 4 },
  { id: 'sec-5', title: '5. SÍNTESE DO PROFESSOR', order: 5 },
  { id: 'sec-6', title: '6. Alunos abaixo da média 6.0 e estratégias de recuperação:', order: 6 },
];

export const SEED_QUESTIONS: Question[] = [
  {
    id: 'q-1',
    sectionId: 'sec-1',
    prompt: 'Como você avalia o desenvolvimento geral da turma em relação à aprendizagem?',
    placeholder: 'Ex: A turma demonstra bom ritmo nas explicações iniciais, porém apresenta heterogeneidade na consolidação dos conceitos...',
    required: true,
    order: 1,
  },
  {
    id: 'q-2',
    sectionId: 'sec-1',
    prompt: 'Como está a participação, o envolvimento e a postura dos estudantes nas aulas?',
    placeholder: 'Ex: Boa participação oral nos debates coletivos, com momentos de dispersão no final do período vespertino...',
    required: true,
    order: 2,
  },
  {
    id: 'q-3',
    sectionId: 'sec-2',
    prompt: 'Quais habilidades/conteúdos apresentam maior dificuldade para a turma?',
    placeholder: 'Ex: Interpretação de problemas contextualizados e operações com frações/geometria plana...',
    required: true,
    order: 1,
  },
  {
    id: 'q-4',
    sectionId: 'sec-2',
    prompt: 'Há estudantes com baixa frequência ou que necessitam de acompanhamento mais próximo? Quais e por quê?',
    placeholder: 'Ex: Aluno Marcos Vinicius (faltas frequentes às terças-feiras); Aluna Júlia (dificuldade motora/leitura)...',
    required: true,
    order: 2,
  },
  {
    id: 'q-5',
    sectionId: 'sec-3',
    prompt: 'Estudantes que apresentam dificuldades significativas ou necessitam de intervenção/encaminhamento:',
    placeholder: 'Ex: Rafael Costa (necessita reforço pedagógico urgente em leitura/interpretação), Matheus Lima (questão de convivência em equipe)...',
    required: true,
    order: 1,
  },
  {
    id: 'q-6',
    sectionId: 'sec-3',
    prompt: 'Problemas de comportamentos que merecem atenção:',
    placeholder: 'Ex: Palavrões, brigas, discussões, falta de respeito etc..',
    required: true,
    order: 2,
  },
  {
    id: 'q-7',
    sectionId: 'sec-4',
    prompt: 'Quais estratégias já foram realizadas e quais ações você sugere para o próximo período?',
    placeholder: 'Ex: Realizada monitoria entre pares e listas graduadas de exercícios. Sugiro oficinas práticas no contraturno...',
    required: true,
    order: 1,
  },
  {
    id: 'q-8',
    sectionId: 'sec-5',
    prompt: 'Deixe aqui uma observação geral sobre a turma que considere relevante para o Conselho de Classe:',
    placeholder: 'Ex: Turma com alto potencial cognitivo que responde muito bem a projetos práticos. Se mantido o alinhamento com a equipe pedagógica, teremos avanços significativos...',
    required: true,
    order: 1,
  },
  {
    id: 'q-9',
    sectionId: 'sec-6',
    prompt: 'Quem são os alunos abaixo da média:',
    placeholder: 'Cite os nomes dos alunos.',
    required: true,
    order: 1,
  },
  {
    id: 'q-10',
    sectionId: 'sec-6',
    prompt: 'Quais recursos, estratégias e intervenções pedagógicas foram utilizadas para minimizar ou sanar as dificuldades de aprendizagem dos estudantes abaixo da média:',
    placeholder: 'Ex: O que foi feito, como foi feito, quais encaminhamentos e instrumentos pedagógicos...',
    required: true,
    order: 2,
  },
];

export const SEED_STUDENTS: Student[] = [
  { id: 'std-1', name: 'Beatriz Silva Lima', rollNumber: '01', classGroup: '6º Ano A', status: 'ativo', notes: 'Excelente participação' },
  { id: 'std-2', name: 'Carlos Miguel Albuquerque', rollNumber: '02', classGroup: '6º Ano A', status: 'ativo', notes: '' },
  { id: 'std-3', name: 'Daniela Santos Ferreira', rollNumber: '03', classGroup: '6º Ano A', status: 'atencao', notes: 'Necessita apoio em leitura' },
];

export const DIRECTOR_NOTICES_STORAGE_KEY = 'pre_conselho_director_notices';
export const NOTICE_READS_STORAGE_KEY = 'pre_conselho_notice_reads';
export const EVENT_DEADLINES_STORAGE_KEY = 'pre_conselho_event_deadlines';
export const TEACHER_REMINDERS_STORAGE_KEY = 'pre_conselho_teacher_reminders';
export const REMINDER_SCHEDULES_STORAGE_KEY = 'pre_conselho_reminder_schedules';
export const MEETING_SCHEDULES_STORAGE_KEY = 'pre_conselho_meeting_schedules';

export const SEED_NOTICES: DirectorNotice[] = [
  {
    id: 'notice-welcome-1',
    title: 'Prazo e Orientações para o Pré-Conselho de Classe',
    message:
      'Prezados professores, lembrem-se de revisar as fichas liberadas e registrar os encaminhamentos pedagógicos dos estudantes antes do encerramento do prazo trimestral.',
    authorName: 'Direção Escolar',
    createdAt: '2026-11-20T11:00:00.000Z',
    pinned: true,
    important: true,
  },
  {
    id: 'notice-info-2',
    title: 'Exportação das Fichas Finalizadas',
    message:
      'Após o envio da ficha à Direção, você pode baixar ou compartilhar o documento oficial em PDF diretamente pela tela inicial.',
    authorName: 'Direção Escolar',
    createdAt: '2026-11-19T14:30:00.000Z',
    pinned: false,
    important: false,
  },
];

export const formatNoticeDate = (isoDate?: string): string => {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
};

export const formatDeadlineDate = (isoDate?: string): string => {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
};

export const toDatetimeLocalValue = (isoDate?: string): string => {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

export interface DeadlineCountdown {
  expired: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  urgency: 'expired' | 'urgent' | 'warning' | 'normal';
}

export const getDeadlineCountdown = (
  deadlineIso: string,
  nowMs: number = Date.now()
): DeadlineCountdown | null => {
  const targetMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(targetMs)) return null;

  const diffMs = targetMs - nowMs;
  const expired = diffMs <= 0;
  const absMs = Math.abs(diffMs);

  const totalSeconds = Math.floor(absMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let urgency: DeadlineCountdown['urgency'] = 'normal';
  if (expired) {
    urgency = 'expired';
  } else if (diffMs < 24 * 3600 * 1000) {
    urgency = 'urgent';
  } else if (diffMs < 72 * 3600 * 1000) {
    urgency = 'warning';
  }

  return {
    expired,
    totalMs: diffMs,
    days,
    hours,
    minutes,
    seconds,
    urgency,
  };
};
