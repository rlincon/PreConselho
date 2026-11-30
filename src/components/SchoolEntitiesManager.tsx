import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import * as XLSX from 'xlsx';
import { Check, Download, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type { ParsedTeacherImport, SchoolClass, Student, User } from '../types';
import {
  CURRENT_YEAR,
  SCHOOL_YEARS,
  collectAllClassNames,
  extractTeacherClasses,
  extractTeacherSubjects,
  isStudentTransferred,
  sameClassGroup,
  sameText,
} from '../data/constants';
import { ConfirmDialog } from './ConfirmDialog';

interface SchoolEntitiesManagerProps {
  tab: 'teachers' | 'subjects' | 'classes' | 'students';
  teachers: User[];
  classes: SchoolClass[];
  students: Student[];
  subjects: string[];
  onAddSubject: (subjectName: string) => Promise<void> | void;
  onDeleteSubject: (subjectName: string) => Promise<void> | void;
  onAddTeacher: (teacher: User) => Promise<void> | void;
  onUpdateTeacher: (teacher: User) => Promise<void> | void;
  onUpsertMultipleTeachers: (
    parsed: ParsedTeacherImport[]
  ) => Promise<{ createdCount: number; updatedCount: number }>;
  onDeleteTeacher: (id: string) => Promise<void> | void;
  onAddClass: (cls: SchoolClass) => Promise<void> | void;
  onDeleteClass: (id: string) => Promise<void> | void;
  onAddStudent: (student: Student) => Promise<void> | void;
  onUpdateStudent: (student: Student) => Promise<void> | void;
  onAddMultipleStudents: (students: Student[]) => Promise<void> | void;
  onDeleteStudent: (id: string) => Promise<void> | void;
  onDeleteStudentsByClass: (classGroup: string) => Promise<void> | void;
}

export function SchoolEntitiesManager({
  tab,
  teachers,
  classes,
  students,
  subjects,
  onAddSubject,
  onDeleteSubject,
  onAddTeacher,
  onUpdateTeacher,
  onUpsertMultipleTeachers,
  onDeleteTeacher,
  onAddClass,
  onDeleteClass,
  onAddStudent,
  onUpdateStudent,
  onAddMultipleStudents,
  onDeleteStudent,
  onDeleteStudentsByClass,
}: SchoolEntitiesManagerProps) {
  const allConsolidatedClasses = collectAllClassNames(classes, teachers, [], students);

  const [name, setName] = useState('');
  const [extra1, setExtra1] = useState(subjects[0] || '');
  const [extra2, setExtra2] = useState(allConsolidatedClasses[0] || '6º Ano A');
  const [classYear, setClassYear] = useState<number>(CURRENT_YEAR);
  const [teacherPassword, setTeacherPassword] = useState('123');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    subjects[0] ? [subjects[0]] : []
  );
  const [selectedClasses, setSelectedClasses] = useState<string[]>([
    allConsolidatedClasses[0] || '6º Ano A',
  ]);
  const [studentNotes, setStudentNotes] = useState('');
  const [studentStatusSelect, setStudentStatusSelect] = useState<'ativo' | 'transferido'>('ativo');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');
  const [teacherSubjectFilter, setTeacherSubjectFilter] = useState('all');
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [classStudentsToClear, setClassStudentsToClear] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setEditingTeacherId(null);
    setEditingStudentId(null);
    setName('');
    setTeacherPassword('123');
    setClassYear(CURRENT_YEAR);
    setExtra1(tab === 'teachers' ? subjects[0] || '' : '');
    const defaultCls = allConsolidatedClasses[0] || '6º Ano A';
    setExtra2(tab === 'classes' ? 'Matutino' : defaultCls);
    setStudentNotes('');
    setStudentStatusSelect('ativo');
    setStudentClassFilter('all');
    setStudentSearchQuery('');
    setTeacherSearchQuery('');
    setTeacherSubjectFilter('all');
    setSelectedSubjects(subjects[0] ? [subjects[0]] : []);
    setSelectedClasses(defaultCls ? [defaultCls] : []);
  }, [tab]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 5000);
  };

  const startEditTeacher = (teacher: User) => {
    setEditingTeacherId(teacher.id);
    setName(teacher.name);
    const list = extractTeacherSubjects(teacher, subjects);
    setSelectedSubjects(list);
    setTeacherPassword(teacher.password || '123');
    setSelectedClasses(extractTeacherClasses(teacher));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const cancelEditTeacher = () => {
    setEditingTeacherId(null);
    setName('');
    setSelectedSubjects(subjects[0] ? [subjects[0]] : []);
    setTeacherPassword('123');
    setSelectedClasses(allConsolidatedClasses[0] ? [allConsolidatedClasses[0]] : []);
  };

  const startEditStudent = (student: Student) => {
    setEditingStudentId(student.id);
    setName(student.name);
    setExtra1(student.rollNumber || '');
    setExtra2(student.classGroup || allConsolidatedClasses[0] || '6º Ano A');
    const transferred = isStudentTransferred(student);
    setStudentStatusSelect(transferred ? 'transferido' : 'ativo');
    setStudentNotes(student.notes || '');
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const cancelEditStudent = () => {
    setEditingStudentId(null);
    setName('');
    setExtra1('');
    setStudentNotes('');
    setStudentStatusSelect('ativo');
  };

  const handleQuickToggleTransferred = async (student: Student) => {
    const currentlyTransferred = isStudentTransferred(student);
    const nextTransferred = !currentlyTransferred;
    const cleanedNotes = String(student.notes || '')
      .replace(/•?\s*transferido/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    const updated: Student = {
      ...student,
      status: nextTransferred ? 'transferido' : 'ativo',
      notes: nextTransferred
        ? cleanedNotes
          ? `${cleanedNotes} • Transferido`
          : 'Transferido'
        : cleanedNotes,
    };
    await onUpdateStudent(updated);
    notify(
      nextTransferred
        ? `${student.name} marcado(a) como transferido(a).`
        : `${student.name} reativado(a) como ativo(a).`
    );
  };

  const handleCreateOrUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (tab === 'subjects') {
      const cleanSubj = name.trim();
      if (subjects.some((s) => sameText(s, cleanSubj))) {
        notify(`A matéria "${cleanSubj}" já está cadastrada.`);
        return;
      }
      await onAddSubject(cleanSubj);
      notify(`Matéria "${cleanSubj}" cadastrada com sucesso.`);
      setName('');
    } else if (tab === 'teachers') {
      const finalSubjects =
        selectedSubjects.length > 0
          ? selectedSubjects
          : [subjects[0] || 'Componente Curricular'];
      const subjectSummary = finalSubjects.join(', ');

      if (editingTeacherId) {
        const existing = teachers.find((t) => t.id === editingTeacherId);
        if (existing) {
          await onUpdateTeacher({
            ...existing,
            name: name.trim(),
            username: name.trim(),
            subject: subjectSummary,
            subjects: finalSubjects,
            password: teacherPassword.trim() || '123',
            classes: selectedClasses,
          });
          notify(
            `Dados de ${name.trim()} atualizados (${finalSubjects.length} matéria(s) e turmas salvas).`
          );
        }
        cancelEditTeacher();
      } else {
        await onAddTeacher({
          id: `prof-${Date.now()}`,
          name: name.trim(),
          username: name.trim(),
          email: `${name.trim().toLowerCase().replace(/\s+/g, '.')}@escola.gov.br`,
          password: teacherPassword.trim() || '123',
          role: 'professor',
          subject: subjectSummary,
          subjects: finalSubjects,
          classes: selectedClasses,
        });
        notify(`Professor(a) ${name.trim()} cadastrado(a) com ${finalSubjects.length} matéria(s).`);
        setName('');
        setTeacherPassword('123');
      }
    } else if (tab === 'classes') {
      await onAddClass({
        id: `cls-${Date.now()}`,
        name: name.trim(),
        grade: extra1 || name.trim(),
        shift: extra2 || 'Matutino',
        year: Number(classYear) || CURRENT_YEAR,
        room: '',
      });
      notify(`Turma "${name.trim()}" (${classYear}) cadastrada.`);
      setName('');
    } else if (tab === 'students') {
      const cleanNotes = studentNotes.trim();
      const targetCls = (extra2 || allConsolidatedClasses[0] || '6º Ano A').trim();
      const isTransferred =
        studentStatusSelect === 'transferido' || cleanNotes.toLowerCase().includes('transfer');
      const finalNotes = isTransferred
        ? cleanNotes.toLowerCase().includes('transfer')
          ? cleanNotes
          : cleanNotes
          ? `${cleanNotes} • Transferido`
          : 'Transferido'
        : cleanNotes;

      if (editingStudentId) {
        const existing = students.find((s) => s.id === editingStudentId);
        if (existing) {
          await onUpdateStudent({
            ...existing,
            name: name.trim(),
            rollNumber: extra1 ? extra1.trim().padStart(2, '0') : '',
            classGroup: targetCls,
            status: isTransferred ? 'transferido' : 'ativo',
            notes: finalNotes,
          });
          notify(`Cadastro de "${name.trim()}" atualizado com sucesso.`);
        }
        cancelEditStudent();
      } else {
        await onAddStudent({
          id: `std-${Date.now()}`,
          name: name.trim(),
          rollNumber: extra1 ? extra1.trim().padStart(2, '0') : '',
          classGroup: targetCls,
          status: isTransferred ? 'transferido' : 'ativo',
          notes: finalNotes,
        });
        setStudentClassFilter(targetCls);
        notify(`Estudante "${name.trim()}" cadastrado(a) na turma ${targetCls}.`);
        setName('');
        setExtra1('');
        setStudentNotes('');
        setStudentStatusSelect('ativo');
      }
    }
  };

  const handleDownloadTeacherTemplate = () => {
    const sampleData = [
      ['Nome', 'Senha', 'Matérias', 'Turmas'],
      ['Luis Fernando', '123', 'Língua Inglesa, Projeto de Vida', '6º Ano A, 7º Ano A, 8º Ano A, 9º Ano A'],
      ['Robson Serpe', '123', 'Matemática, Física', '8º Ano A, 9º Ano A'],
      ['Maria Clara Mendes', '123', 'Língua Portuguesa, Arte', '6º Ano A, 7º Ano A'],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sampleData);
    ws['!cols'] = [{ wch: 28 }, { wch: 12 }, { wch: 36 }, { wch: 38 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Professores');
    XLSX.writeFile(wb, 'Modelo_Importacao_Professores.xlsx');
  };

  const handleTeacherExcelImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const resultBuf = evt.target?.result;
        if (!resultBuf || !(resultBuf instanceof ArrayBuffer)) return;
        const data = new Uint8Array(resultBuf);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

        let startIdx = 0;
        if (rows.length > 0) {
          const firstRowText = rows[0]
            .map((c) => String(c || '').trim().toLowerCase())
            .join(' ');
          if (
            firstRowText.includes('nome') ||
            firstRowText.includes('professor') ||
            firstRowText.includes('materia') ||
            firstRowText.includes('matéria') ||
            firstRowText.includes('turma')
          ) {
            startIdx = 1;
          }
        }

        const groupedMap = new Map<string, ParsedTeacherImport>();

        for (let i = startIdx; i < rows.length; i += 1) {
          const row = rows[i] || [];
          const rawName = String(row[0] ?? '').trim();
          if (!rawName) continue;

          const rawPass = String(row[1] ?? '').trim() || '123';
          const rawSubjectsCol = String(row[2] ?? '').trim();
          const rawClassesCol = String(row[3] ?? '').trim();

          const key = rawName.toLowerCase();
          if (!groupedMap.has(key)) {
            groupedMap.set(key, {
              name: rawName,
              password: rawPass,
              subjects: [],
              classes: [],
            });
          }
          const entry = groupedMap.get(key)!;
          if (rawPass && rawPass !== '123') entry.password = rawPass;

          const extractItems = (text: string) =>
            text
              .split(/[,;|]+/)
              .map((item) => item.trim())
              .filter(Boolean);

          extractItems(rawSubjectsCol).forEach((item) => {
            if (item.includes(':')) {
              const [clsPart, subjPart] = item.split(':').map((p) => p.trim());
              if (clsPart && !entry.classes.some((x) => sameClassGroup(x, clsPart))) {
                entry.classes.push(clsPart);
              }
              if (subjPart && !entry.subjects.some((x) => sameText(x, subjPart))) {
                entry.subjects.push(subjPart);
              }
            } else if (!entry.subjects.some((x) => sameText(x, item))) {
              entry.subjects.push(item);
            }
          });

          extractItems(rawClassesCol).forEach((item) => {
            if (item.includes(':')) {
              const [clsPart, subjPart] = item.split(':').map((p) => p.trim());
              if (clsPart && !entry.classes.some((x) => sameClassGroup(x, clsPart))) {
                entry.classes.push(clsPart);
              }
              if (subjPart && !entry.subjects.some((x) => sameText(x, subjPart))) {
                entry.subjects.push(subjPart);
              }
            } else if (!entry.classes.some((x) => sameClassGroup(x, item))) {
              entry.classes.push(item);
            }
          });
        }

        const parsedList = Array.from(groupedMap.values());
        if (parsedList.length === 0) {
          notify(
            'Nenhum professor válido encontrado. Colunas esperadas: Nome | Senha | Matérias | Turmas.'
          );
          return;
        }

        const res = await onUpsertMultipleTeachers(parsedList);
        notify(
          `Importação concluída: ${res.createdCount} professor(es) novo(s) e ${res.updatedCount} atualizado(s).`
        );
      } catch (err) {
        console.error('Erro ao ler planilha de professores:', err);
        notify('Não foi possível ler o arquivo. Salve como .xlsx ou .csv e tente novamente.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownloadStudentTemplate = () => {
    const sampleData = [
      ['Número', 'Nome', 'Observação'],
      ['01', 'Ana Clara Oliveira', ''],
      ['02', 'Bruno Henrique Santos', ''],
      ['03', 'Camila Ferreira Lima', 'Transferido'],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sampleData);
    ws['!cols'] = [{ wch: 10 }, { wch: 36 }, { wch: 28 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Alunos');
    XLSX.writeFile(wb, 'Modelo_Importacao_Alunos.xlsx');
  };

  const handleStudentExcelImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetClass = (extra2 || allConsolidatedClasses[0] || '6º Ano A').trim();
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const resultBuf = evt.target?.result;
        if (!resultBuf || !(resultBuf instanceof ArrayBuffer)) return;
        const data = new Uint8Array(resultBuf);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

        const list: Student[] = [];
        let startIdx = 0;

        if (rows.length > 0) {
          const firstRowText = rows[0]
            .map((c) => String(c || '').trim().toLowerCase())
            .join(' ');
          if (
            firstRowText.includes('nome') ||
            firstRowText.includes('numero') ||
            firstRowText.includes('número') ||
            firstRowText.includes('nº')
          ) {
            startIdx = 1;
          }
        }

        for (let i = startIdx; i < rows.length; i += 1) {
          const row = rows[i] || [];
          const col0 = String(row[0] ?? '').trim();
          const col1 = String(row[1] ?? '').trim();
          const col2 = String(row[2] ?? '').trim();

          let rollNumber = '';
          let studentName = '';
          let notes = '';

          if (col1 && (/^\d+$/.test(col0) || col0 === '')) {
            rollNumber = col0
              ? col0.padStart(2, '0')
              : String(list.length + 1).padStart(2, '0');
            studentName = col1;
            notes = col2;
          } else if (col0 && !/^\d+$/.test(col0)) {
            rollNumber = String(list.length + 1).padStart(2, '0');
            studentName = col0;
            notes = col1;
          }

          if (studentName) {
            const isTransferred = notes.toLowerCase().includes('transfer');
            list.push({
              id: `std-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
              name: studentName,
              rollNumber,
              classGroup: targetClass,
              status: isTransferred ? 'transferido' : 'ativo',
              notes,
            });
          }
        }

        if (list.length > 0) {
          await onAddMultipleStudents(list);
          setStudentClassFilter(targetClass);
          notify(`${list.length} aluno(s) importado(s) para a turma ${targetClass}.`);
        } else {
          notify('Nenhum aluno válido encontrado. Colunas esperadas: Número | Nome | Observação.');
        }
      } catch (err) {
        console.error('Erro ao ler planilha de alunos:', err);
        notify('Não foi possível ler o arquivo. Salve como .xlsx ou .csv e tente novamente.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const normalizeSearchText = (value: string) =>
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const allTeacherFilterSubjects: string[] = [];
  [...subjects, ...teachers.flatMap((t) => extractTeacherSubjects(t, []))].forEach((s) => {
    const clean = String(s || '').trim();
    if (clean && !allTeacherFilterSubjects.some((x) => sameText(x, clean))) {
      allTeacherFilterSubjects.push(clean);
    }
  });
  allTeacherFilterSubjects.sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const teacherCountBySubject = new Map<string, number>();
  allTeacherFilterSubjects.forEach((subj) => {
    const count = teachers.filter((t) =>
      extractTeacherSubjects(t, []).some((ts) => sameText(ts, subj))
    ).length;
    teacherCountBySubject.set(subj, count);
  });

  const activeTeacherSubjects = allTeacherFilterSubjects.filter(
    (subj) => (teacherCountBySubject.get(subj) || 0) > 0
  );

  const normalizedTeacherQuery = normalizeSearchText(teacherSearchQuery);
  const hasTeacherFilterActive = Boolean(normalizedTeacherQuery || teacherSubjectFilter !== 'all');

  const visibleTeachers = teachers
    .filter((t) => {
      const subjList = extractTeacherSubjects(t, []);
      if (
        teacherSubjectFilter !== 'all' &&
        !subjList.some((subj) => sameText(subj, teacherSubjectFilter))
      ) {
        return false;
      }
      if (!normalizedTeacherQuery) return true;
      const nameMatch = normalizeSearchText(t.name).includes(normalizedTeacherQuery);
      const subjectMatch =
        subjList.some((subj) => normalizeSearchText(subj).includes(normalizedTeacherQuery)) ||
        normalizeSearchText(t.subject || '').includes(normalizedTeacherQuery);
      const classMatch = extractTeacherClasses(t).some((cls) =>
        normalizeSearchText(cls).includes(normalizedTeacherQuery)
      );
      return nameMatch || subjectMatch || classMatch;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const normalizedStudentQuery = normalizeSearchText(studentSearchQuery);
  const normalizedNumericQuery = normalizedStudentQuery.replace(/^0+(?=\d)/, '');

  const studentsInSelectedClass = students.filter(
    (s) => studentClassFilter === 'all' || sameClassGroup(s.classGroup, studentClassFilter)
  );

  const visibleStudents = studentsInSelectedClass
    .filter((s) => {
      if (!normalizedStudentQuery) return true;
      const nameMatch = normalizeSearchText(s.name).includes(normalizedStudentQuery);
      const rawRoll = normalizeSearchText(s.rollNumber);
      const unpaddedRoll = rawRoll.replace(/^0+(?=\d)/, '');
      const rollMatch =
        rawRoll.includes(normalizedStudentQuery) ||
        (normalizedNumericQuery.length > 0 && unpaddedRoll === normalizedNumericQuery);
      return nameMatch || rollMatch;
    })
    .sort(
      (a, b) =>
        (a.classGroup || '').localeCompare(b.classGroup || '') ||
        (a.rollNumber || '').localeCompare(b.rollNumber || '')
    );

  const isEditingAny = Boolean(editingTeacherId || editingStudentId);
  const allTeacherFormSubjects = Array.from(new Set([...subjects, ...selectedSubjects]));
  const allTeacherFormClasses = Array.from(
    new Set([...allConsolidatedClasses, ...selectedClasses])
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const pageTitle =
    tab === 'subjects'
      ? 'Matérias e Componentes Curriculares'
      : tab === 'teachers'
      ? editingTeacherId
        ? 'Editar Professor'
        : 'Corpo Docente e Importação'
      : tab === 'classes'
      ? 'Turmas e Turnos'
      : editingStudentId
      ? 'Editar Cadastro do Estudante'
      : 'Estudantes por Turma (Excel)';

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-slate-900">{pageTitle}</h2>
          <p className="text-sm text-slate-600 mt-1">
            {tab === 'subjects' && 'Gerencie os componentes curriculares disponíveis para atribuição docente.'}
            {tab === 'teachers' && 'Cadastre professores individualmente ou importe a equipe completa por planilha Excel.'}
            {tab === 'classes' && 'Cadastre as turmas por ano letivo e turno de funcionamento.'}
            {tab === 'students' && 'Cadastre ou importe listas de chamada por turma e controle transferências.'}
          </p>
        </div>

        {editingTeacherId && (
          <button
            type="button"
            onClick={cancelEditTeacher}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Cancelar Edição
          </button>
        )}
        {editingStudentId && (
          <button
            type="button"
            onClick={cancelEditStudent}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Cancelar Edição
          </button>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm flex items-center gap-2.5">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="font-medium">{feedback}</span>
        </div>
      )}

      {/* Creation / Edit Panel */}
      <div
        ref={formRef}
        className={`bg-white p-6 rounded-xl border ${
          isEditingAny ? 'border-red-400 shadow-sm' : 'border-slate-200'
        }`}
      >
        <form
          onSubmit={handleCreateOrUpdate}
          className={`grid grid-cols-1 ${
            tab === 'classes' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
          } gap-4 items-end`}
        >
          <div className={tab === 'subjects' ? 'sm:col-span-2' : ''}>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {tab === 'subjects'
                ? 'Nome da Matéria / Disciplina *'
                : tab === 'teachers'
                ? 'Nome do Professor *'
                : tab === 'classes'
                ? 'Nome da Turma (Ex: 6º Ano B) *'
                : 'Nome do Estudante *'}
            </label>
            <input
              required
              placeholder={
                tab === 'subjects' ? 'Ex: Educação Financeira, Robótica...' : ''
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-red-800 outline-none"
            />
          </div>

          {tab === 'teachers' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Senha de Acesso *
              </label>
              <input
                type="text"
                required
                value={teacherPassword}
                onChange={(e) => setTeacherPassword(e.target.value)}
                placeholder="Ex: 123"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-red-800 outline-none"
              />
            </div>
          )}

          {tab === 'classes' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Turno</label>
                <select
                  value={extra2}
                  onChange={(e) => setExtra2(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-red-800"
                >
                  <option value="Matutino">Matutino</option>
                  <option value="Vespertino">Vespertino</option>
                  <option value="Noturno">Noturno</option>
                  <option value="Integral">Integral</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Ano Letivo
                </label>
                <select
                  value={classYear}
                  onChange={(e) => setClassYear(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 outline-none focus:border-red-800"
                >
                  {SCHOOL_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {tab === 'students' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Número (Chamada)
                </label>
                <input
                  type="text"
                  placeholder="Ex: 01"
                  value={extra1}
                  onChange={(e) => setExtra1(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:bg-white focus:border-red-800 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Turma *
                </label>
                <select
                  value={extra2}
                  onChange={(e) => {
                    setExtra2(e.target.value);
                    if (!editingStudentId) {
                      setStudentClassFilter(e.target.value);
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-red-800"
                >
                  {allConsolidatedClasses.map((clsName) => (
                    <option key={clsName} value={clsName}>
                      {clsName}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-800 hover:bg-red-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>
              {(tab === 'teachers' && editingTeacherId) || (tab === 'students' && editingStudentId)
                ? 'Salvar Alterações'
                : 'Cadastrar'}
            </span>
          </button>
        </form>

        {/* Teacher Multi-Select & Excel Import */}
        {tab === 'teachers' && (
          <div className="mt-6 pt-5 border-t border-slate-200 space-y-5">
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Matérias / Disciplinas ministradas pelo professor:
              </p>
              <div className="flex flex-wrap gap-2">
                {allTeacherFormSubjects.map((subj) => {
                  const isChecked = selectedSubjects.some((x) => sameText(x, subj));
                  return (
                    <label
                      key={subj}
                      className={`text-xs inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-[#0F2A22] border-[#0F2A22] text-white font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        className="sr-only"
                        onChange={() =>
                          setSelectedSubjects((prev) =>
                            prev.some((x) => sameText(x, subj))
                              ? prev.filter((x) => !sameText(x, subj))
                              : [...prev, subj]
                          )
                        }
                      />
                      <span>{subj}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Turmas do docente:</p>
              <div className="flex flex-wrap gap-2">
                {allTeacherFormClasses.map((clsName) => {
                  const isChecked = selectedClasses.some((x) => sameClassGroup(x, clsName));
                  return (
                    <label
                      key={clsName}
                      className={`text-xs inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-red-800 border-red-800 text-white font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        className="sr-only"
                        onChange={() =>
                          setSelectedClasses((prev) =>
                            prev.some((x) => sameClassGroup(x, clsName))
                              ? prev.filter((x) => !sameClassGroup(x, clsName))
                              : [...prev, clsName]
                          )
                        }
                      />
                      <span>{clsName}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {!editingTeacherId && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Importação em Lote via Excel (.xlsx, .xls ou .csv)
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Colunas: <strong>Nome</strong> · <strong>Senha</strong> · <strong>Matérias</strong> · <strong>Turmas</strong> (múltiplos itens separados por vírgula).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadTeacherTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Modelo</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar Planilha</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleTeacherExcelImport}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Student Status & Excel Import */}
        {tab === 'students' && (
          <div className="mt-5 pt-5 border-t border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Situação da Matrícula *
                </label>
                <select
                  value={studentStatusSelect}
                  onChange={(e) => {
                    const val = e.target.value as 'ativo' | 'transferido';
                    setStudentStatusSelect(val);
                    if (
                      val === 'transferido' &&
                      !studentNotes.toLowerCase().includes('transfer')
                    ) {
                      setStudentNotes(
                        studentNotes ? `${studentNotes} • Transferido` : 'Transferido'
                      );
                    } else if (val === 'ativo') {
                      setStudentNotes((prev) =>
                        prev.replace(/•?\s*transferido/gi, '').trim()
                      );
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-red-800"
                >
                  <option value="ativo">Ativo (Em curso)</option>
                  <option value="transferido">Transferido (Sem avaliação)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Observação (Opcional — ex: Transferido, Remanejado)
                </label>
                <input
                  type="text"
                  placeholder="Deixe em branco para aluno ativo ou digite: Transferido"
                  value={studentNotes}
                  onChange={(e) => {
                    const txt = e.target.value;
                    setStudentNotes(txt);
                    if (txt.toLowerCase().includes('transfer')) {
                      setStudentStatusSelect('transferido');
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-red-800 outline-none"
                />
              </div>
            </div>

            {!editingStudentId && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Importar Turma via Excel (.xlsx, .xls ou .csv)
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Colunas: <strong>Número</strong> · <strong>Nome</strong> · <strong>Observação</strong>. Destino atual:{' '}
                    <strong className="text-red-800">{extra2 || allConsolidatedClasses[0]}</strong>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadStudentTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Modelo</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar p/ {extra2 || allConsolidatedClasses[0]}</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleStudentExcelImport}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Entity List Table / Ledger */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {tab === 'subjects' && (
          <div className="divide-y divide-slate-100">
            {subjects.map((subj) => {
              const profCount = teachers.filter((t) =>
                extractTeacherSubjects(t, subjects).some((ts) => sameText(ts, subj))
              ).length;
              return (
                <div
                  key={subj}
                  className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{subj}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Vinculada a {profCount} {profCount === 1 ? 'professor' : 'professores'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSubject(subj)}
                    className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="Excluir matéria"
                    aria-label={`Excluir ${subj}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'teachers' && (
          <>
            <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <span className="text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  Professores Cadastrados ({visibleTeachers.length}
                  {hasTeacherFilterActive ? ` de ${teachers.length}` : ''})
                </span>

                <div className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
                  <div className="relative flex-1 sm:flex-initial sm:w-72 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={teacherSearchQuery}
                      onChange={(e) => setTeacherSearchQuery(e.target.value)}
                      placeholder="Buscar por nome, matéria ou turma..."
                      aria-label="Buscar professor por nome, matéria ou turma"
                      className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-8 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-800 focus:ring-2 focus:ring-red-800/15"
                    />
                    {teacherSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setTeacherSearchQuery('')}
                        aria-label="Limpar busca"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={teacherSubjectFilter}
                    onChange={(e) => setTeacherSubjectFilter(e.target.value)}
                    aria-label="Filtrar professores por matéria"
                    className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-red-800"
                  >
                    <option value="all">Todas as Matérias ({teachers.length})</option>
                    {allTeacherFilterSubjects.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj} ({teacherCountBySubject.get(subj) || 0})
                      </option>
                    ))}
                  </select>

                  {hasTeacherFilterActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherSearchQuery('');
                        setTeacherSubjectFilter('all');
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              </div>

              {activeTeacherSubjects.length > 0 && (
                <div
                  className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70"
                  role="group"
                  aria-label="Atalhos de filtro por matéria"
                >
                  <button
                    type="button"
                    onClick={() => setTeacherSubjectFilter('all')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      teacherSubjectFilter === 'all'
                        ? 'bg-[#0F2A22] border-[#0F2A22] text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    Todas ({teachers.length})
                  </button>
                  {activeTeacherSubjects.map((subj) => {
                    const isSelected = sameText(teacherSubjectFilter, subj);
                    const count = teacherCountBySubject.get(subj) || 0;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() =>
                          setTeacherSubjectFilter(isSelected ? 'all' : subj)
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer tabular-nums ${
                          isSelected
                            ? 'bg-red-800 border-red-800 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {subj} ({count})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {visibleTeachers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 space-y-2">
                <p>
                  {hasTeacherFilterActive
                    ? 'Nenhum professor encontrado com os filtros aplicados.'
                    : 'Nenhum professor cadastrado.'}
                </p>
                {hasTeacherFilterActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherSearchQuery('');
                      setTeacherSubjectFilter('all');
                    }}
                    className="text-xs font-semibold text-red-800 hover:underline cursor-pointer"
                  >
                    Limpar busca e filtro de matéria
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleTeachers.map((t) => {
                  const subjList = extractTeacherSubjects(t, []);
                  const clsList = extractTeacherClasses(t);
                  return (
                    <div
                      key={t.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                        <p className="text-xs text-slate-600">
                          Matérias: <span className="font-medium text-slate-800">{subjList.join(', ') || 'Nenhuma'}</span>
                        </p>
                        <p className="text-xs text-slate-500">
                          Turmas: <span className="font-medium text-slate-700">{clsList.join(', ') || 'Nenhuma'}</span> · Senha:{' '}
                          <span className="font-mono text-slate-700">{t.password}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditTeacher(t)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTeacher(t.id)}
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Excluir professor"
                          aria-label={`Excluir ${t.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'classes' && (
          <div className="divide-y divide-slate-100">
            {classes.map((c) => {
              const stdCount = students.filter((s) => sameClassGroup(s.classGroup, c.name)).length;
              return (
                <div
                  key={c.id}
                  className="px-5 py-4 flex items-center justify-between hover:bg-slate-50/70 transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Ano Letivo {c.year || CURRENT_YEAR} · Turno {c.shift} · {stdCount}{' '}
                      {stdCount === 1 ? 'estudante' : 'estudantes'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteClass(c.id)}
                    className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="Excluir turma"
                    aria-label={`Excluir turma ${c.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'students' && (
          <>
            <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                Estudantes Cadastrados ({visibleStudents.length}
                {normalizedStudentQuery ? ` de ${studentsInSelectedClass.length}` : ''})
              </span>

              <div className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
                <div className="relative flex-1 sm:flex-initial sm:w-64 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={studentSearchQuery}
                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                    placeholder="Buscar por nome ou nº da chamada..."
                    aria-label="Buscar estudante por nome ou número da chamada"
                    className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-8 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-red-800 focus:ring-2 focus:ring-red-800/15"
                  />
                  {studentSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setStudentSearchQuery('')}
                      aria-label="Limpar busca"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  value={studentClassFilter}
                  onChange={(e) => {
                    setStudentClassFilter(e.target.value);
                    if (e.target.value !== 'all') {
                      setExtra2(e.target.value);
                    }
                  }}
                  className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-red-800"
                >
                  <option value="all">Todas as Turmas</option>
                  {allConsolidatedClasses.map((clsName) => (
                    <option key={clsName} value={clsName}>
                      {clsName} ({students.filter((s) => sameClassGroup(s.classGroup, clsName)).length})
                    </option>
                  ))}
                </select>

                {studentClassFilter !== 'all' && studentsInSelectedClass.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setClassStudentsToClear(studentClassFilter)}
                    className="px-3 py-1.5 text-red-700 hover:bg-red-50 border border-red-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Limpar Turma {studentClassFilter}
                  </button>
                )}
              </div>
            </div>

            {visibleStudents.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 space-y-2">
                <p>
                  {normalizedStudentQuery
                    ? `Nenhum estudante encontrado para "${studentSearchQuery.trim()}".`
                    : 'Nenhum estudante cadastrado nesta seleção.'}
                </p>
                {normalizedStudentQuery && (
                  <button
                    type="button"
                    onClick={() => setStudentSearchQuery('')}
                    className="text-xs font-semibold text-red-800 hover:underline cursor-pointer"
                  >
                    Limpar busca
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleStudents.map((s) => {
                  const transferred = isStudentTransferred(s);
                  return (
                    <div
                      key={s.id}
                      className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        transferred ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm">
                          {s.rollNumber && (
                            <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                              Nº {s.rollNumber}
                            </span>
                          )}
                          <span
                            className={`font-semibold ${
                              transferred ? 'text-slate-400 line-through' : 'text-slate-900'
                            }`}
                          >
                            {s.name}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-medium text-slate-700">{s.classGroup}</span>
                          {transferred ? (
                            <span className="text-red-700 font-semibold">
                              {' '}
                              · {s.notes || 'Transferido'}
                            </span>
                          ) : (
                            s.notes && <span className="text-amber-700"> · {s.notes}</span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickToggleTransferred(s)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                            transferred
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                              : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {transferred ? 'Reativar Ativo' : 'Marcar Transferido'}
                        </button>

                        <button
                          type="button"
                          onClick={() => startEditStudent(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteStudent(s.id)}
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                          title="Excluir aluno"
                          aria-label={`Excluir ${s.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(classStudentsToClear)}
        title="Limpar Lista de Alunos da Turma"
        message={`Deseja remover apenas os alunos cadastrados na turma "${classStudentsToClear}" para importar uma nova planilha? As demais turmas e os relatórios já salvos não serão afetados.`}
        confirmText="Sim, Limpar Turma"
        onConfirm={async () => {
          if (classStudentsToClear) {
            await onDeleteStudentsByClass(classStudentsToClear);
            notify(`Lista de alunos da turma ${classStudentsToClear} limpa com sucesso.`);
            setClassStudentsToClear(null);
          }
        }}
        onCancel={() => setClassStudentsToClear(null)}
      />
    </div>
  );
}
