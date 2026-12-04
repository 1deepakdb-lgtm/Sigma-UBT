'use client';

import React, { useState } from 'react';
import { downloadUbtSetAsPdf, downloadUbtSetAsWord } from '@/lib/ubtSetExporter';

/**
 * Reusable PDF & Word (.docx) Export Buttons for any 40-question UBT / EPS Set
 * Generates strictly 8 pages: Reading (Q1–Q20, Pages 1–4) + Listening (Q21–Q40, Pages 5–8)
 */
export default function UbtSetExportButtons({
  setName,
  packageName = '',
  setId = null,
  questions = [],
  skipServerFetch = false,
  compact = false
}) {
  const [busyFormat, setBusyFormat] = useState(null);

  const handleExport = async (format, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!setName && !skipServerFetch) {
      alert('Please select an Exam Set first.');
      return;
    }
    if (busyFormat) return;
    setBusyFormat(format);
    try {
      const payload = {
        setName: setName || 'UBT_SET',
        packageName,
        setId: skipServerFetch ? null : setId,
        localQuestions: skipServerFetch
          ? questions.map((q) => ({ ...q, set: (setName || 'UBT_SET').toUpperCase() }))
          : questions
      };
      if (format === 'pdf') {
        await downloadUbtSetAsPdf(payload);
      } else {
        await downloadUbtSetAsWord(payload);
      }
    } catch (err) {
      console.error(`Failed to export ${format}:`, err);
      alert(`Unable to generate ${format.toUpperCase()} file. Please try again.`);
    } finally {
      setBusyFormat(null);
    }
  };

  const basePad = compact ? '3px 6px' : '7px 12px';
  const baseFont = compact ? '10.5px' : '12.5px';
  const baseRadius = compact ? '3px' : '6px';

  return (
    <div
      style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? '3px' : '6px', flexWrap: 'nowrap' }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        disabled={Boolean(busyFormat)}
        onClick={(e) => handleExport('pdf', e)}
        title={`Download ${setName || 'Exam Set'} as 8-page A4 PDF (20 Reading + 20 Listening)`}
        style={{
          backgroundColor: busyFormat === 'pdf' ? '#94a3b8' : '#dc2626',
          color: '#ffffff',
          border: 'none',
          padding: basePad,
          borderRadius: baseRadius,
          fontSize: baseFont,
          fontWeight: '700',
          cursor: busyFormat ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px'
        }}
      >
        <span>{busyFormat === 'pdf' ? 'Generating...' : (compact ? 'PDF' : 'Download PDF (8p)')}</span>
      </button>

      <button
        type="button"
        disabled={Boolean(busyFormat)}
        onClick={(e) => handleExport('word', e)}
        title={`Download ${setName || 'Exam Set'} as 8-page Word (.docx) (20 Reading + 20 Listening)`}
        style={{
          backgroundColor: busyFormat === 'word' ? '#94a3b8' : '#0369a1',
          color: '#ffffff',
          border: 'none',
          padding: basePad,
          borderRadius: baseRadius,
          fontSize: baseFont,
          fontWeight: '700',
          cursor: busyFormat ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px'
        }}
      >
        <span>{busyFormat === 'word' ? 'Generating...' : (compact ? 'Word' : 'Download Word (.docx)')}</span>
      </button>
    </div>
  );
}
