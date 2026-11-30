import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, FolderPlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Question, QuestionSection } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface QuestionManagementProps {
  questions: Question[];
  sections: QuestionSection[];
  onAddQuestion: (q: Question) => Promise<void> | void;
  onUpdateQuestion: (q: Question) => Promise<void> | void;
  onDeleteQuestion: (id: string) => Promise<void> | void;
  onAddSection: (title: string) => Promise<void> | void;
  onDeleteSection: (id: string) => Promise<void> | void;
}

export function QuestionManagement({
  questions,
  sections,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onAddSection,
  onDeleteSection,
}: QuestionManagementProps) {
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [showAddSection, setShowAddSection] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [questionToDelete, setQuestionToDelete] = useState<Question | null>(null);
  const [sectionToDelete, setSectionToDelete] = useState<QuestionSection | null>(null);

  const [targetSectionId, setTargetSectionId] = useState(sections[0]?.id || 'sec-1');
  const [promptText, setPromptText] = useState('');
  const [placeholderText, setPlaceholderText] = useState('');
  const [isRequired, setIsRequired] = useState(true);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (sections.length > 0 && !sections.some((s) => s.id === targetSectionId)) {
      setTargetSectionId(sections[0].id);
    }
  }, [sections, targetSectionId]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const resetQuestionForm = () => {
    setPromptText('');
    setPlaceholderText('');
    setIsRequired(true);
    setEditingQuestionId(null);
    setShowAddQuestion(false);
  };

  const scrollToForm = () => {
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleEditClick = (q: Question) => {
    setTargetSectionId(q.sectionId);
    setPromptText(q.prompt);
    setPlaceholderText(q.placeholder || '');
    setIsRequired(q.required);
    setEditingQuestionId(q.id);
    setShowAddQuestion(true);
    setShowAddSection(false);
    scrollToForm();
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) return;

    if (editingQuestionId) {
      const existing = questions.find((q) => q.id === editingQuestionId);
      if (existing) {
        await onUpdateQuestion({
          ...existing,
          sectionId: targetSectionId,
          prompt: promptText.trim(),
          placeholder: placeholderText.trim(),
          required: isRequired,
        });
        notify('Pergunta atualizada com sucesso.');
      }
    } else {
      const secQuestions = questions.filter((q) => q.sectionId === targetSectionId);
      await onAddQuestion({
        id: `q-${Date.now()}`,
        sectionId: targetSectionId,
        prompt: promptText.trim(),
        placeholder: placeholderText.trim(),
        required: isRequired,
        order: secQuestions.length + 1,
      });
      notify('Nova pergunta cadastrada no questionário oficial.');
    }
    resetQuestionForm();
  };

  const handleCreateSection = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    await onAddSection(newSectionTitle.trim());
    notify(`Nova seção "${newSectionTitle.trim()}" criada.`);
    setNewSectionTitle('');
    setShowAddSection(false);
  };

  const sortedSections = [...sections].sort((a, b) => a.order - b.order);
  const questionsInSectionToDelete = sectionToDelete
    ? questions.filter((q) => q.sectionId === sectionToDelete.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Perguntas da Ficha de Pré-Conselho
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Organize as seções e gerencie o roteiro oficial que os docentes preencherão antes de cada Conselho de Classe.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowAddSection((prev) => !prev);
              setShowAddQuestion(false);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 text-slate-500" />
            <span>Nova Seção</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetQuestionForm();
              setShowAddQuestion(true);
              setShowAddSection(false);
              scrollToForm();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-800 hover:bg-red-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Pergunta</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm flex items-center gap-2.5">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="font-medium">{feedback}</span>
        </div>
      )}

      {showAddSection && (
        <form
          onSubmit={handleCreateSection}
          className="bg-white rounded-xl border border-slate-300 p-5 flex flex-col sm:flex-row items-end gap-3"
        >
          <div className="flex-1 w-full">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Título da Nova Seção do Questionário *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: 7. PROJETOS INTERDISCIPLINARES E CONVIVÊNCIA"
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-red-800 focus:ring-2 focus:ring-red-800/15 outline-none"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddSection(false)}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 text-sm font-semibold text-white bg-red-800 hover:bg-red-900 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Criar Seção
            </button>
          </div>
        </form>
      )}

      {showAddQuestion && (
        <div ref={formRef} className="bg-white rounded-xl border border-red-300 p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200">
            <h3 className="font-serif text-lg font-bold text-slate-900">
              {editingQuestionId ? 'Editar Pergunta Oficial' : 'Cadastrar Nova Pergunta na Ficha'}
            </h3>
            <button
              type="button"
              onClick={resetQuestionForm}
              aria-label="Fechar formulário"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveQuestion} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Seção de Destino *
              </label>
              <select
                value={targetSectionId}
                onChange={(e) => setTargetSectionId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 font-medium focus:bg-white focus:border-red-800 outline-none"
              >
                {sortedSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Enunciado da Pergunta *
              </label>
              <textarea
                rows={3}
                required
                placeholder="Ex: Como foi a participação e pontualidade da turma na entrega das tarefas?"
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg p-3.5 text-sm text-slate-900 focus:bg-white focus:border-red-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Texto de Orientação / Exemplo para o Professor (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Cite exemplos concretos de postura ou atividades realizadas..."
                value={placeholderText}
                onChange={(e) => setPlaceholderText(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-red-800 outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={isRequired}
                onChange={(e) => setIsRequired(e.target.checked)}
                className="w-4 h-4 rounded accent-red-800"
              />
              <span className="text-sm font-medium text-slate-700">
                Resposta obrigatória para envio da ficha
              </span>
            </label>

            <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={resetQuestionForm}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-red-800 hover:bg-red-900 rounded-lg cursor-pointer"
              >
                {editingQuestionId ? 'Salvar Edição' : 'Salvar Pergunta'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-5">
        {sortedSections.map((sec) => {
          const secQuestions = questions
            .filter((q) => q.sectionId === sec.id)
            .sort((a, b) => a.order - b.order);

          return (
            <section
              key={sec.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <h3 className="font-serif text-sm font-bold text-slate-900">
                    {sec.title}
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    · {secQuestions.length} {secQuestions.length === 1 ? 'pergunta' : 'perguntas'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetSectionId(sec.id);
                      setEditingQuestionId(null);
                      setPromptText('');
                      setPlaceholderText('');
                      setShowAddQuestion(true);
                      scrollToForm();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar pergunta</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSectionToDelete(sec)}
                    className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="Excluir seção"
                    aria-label={`Excluir seção ${sec.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {secQuestions.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">
                    Nenhuma pergunta cadastrada nesta seção ainda.
                  </div>
                ) : (
                  secQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="px-5 py-4 hover:bg-slate-50/60 flex items-start justify-between gap-4 transition-colors"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums pt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {q.prompt}
                            {q.required && (
                              <span className="text-red-700 ml-1" title="Obrigatória">
                                *
                              </span>
                            )}
                          </p>
                          {q.placeholder && (
                            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                              Orientação: {q.placeholder}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditClick(q)}
                          className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Editar pergunta"
                          aria-label="Editar pergunta"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuestionToDelete(q)}
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Excluir pergunta"
                          aria-label="Excluir pergunta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={Boolean(questionToDelete)}
        title="Excluir Pergunta"
        message="Deseja realmente remover esta questão do questionário oficial de pré-conselho?"
        confirmText="Sim, Excluir"
        onConfirm={async () => {
          if (questionToDelete) {
            await onDeleteQuestion(questionToDelete.id);
            setQuestionToDelete(null);
          }
        }}
        onCancel={() => setQuestionToDelete(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(sectionToDelete)}
        title="Excluir Seção"
        message={
          questionsInSectionToDelete.length > 0
            ? `A seção "${sectionToDelete?.title}" possui ${questionsInSectionToDelete.length} pergunta(s) que também serão removidas. Deseja continuar?`
            : `Deseja realmente excluir a seção "${sectionToDelete?.title}"?`
        }
        confirmText="Sim, Excluir Seção"
        onConfirm={async () => {
          if (sectionToDelete) {
            await onDeleteSection(sectionToDelete.id);
            setSectionToDelete(null);
          }
        }}
        onCancel={() => setSectionToDelete(null)}
      />
    </div>
  );
}
