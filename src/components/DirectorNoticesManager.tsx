import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  GraduationCap,
  Megaphone,
  Pencil,
  Pin,
  Save,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { DirectorNotice, PreCouncilReport, SchoolClass, User } from '../types';
import {
  collectAllClassNames,
  extractTeacherClasses,
  formatNoticeDate,
  sameClassGroup,
} from '../data/constants';

interface DirectorNoticesManagerProps {
  notices: DirectorNotice[];
  authorName: string;
  classes: SchoolClass[];
  teachers: User[];
  reports: PreCouncilReport[];
  onPublishNotice: (notice: {
    title: string;
    message: string;
    pinned: boolean;
    important: boolean;
    targetClasses?: string[];
  }) => Promise<void> | void;
  onUpdateNotice: (notice: {
    id: string;
    title: string;
    message: string;
    pinned: boolean;
    important: boolean;
    targetClasses?: string[];
  }) => Promise<void> | void;
  onTogglePinNotice: (id: string) => Promise<void> | void;
  onToggleImportantNotice: (id: string) => Promise<void> | void;
  onDeleteNotice: (id: string) => Promise<void> | void;
}

export function DirectorNoticesManager({
  notices,
  authorName,
  classes,
  teachers,
  reports,
  onPublishNotice,
  onUpdateNotice,
  onTogglePinNotice,
  onToggleImportantNotice,
  onDeleteNotice,
}: DirectorNoticesManagerProps) {
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [pinned, setPinned] = useState(false);
  const [important, setImportant] = useState(false);
  const [audienceMode, setAudienceMode] = useState<'all' | 'classes'>('all');
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [listFilter, setListFilter] = useState<'all' | 'general' | 'exclusive'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement | null>(null);

  const allClassNames = useMemo(
    () => collectAllClassNames(classes, teachers, reports, []),
    [classes, teachers, reports]
  );

  // Map each teacher to all classes they teach (profile + released reports)
  const teacherClassMap = useMemo(() => {
    const map = new Map<string, string[]>();
    teachers.forEach((t) => {
      const fromProfile = extractTeacherClasses(t);
      const fromReports = reports
        .filter((r) => r.teacherId === t.id)
        .map((r) => String(r.classGroup || '').trim())
        .filter(Boolean);
      const merged: string[] = [];
      [...fromProfile, ...fromReports].forEach((cls) => {
        if (!merged.some((existing) => sameClassGroup(existing, cls))) {
          merged.push(cls);
        }
      });
      map.set(t.id, merged);
    });
    return map;
  }, [teachers, reports]);

  const targetedTeachers = useMemo(() => {
    if (audienceMode === 'all') return teachers;
    if (selectedClasses.length === 0) return [];
    return teachers.filter((t) => {
      const tClasses = teacherClassMap.get(t.id) || [];
      return selectedClasses.some((targetCls) =>
        tClasses.some((cls) => sameClassGroup(cls, targetCls))
      );
    });
  }, [audienceMode, selectedClasses, teachers, teacherClassMap]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 5000);
  };

  const resetForm = () => {
    setEditingNoticeId(null);
    setTitle('');
    setMessage('');
    setPinned(false);
    setImportant(false);
    setAudienceMode('all');
    setSelectedClasses([]);
  };

  const toggleClassSelection = (className: string) => {
    setSelectedClasses((prev) =>
      prev.some((c) => sameClassGroup(c, className))
        ? prev.filter((c) => !sameClassGroup(c, className))
        : [...prev, className]
    );
  };

  const startEditNotice = (notice: DirectorNotice) => {
    setEditingNoticeId(notice.id);
    setTitle(notice.title || '');
    setMessage(notice.message || '');
    setPinned(Boolean(notice.pinned));
    setImportant(Boolean(notice.important));
    if (notice.targetClasses && notice.targetClasses.length > 0) {
      setAudienceMode('classes');
      setSelectedClasses(notice.targetClasses);
    } else {
      setAudienceMode('all');
      setSelectedClasses([]);
    }
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const isTargetInvalid = audienceMode === 'classes' && selectedClasses.length === 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage || isTargetInvalid) return;

    const targetClasses = audienceMode === 'classes' ? selectedClasses : undefined;
    const targetSummary =
      targetClasses && targetClasses.length > 0
        ? `exclusivamente para os professores de ${targetClasses.join(', ')}`
        : 'para todos os professores';

    if (editingNoticeId) {
      await onUpdateNotice({
        id: editingNoticeId,
        title: title.trim(),
        message: cleanMessage,
        pinned,
        important,
        targetClasses,
      });
      resetForm();
      notify(
        `Comunicado atualizado com sucesso (${targetSummary}). Os destinatários verão o pop-up com a nova versão.`
      );
    } else {
      await onPublishNotice({
        title: title.trim(),
        message: cleanMessage,
        pinned,
        important,
        targetClasses,
      });
      resetForm();
      notify(
        `Comunicado publicado ${targetSummary}. Os professores destinatários verão o aviso em pop-up ao acessar o sistema.`
      );
    }
  };

  const sortedNotices = useMemo(() => {
    const filtered = notices.filter((n) => {
      const isExclusive = Boolean(n.targetClasses && n.targetClasses.length > 0);
      if (listFilter === 'exclusive') return isExclusive;
      if (listFilter === 'general') return !isExclusive;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const aPriority = (a.important ? 2 : 0) + (a.pinned ? 1 : 0);
      const bPriority = (b.important ? 2 : 0) + (b.pinned ? 1 : 0);
      if (aPriority !== bPriority) return bPriority - aPriority;
      return String(b.updatedAt || b.createdAt || '').localeCompare(
        String(a.updatedAt || a.createdAt || '')
      );
    });
  }, [notices, listFilter]);

  const exclusiveCount = notices.filter(
    (n) => Boolean(n.targetClasses && n.targetClasses.length > 0)
  ).length;
  const generalCount = notices.length - exclusiveCount;

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            {editingNoticeId ? 'Editar Comunicado da Direção' : 'Avisos da Direção'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Envie comunicados gerais ou <strong>exclusivos para turmas específicas</strong> — somente professores que lecionam nas turmas escolhidas receberão o aviso. Comunicados marcados como{' '}
            <strong>Importante</strong> ou <strong>Fixado</strong> continuam aparecendo em{' '}
            <strong>pop-up</strong> a cada acesso até a Direção retirar a prioridade.
          </p>
        </div>

        {editingNoticeId && (
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancelar Edição</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm flex items-center gap-2.5">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="font-medium">{feedback}</span>
        </div>
      )}

      {/* Compose / Edit Notice Card */}
      <div
        ref={formRef}
        className={`bg-white p-6 rounded-xl border transition-colors ${
          editingNoticeId ? 'border-red-400 shadow-sm ring-1 ring-red-800/10' : 'border-slate-200'
        }`}
      >
        {editingNoticeId && (
          <div className="mb-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-red-800">
              Editando comunicado existente — ao salvar, o pop-up será exibido novamente aos professores destinatários para confirmação.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Audience Targeting Selector */}
          <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="block text-xs font-semibold text-slate-800">
                  Destinatários do Comunicado
                </span>
                <p className="text-xs text-slate-500 mt-0.5">
                  Escolha se o aviso vai para toda a escola ou apenas para professores de turmas selecionadas.
                </p>
              </div>

              <div
                role="group"
                aria-label="Destinatários do comunicado"
                className="inline-flex p-1 bg-slate-200/70 rounded-lg border border-slate-200 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setAudienceMode('all')}
                  aria-pressed={audienceMode === 'all'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    audienceMode === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Todos os Professores</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAudienceMode('classes')}
                  aria-pressed={audienceMode === 'classes'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    audienceMode === 'classes'
                      ? 'bg-[#0F2A22] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Turmas Específicas</span>
                </button>
              </div>
            </div>

            {audienceMode === 'classes' && (
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    Selecione uma ou mais turmas ({selectedClasses.length} selecionada
                    {selectedClasses.length === 1 ? '' : 's'})
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedClasses(allClassNames)}
                      className="font-semibold text-[#0F2A22] hover:underline cursor-pointer"
                    >
                      Selecionar todas
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedClasses([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                {allClassNames.length === 0 ? (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Nenhuma turma cadastrada no momento. Cadastre turmas na aba Turmas para enviar avisos exclusivos.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {allClassNames.map((clsName) => {
                      const isSelected = selectedClasses.some((c) => sameClassGroup(c, clsName));
                      const classTeacherCount = teachers.filter((t) =>
                        (teacherClassMap.get(t.id) || []).some((tc) => sameClassGroup(tc, clsName))
                      ).length;

                      return (
                        <button
                          key={clsName}
                          type="button"
                          onClick={() => toggleClassSelection(clsName)}
                          aria-pressed={isSelected}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                            isSelected
                              ? 'bg-[#0F2A22] border-[#0F2A22] text-white shadow-xs'
                              : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                          }`}
                        >
                          <GraduationCap
                            className={`w-3.5 h-3.5 ${
                              isSelected ? 'text-amber-200' : 'text-slate-400'
                            }`}
                          />
                          <span>{clsName}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              isSelected ? 'text-emerald-200' : 'text-slate-400'
                            }`}
                          >
                            ({classTeacherCount})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedClasses.length === 0 ? (
                  <p className="text-xs font-medium text-red-800">
                    Selecione pelo menos uma turma para direcionar este aviso exclusivo.
                  </p>
                ) : (
                  <div className="text-xs bg-white border border-emerald-200/90 rounded-lg px-3.5 py-2.5 text-slate-700 space-y-1">
                    <p className="font-semibold text-[#0F2A22] tabular-nums">
                      Alcance exclusivo: {targetedTeachers.length}{' '}
                      {targetedTeachers.length === 1
                        ? 'professor vinculado'
                        : 'professores vinculados'}{' '}
                      ({selectedClasses.join(', ')})
                    </p>
                    {targetedTeachers.length > 0 ? (
                      <p className="text-slate-600 leading-relaxed">
                        Destinatários:{' '}
                        {targetedTeachers
                          .slice(0, 8)
                          .map((t) => t.name)
                          .join(', ')}
                        {targetedTeachers.length > 8
                          ? ` e mais ${targetedTeachers.length - 8}`
                          : ''}
                        . Professores de outras turmas não visualizarão este comunicado.
                      </p>
                    ) : (
                      <p className="text-amber-800">
                        Ainda não há professores vinculados a esta seleção. O aviso ficará disponível automaticamente assim que docentes forem atribuídos à(s) turma(s).
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
            <div className="lg:col-span-2">
              <label
                htmlFor="notice-title"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Assunto / Título (Opcional)
              </label>
              <input
                id="notice-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  audienceMode === 'classes' && selectedClasses.length > 0
                    ? `Ex: Atenção às faltas — ${selectedClasses[0]}`
                    : 'Ex: Prazo de entrega das fichas do 3º Trimestre'
                }
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-red-800 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:justify-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-900 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={important}
                  onChange={(e) => setImportant(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 accent-red-800 cursor-pointer"
                />
                <span>Marcar como importante</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 accent-[#0F2A22] cursor-pointer"
                />
                <span>Fixar no topo</span>
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="notice-message"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Mensagem do Comunicado *
            </label>
            <textarea
              id="notice-message"
              required
              rows={3}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                audienceMode === 'classes' && selectedClasses.length > 0
                  ? `Ex: Todos os professores do ${selectedClasses[0]}, fiquem atentos às faltas da estudante...`
                  : 'Escreva o aviso rápido para a equipe docente...'
              }
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-red-800 outline-none resize-y"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Será exibido em nome de <strong className="text-slate-700">{authorName}</strong>{' '}
              {audienceMode === 'classes' && selectedClasses.length > 0 ? (
                <>
                  apenas para docentes de{' '}
                  <strong className="text-[#0F2A22]">{selectedClasses.join(', ')}</strong>.
                </>
              ) : (
                'para todos os docentes.'
              )}
            </p>
            <div className="flex items-center gap-2">
              {editingNoticeId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={!message.trim() || isTargetInvalid}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-800 hover:bg-red-900 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {editingNoticeId ? <Save className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                <span>
                  {editingNoticeId
                    ? 'Salvar Alterações'
                    : audienceMode === 'classes' && selectedClasses.length > 0
                    ? `Publicar para ${selectedClasses.length} Turma${selectedClasses.length === 1 ? '' : 's'}`
                    : 'Publicar Aviso'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Published Notices List */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 tabular-nums">
            <Megaphone className="w-4 h-4 text-red-800" />
            <span>Comunicados Publicados ({sortedNotices.length})</span>
          </span>

          <div
            role="group"
            aria-label="Filtrar comunicados por público"
            className="inline-flex p-0.5 bg-slate-200/70 rounded-lg border border-slate-200 gap-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setListFilter('all')}
              className={`px-2.5 py-1 font-semibold rounded-md transition-colors cursor-pointer tabular-nums ${
                listFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({notices.length})
            </button>
            <button
              type="button"
              onClick={() => setListFilter('exclusive')}
              className={`px-2.5 py-1 font-semibold rounded-md transition-colors cursor-pointer tabular-nums ${
                listFilter === 'exclusive'
                  ? 'bg-[#0F2A22] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Por Turma ({exclusiveCount})
            </button>
            <button
              type="button"
              onClick={() => setListFilter('general')}
              className={`px-2.5 py-1 font-semibold rounded-md transition-colors cursor-pointer tabular-nums ${
                listFilter === 'general'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gerais ({generalCount})
            </button>
          </div>
        </div>

        {sortedNotices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {notices.length === 0
              ? 'Nenhum aviso publicado no momento. Utilize o formulário acima para enviar um comunicado rápido aos professores.'
              : 'Nenhum comunicado encontrado neste filtro.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedNotices.map((notice) => {
              const isHighlighted = Boolean(notice.important || notice.pinned);
              const isExclusive = Boolean(notice.targetClasses && notice.targetClasses.length > 0);
              const isBeingEdited = editingNoticeId === notice.id;
              return (
                <div
                  key={notice.id}
                  className={`px-5 py-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4 transition-colors ${
                    isBeingEdited
                      ? 'bg-red-50/60 border-l-4 border-l-red-800'
                      : isHighlighted
                      ? 'bg-amber-50/35 hover:bg-amber-50/55 border-l-3 border-l-red-800'
                      : isExclusive
                      ? 'bg-emerald-50/20 hover:bg-emerald-50/40 border-l-3 border-l-[#0F2A22]'
                      : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                      {notice.important && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-800 uppercase tracking-wide">
                          <AlertTriangle className="w-3 h-3" />
                          Importante
                        </span>
                      )}
                      {notice.pinned && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 uppercase tracking-wide">
                          <Pin className="w-3 h-3" />
                          Fixado
                        </span>
                      )}
                      {isExclusive ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#0F2A22] px-2 py-0.5 rounded-md">
                          <GraduationCap className="w-3 h-3 text-amber-200" />
                          <span>Exclusivo: {notice.targetClasses!.join(', ')}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          <Users className="w-3 h-3 text-slate-500" />
                          <span>Todos os Professores</span>
                        </span>
                      )}
                      {notice.title && (
                        <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {notice.message}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {notice.authorName}
                      {notice.createdAt ? ` · Criado em ${formatNoticeDate(notice.createdAt)}` : ''}
                      {notice.updatedAt ? (
                        <span className="text-red-800 font-medium">
                          {' '}
                          · Atualizado em {formatNoticeDate(notice.updatedAt)}
                        </span>
                      ) : null}
                      {isHighlighted ? (
                        <span className="text-amber-800 font-semibold">
                          {' '}
                          · Pop-up recorrente ativo até remover prioridade
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditNotice(notice)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      title="Editar título, texto, turmas ou destaque do comunicado"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleImportantNotice(notice.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        notice.important
                          ? 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                      title={
                        notice.important
                          ? 'Remover marcação de importante'
                          : 'Marcar como importante'
                      }
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{notice.important ? 'Importante' : 'Marcar Importante'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onTogglePinNotice(notice.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        notice.pinned
                          ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                      title={notice.pinned ? 'Desafixar aviso' : 'Fixar no topo'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                      <span>{notice.pinned ? 'Fixado' : 'Fixar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        if (editingNoticeId === notice.id) resetForm();
                        await onDeleteNotice(notice.id);
                        notify('Comunicado removido.');
                      }}
                      className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Excluir comunicado"
                      aria-label="Excluir comunicado"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
