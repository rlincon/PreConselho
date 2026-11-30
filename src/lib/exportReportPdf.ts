import { jsPDF } from 'jspdf';
import type {
  PreCouncilReport,
  Question,
  QuestionSection,
  Student,
} from '../types';
import {
  EVALUATION_DIMENSIONS,
  isStudentTransferred,
  normalizeEventLabel,
  sameClassGroup,
} from '../data/constants';

export interface ExportReportPdfParams {
  report: PreCouncilReport;
  questions: Question[];
  sections: QuestionSection[];
  students: Student[];
}

const formatConceptLabel = (rating?: string): string => {
  if (rating === 'otimo') return 'ÓTIMO';
  if (rating === 'bom') return 'BOM';
  if (rating === 'regular') return 'REGULAR';
  if (rating === 'ruim') return 'RUIM';
  return rating ? rating.toUpperCase() : '';
};

const getConceptRgb = (rating?: string): [number, number, number] => {
  if (rating === 'otimo') return [6, 95, 70];
  if (rating === 'bom') return [29, 78, 216];
  if (rating === 'regular') return [180, 83, 9];
  if (rating === 'ruim') return [159, 18, 57];
  return [51, 65, 85];
};

const formatStatusLabel = (status: PreCouncilReport['status']): string => {
  if (status === 'visto') return 'Homologado pela Direção';
  if (status === 'enviado') return 'Enviado à Direção';
  if (status === 'rascunho') return 'Rascunho';
  return 'Pendente';
};

const sanitizePdfText = (input?: string): string =>
  String(input || '')
    .replace(/\r\n/g, '\n')
    .replace(/[•▪◦]/g, '·')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/\u00A0/g, ' ');

export const buildReportPdfBaseName = (report: PreCouncilReport): string => {
  const eventDisplay = normalizeEventLabel(report.trimester);
  const clean = (str: string) =>
    String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');

  return `Pre_Conselho_${clean(eventDisplay)}_${clean(report.classGroup)}_${clean(
    report.component
  )}_${clean(report.teacherName)}`;
};

export const generateReportPdfDocument = ({
  report,
  questions,
  sections,
  students,
}: ExportReportPdfParams): { doc: jsPDF; fileName: string } => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 16;

  const eventDisplay = normalizeEventLabel(report.trimester);
  const sortedSections = [...sections].sort((a, b) => a.order - b.order);

  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = margin;
    }
  };

  // =========================================================================
  // 1. OFFICIAL INSTITUTIONAL HEADER BOX
  // =========================================================================
  const headerStartY = y;
  doc.setFillColor(15, 42, 34); // #0F2A22
  doc.rect(margin, y, contentWidth, 2.2, 'F');
  y += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const schoolLines = doc.splitTextToSize(
    sanitizePdfText(report.schoolName).toUpperCase(),
    contentWidth - 10
  );
  doc.text(schoolLines, pageWidth / 2, y, { align: 'center' });
  y += schoolLines.length * 4.6;

  if (report.schoolSubtitle) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(report.schoolSubtitle).toUpperCase(), pageWidth / 2, y, {
      align: 'center',
    });
    y += 4;
  }

  // Short divider rule
  doc.setDrawColor(15, 42, 34);
  doc.setLineWidth(0.5);
  doc.line(pageWidth / 2 - 18, y, pageWidth / 2 + 18, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(report.title).toUpperCase(), pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  // Metadata separator
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(margin + 4, y, margin + contentWidth - 4, y);
  y += 4.8;

  const leftColX = margin + 4;
  const rightColX = margin + contentWidth / 2 + 2;
  const colTextWidth = contentWidth / 2 - 8;

  const drawMetaPair = (
    x: number,
    currY: number,
    label: string,
    value: string
  ): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    const labelText = `${label}: `;
    const labelW = doc.getTextWidth(labelText);
    doc.text(labelText, x, currY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const valLines = doc.splitTextToSize(sanitizePdfText(value || '-'), Math.max(20, colTextWidth - labelW));
    doc.text(valLines, x + labelW, currY);
    return valLines.length * 4;
  };

  const row1H = Math.max(
    drawMetaPair(leftColX, y, 'Componente', report.component),
    drawMetaPair(
      rightColX,
      y,
      'Evento / Data',
      `${eventDisplay}${report.date ? ` (${report.date})` : ''}`
    )
  );
  y += row1H + 1.2;

  const row2H = Math.max(
    drawMetaPair(leftColX, y, 'Professor(a)', report.teacherName),
    drawMetaPair(rightColX, y, 'Turma', report.classGroup)
  );
  y += row2H + 1.2;

  const row3H = drawMetaPair(leftColX, y, 'Situação', formatStatusLabel(report.status));
  y += row3H + 2.5;

  // Outer header border
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.45);
  doc.rect(margin, headerStartY, contentWidth, y - headerStartY);
  y += 6;

  // Helper to draw section title bar
  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.rect(margin, y, contentWidth, 7.2, 'FD');

    doc.setFillColor(15, 42, 34);
    doc.rect(margin, y, 2.2, 7.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 42, 34);
    doc.text(sanitizePdfText(title).toUpperCase(), margin + 5, y + 4.9);
    y += 10.2;
  };

  // =========================================================================
  // 2. CONCEPTUAL RATINGS SUMMARY (CLASS DIMENSIONS)
  // =========================================================================
  const ratedDimensions = EVALUATION_DIMENSIONS.filter(
    (d) => Boolean(report.dimensionRatings?.[d.id])
  );

  if (ratedDimensions.length > 0) {
    drawSectionHeading('Avaliação Conceitual da Turma');

    const gap = 3;
    const cardW = (contentWidth - gap) / 2;
    const cardH = 8.2;

    for (let i = 0; i < ratedDimensions.length; i += 2) {
      ensureSpace(cardH + 2.5);
      const pair = ratedDimensions.slice(i, i + 2);
      pair.forEach((dim, colIdx) => {
        const cardX = margin + colIdx * (cardW + gap);
        const val = report.dimensionRatings[dim.id];
        const concept = formatConceptLabel(val);
        const [r, g, b] = getConceptRgb(val);

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.roundedRect(cardX, y, cardW, cardH, 1.2, 1.2, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);
        doc.text(sanitizePdfText(dim.name), cardX + 3, y + 5.2);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(r, g, b);
        doc.text(concept, cardX + cardW - 3, y + 5.2, { align: 'right' });
      });
      y += cardH + 2.2;
    }
    y += 3.5;
  }

  // =========================================================================
  // 3. ESSAY SECTIONS & ANSWERS
  // =========================================================================
  sortedSections.forEach((sec) => {
    const secQs = questions
      .filter((q) => q.sectionId === sec.id)
      .sort((a, b) => a.order - b.order);
    if (secQs.length === 0) return;

    drawSectionHeading(sec.title);

    secQs.forEach((q, idx) => {
      const promptText = `${idx + 1}. ${sanitizePdfText(q.prompt)}`;
      const promptLines = doc.splitTextToSize(promptText, contentWidth - 2);

      const rawAnswer = report.answers?.[q.id]?.trim();
      const hasAnswer = Boolean(rawAnswer);
      const answerText = hasAnswer ? sanitizePdfText(rawAnswer) : 'Sem registro.';

      doc.setFont('helvetica', hasAnswer ? 'normal' : 'italic');
      doc.setFontSize(8.5);
      const answerLines: string[] = doc.splitTextToSize(answerText, contentWidth - 6);

      const lineHeight = 4.2;
      const promptBlockH = promptLines.length * 4 + 1.8;

      // Ensure at least prompt + first 2 lines fit before starting a question
      ensureSpace(promptBlockH + Math.min(answerLines.length, 3) * lineHeight + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(15, 23, 42);
      doc.text(promptLines, margin, y);
      y += promptBlockH;

      // Render answer lines in paginated boxes if an answer spans pages
      let lineIdx = 0;
      while (lineIdx < answerLines.length) {
        const availableMm = bottomLimit - y - 4.5;
        const maxLinesHere = Math.max(1, Math.floor(availableMm / lineHeight));
        const chunk = answerLines.slice(lineIdx, lineIdx + maxLinesHere);
        const boxH = chunk.length * lineHeight + 4.4;

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.roundedRect(margin, y, contentWidth, boxH, 1.2, 1.2, 'FD');

        doc.setFont('helvetica', hasAnswer ? 'normal' : 'italic');
        doc.setFontSize(8.5);
        if (hasAnswer) {
          doc.setTextColor(30, 41, 59);
        } else {
          doc.setTextColor(148, 163, 184);
        }
        doc.text(chunk, margin + 3, y + 4.6, { lineHeightFactor: 1.38 });

        y += boxH + 2.5;
        lineIdx += chunk.length;

        if (lineIdx < answerLines.length) {
          doc.addPage();
          y = margin;
        }
      }

      y += 1.5;
    });

    y += 2;
  });

  // =========================================================================
  // 4. INDIVIDUAL STUDENT COMPARATIVE GRID
  // =========================================================================
  const ratedIds = report.studentRatings ? Object.keys(report.studentRatings) : [];
  const currentClassStudents = students.filter((s) =>
    sameClassGroup(s.classGroup, report.classGroup)
  );
  const transferredStudents = currentClassStudents.filter((s) => isStudentTransferred(s));

  const goodStudents: Array<{ student: Student; rating: string; notes: string }> = [];
  const badStudents: Array<{ student: Student; rating: string; notes: string }> = [];

  if (ratedIds.length > 0) {
    ratedIds.forEach((stdId) => {
      const sr = report.studentRatings[stdId];
      if (!sr) return;
      const foundStd = students.find((s) => s.id === stdId);
      if (foundStd && isStudentTransferred(foundStd)) return;
      const studentObj: Student = foundStd || {
        id: stdId,
        name: sr.studentName || 'Estudante',
        rollNumber: sr.rollNumber || '',
        classGroup: report.classGroup,
        status: 'ativo',
        notes: '',
      };
      if (sr.rating === 'bom' || sr.rating === 'otimo') {
        goodStudents.push({ student: studentObj, rating: sr.rating, notes: sr.notes || '' });
      } else {
        badStudents.push({ student: studentObj, rating: sr.rating, notes: sr.notes || '' });
      }
    });
  }

  const sortStudentEntries = (
    list: Array<{ student: Student; rating: string; notes: string }>
  ) =>
    list.sort(
      (a, b) =>
        (a.student.rollNumber || '').localeCompare(b.student.rollNumber || '') ||
        a.student.name.localeCompare(b.student.name, 'pt-BR')
    );

  sortStudentEntries(goodStudents);
  sortStudentEntries(badStudents);

  if (goodStudents.length > 0 || badStudents.length > 0 || transferredStudents.length > 0) {
    drawSectionHeading(
      `Avaliação Conceitual Individual dos Estudantes (${report.classGroup})`
    );

    const drawStudentGroup = (
      groupTitle: string,
      headerRgb: [number, number, number],
      tintRgb: [number, number, number],
      borderRgb: [number, number, number],
      entries: Array<{ student: Student; rating: string; notes: string }>
    ) => {
      ensureSpace(16);

      // Group header bar
      doc.setFillColor(...headerRgb);
      doc.rect(margin, y, contentWidth, 6.8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(255, 255, 255);
      doc.text(sanitizePdfText(groupTitle), margin + 3, y + 4.6);
      doc.text(String(entries.length), margin + contentWidth - 3, y + 4.6, { align: 'right' });
      y += 6.8;

      if (entries.length === 0) {
        doc.setFillColor(...tintRgb);
        doc.setDrawColor(...borderRgb);
        doc.setLineWidth(0.25);
        doc.rect(margin, y, contentWidth, 7.5, 'FD');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text('Nenhum estudante classificado nesta categoria.', margin + 3, y + 4.9);
        y += 10.5;
        return;
      }

      entries.forEach(({ student, rating, notes }) => {
        const displayName = `${student.rollNumber ? `${student.rollNumber}. ` : ''}${sanitizePdfText(
          student.name
        )}`;
        const conceptLabel = formatConceptLabel(rating);
        const notesLines = notes
          ? doc.splitTextToSize(`Obs: ${sanitizePdfText(notes)}`, contentWidth - 8)
          : [];
        const rowH = 6.6 + (notesLines.length > 0 ? notesLines.length * 3.8 + 1.2 : 0);

        ensureSpace(rowH + 1);

        doc.setFillColor(...tintRgb);
        doc.setDrawColor(...borderRgb);
        doc.setLineWidth(0.2);
        doc.rect(margin, y, contentWidth, rowH, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(15, 23, 42);
        doc.text(displayName, margin + 3, y + 4.5);

        const [cr, cg, cb] = getConceptRgb(rating);
        doc.setTextColor(cr, cg, cb);
        doc.text(conceptLabel, margin + contentWidth - 3, y + 4.5, { align: 'right' });

        if (notesLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.6);
          doc.setTextColor(51, 65, 85);
          doc.text(notesLines, margin + 3, y + 8.3);
        }

        y += rowH;
      });

      y += 4;
    };

    drawStudentGroup(
      'Desempenho Satisfatório (Bom / Ótimo)',
      [6, 95, 70],
      [240, 253, 244],
      [167, 243, 208],
      goodStudents
    );

    drawStudentGroup(
      'Atenção / Dificuldade (Ruim / Regular)',
      [159, 18, 57],
      [255, 241, 242],
      [254, 205, 211],
      badStudents
    );

    if (transferredStudents.length > 0) {
      const transferredText = `Estudantes Transferidos (sem avaliação conceitual): ${transferredStudents
        .map((s) => `${s.rollNumber ? `${s.rollNumber}. ` : ''}${sanitizePdfText(s.name)}`)
        .join(', ')}.`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const tLines = doc.splitTextToSize(transferredText, contentWidth - 6);
      const tBoxH = tLines.length * 4 + 4.2;
      ensureSpace(tBoxH + 3);

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(margin, y, contentWidth, tBoxH, 1.2, 1.2, 'FD');

      doc.setTextColor(71, 85, 105);
      doc.text(tLines, margin + 3, y + 4.4);
      y += tBoxH + 4;
    }
  }

  // =========================================================================
  // 5. OFFICIAL SIGNATURE LINES
  // =========================================================================
  ensureSpace(28);
  y += 6;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(margin, y, margin + contentWidth, y);
  y += 14;

  const sigCols = [
    {
      top: sanitizePdfText(report.teacherName),
      bottom: 'Professor(a)',
    },
    {
      top: report.pedagogaSignature?.signed ? 'Coordenação Pedagógica' : '',
      bottom: 'Equipe Pedagógica',
    },
    {
      top: report.diretoraSignature?.signed ? 'Direção Escolar (Homologado)' : '',
      bottom: 'Diretora',
    },
  ];

  const sigGap = 8;
  const sigW = (contentWidth - sigGap * 2) / 3;

  sigCols.forEach((col, i) => {
    const startX = margin + i * (sigW + sigGap);
    const centerX = startX + sigW / 2;

    if (col.top) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(15, 23, 42);
      doc.text(col.top, centerX, y - 1.8, { align: 'center', maxWidth: sigW - 2 });
    }

    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);
    doc.line(startX, y, startX + sigW, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(col.bottom, centerX, y + 4.2, { align: 'center' });
  });

  // =========================================================================
  // 6. PAGE FOOTERS
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  const footerLeft = sanitizePdfText(
    `Pré-Conselho Digital · ${eventDisplay} · ${report.classGroup} · ${report.component}`
  );

  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 11.5, margin + contentWidth, pageHeight - 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(100, 116, 139);
    doc.text(footerLeft, margin, pageHeight - 7.5);
    doc.text(`Página ${p} de ${totalPages}`, margin + contentWidth, pageHeight - 7.5, {
      align: 'right',
    });
  }

  const fileName = `${buildReportPdfBaseName(report)}.pdf`;
  return { doc, fileName };
};

const triggerBlobDownload = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
};

export const downloadReportPdf = (params: ExportReportPdfParams): string => {
  const { doc, fileName } = generateReportPdfDocument(params);
  const blob = doc.output('blob');
  triggerBlobDownload(blob, fileName);
  return fileName;
};

export const shareOrDownloadReportPdf = async (
  params: ExportReportPdfParams
): Promise<'shared' | 'downloaded'> => {
  const { doc, fileName } = generateReportPdfDocument(params);
  const blob = doc.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `Ficha de Pré-Conselho - ${params.report.classGroup} (${params.report.component})`,
        text: `Ficha de Pré-Conselho de ${params.report.teacherName} — ${params.report.classGroup} (${params.report.component}).`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      // If user cancels share sheet, do not fall back to download
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  triggerBlobDownload(blob, fileName);
  return 'downloaded';
};
