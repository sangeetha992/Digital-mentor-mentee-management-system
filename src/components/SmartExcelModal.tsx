import React, { useState, useEffect } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Download,
  FileText,
  ChevronRight,
  Settings2,
  Calendar,
  BookOpen,
  CheckCircle2,
  Sparkles,
  Clipboard,
  FileCode,
} from 'lucide-react';

export interface SmartExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  moduleType: 'students' | 'mentors' | 'attendance' | 'ia_marks';
  defaultSubjectCode?: string;
  defaultDate?: string;
  onImport: (validRows: any[]) => void;
}

// Dynamically retrieves or loads SheetJS library from browser window or CDN (Zero npm dependency)
const getSheetJS = async (): Promise<any> => {
  if (typeof window !== 'undefined' && (window as any).XLSX) {
    return (window as any).XLSX;
  }
  if (typeof document === 'undefined') return null;

  return new Promise((resolve) => {
    const existing = document.querySelector('script[data-xlsx-loader="true"]') as HTMLScriptElement | null;
    if (existing) {
      if ((window as any).XLSX) {
        resolve((window as any).XLSX);
        return;
      }
      existing.addEventListener('load', () => resolve((window as any).XLSX));
      existing.addEventListener('error', () => resolve(null));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    script.setAttribute('data-xlsx-loader', 'true');
    script.onload = () => resolve((window as any).XLSX);
    script.onerror = () => {
      // Fallback mirror if cdnjs fails
      const fallback = document.createElement('script');
      fallback.src = 'https://cdn.sheetjs.com/xlsx-latest/package/dist/xlsx.full.min.js';
      fallback.onload = () => resolve((window as any).XLSX);
      fallback.onerror = () => resolve(null);
      document.head.appendChild(fallback);
    };
    document.head.appendChild(script);
  });
};

export const SmartExcelModal: React.FC<SmartExcelModalProps> = ({
  isOpen,
  onClose,
  title,
  moduleType,
  defaultSubjectCode = '21IS41',
  defaultDate = new Date().toISOString().split('T')[0],
  onImport,
}) => {
  const [inputMode, setInputMode] = useState<'FILE' | 'PASTE'>('FILE');
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);

  // Default Session Fallbacks (Applied if omitted in your spreadsheet)
  const [customSubjectCode, setCustomSubjectCode] = useState(defaultSubjectCode);
  const [customDate, setCustomDate] = useState(defaultDate);
  const [customSemester, setCustomSemester] = useState(4);

  // Sheet and Column parsing state
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [rawRowsData, setRawRowsData] = useState<any[][]>([]);

  // Configured mappings (fieldKey -> column header name)
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [showMappingEditor, setShowMappingEditor] = useState(false);

  // Validation Results
  const [stats, setStats] = useState<{
    total: number;
    valid: number;
    duplicates: number;
    invalid: number;
  } | null>(null);
  const [validRecords, setValidRecords] = useState<any[]>([]);
  const [errorRecords, setErrorRecords] = useState<{ row: number; data: any; reason: string }[]>([]);
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  const [previewRecords, setPreviewRecords] = useState<any[]>([]);

  // Synchronize defaults on open
  useEffect(() => {
    if (isOpen) {
      setCustomSubjectCode(defaultSubjectCode);
      setCustomDate(defaultDate);
      setProcessError(null);
      // Pre-warm SheetJS in background
      getSheetJS().catch(() => {});
    }
  }, [isOpen, defaultSubjectCode, defaultDate]);

  if (!isOpen) return null;

  // -------------------------------------------------------------
  // HELPER: Flexible Normalizers
  // -------------------------------------------------------------
  const normalizeDateValue = (val: any): string => {
    if (!val) return customDate || new Date().toISOString().split('T')[0];
    if (val instanceof Date) {
      return val.toISOString().split('T')[0];
    }
    if (typeof val === 'number') {
      try {
        const utcDays = Math.floor(val - 25569);
        const date = new Date(utcDays * 86400 * 1000);
        if (!isNaN(date.getTime())) {
          return date.toISOString().split('T')[0];
        }
      } catch {}
    }
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (dmy) {
      const day = dmy[1].padStart(2, '0');
      const month = dmy[2].padStart(2, '0');
      const year = dmy[3];
      return `${year}-${month}-${day}`;
    }
    return customDate || new Date().toISOString().split('T')[0];
  };

  const normalizeStatusValue = (val: any): 'PRESENT' | 'ABSENT' | 'LATE' => {
    if (val === undefined || val === null || val === '') return 'PRESENT';
    const s = String(val).trim().toUpperCase();
    if (
      s === 'P' ||
      s.startsWith('PRES') ||
      s === '1' ||
      s === 'TRUE' ||
      s === 'YES' ||
      s === 'Y'
    ) {
      return 'PRESENT';
    }
    if (
      s === 'A' ||
      s.startsWith('ABS') ||
      s === '0' ||
      s === 'FALSE' ||
      s === 'NO' ||
      s === 'N'
    ) {
      return 'ABSENT';
    }
    if (s === 'L' || s.startsWith('LAT') || s === 'OD' || s === 'DUTY') {
      return 'LATE';
    }
    return 'PRESENT';
  };

  // -------------------------------------------------------------
  // PURE JS ZERO-DEPENDENCY CSV / TSV PARSER
  // -------------------------------------------------------------
  const parseDelimitedText = (text: string): { headers: string[]; rows: any[][] } => {
    // Strip UTF-8 BOM
    const cleanText = text.replace(/^\uFEFF/, '').trim();
    if (!cleanText) return { headers: [], rows: [] };

    // Detect delimiter: tab (\t), semicolon (;), or comma (,)
    const firstLine = cleanText.split(/\r?\n/)[0];
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const semiCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;

    let delimiter = ',';
    if (tabCount > commaCount && tabCount > semiCount) delimiter = '\t';
    else if (semiCount > commaCount) delimiter = ';';

    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return { headers: [], rows: [] };

    // Find header line (skip empty or title banners)
    let headerIdx = 0;
    const headerKeywords = [
      'usn',
      'roll',
      'reg',
      'name',
      'subject',
      'course',
      'date',
      'status',
      'attendance',
      'ia1',
      'cie',
      'marks',
      'assignment',
      'student',
    ];

    for (let r = 0; r < Math.min(lines.length, 5); r++) {
      const lower = lines[r].toLowerCase();
      if (headerKeywords.some((k) => lower.includes(k))) {
        headerIdx = r;
        break;
      }
    }

    const headers = parseLine(lines[headerIdx]).map((h, i) => (h ? h.trim() : `Column_${i + 1}`));
    const dataRows = lines
      .slice(headerIdx + 1)
      .map((l) => parseLine(l))
      .filter((r) => r.some((c) => c !== ''));

    return { headers, rows: dataRows };
  };

  // -------------------------------------------------------------
  // TEMPLATE DOWNLOAD GENERATOR (Zero npm requirement)
  // -------------------------------------------------------------
  const handleDownloadTemplate = async (format: 'xlsx' | 'csv') => {
    let headers: string[] = [];
    let rows: any[][] = [];
    let fileName = '';

    if (moduleType === 'attendance') {
      fileName = `daily_attendance_template.${format}`;
      headers = ['USN', 'Student Name', 'Subject Code', 'Date', 'Status'];
      rows = [
        ['3VC23IS001', 'Aakash Rao', customSubjectCode || '21IS41', customDate || '2026-11-01', 'PRESENT'],
        ['3VC23IS002', 'Aditi Sharma', customSubjectCode || '21IS41', customDate || '2026-11-01', 'PRESENT'],
        ['3VC23IS003', 'Ananya Reddy', customSubjectCode || '21IS41', customDate || '2026-11-01', 'ABSENT'],
      ];
    } else if (moduleType === 'ia_marks') {
      fileName = `ia_marks_upload_template.${format}`;
      headers = ['USN', 'Student Name', 'Subject Code', 'Semester', 'IA 1 (Max 30)', 'IA 2 (Max 30)', 'IA 3 (Max 30)', 'Assignment (Max 20)'];
      rows = [
        ['3VC23IS001', 'Aakash Rao', customSubjectCode || '21IS41', customSemester || 4, 26, 28, 27, 19],
        ['3VC23IS002', 'Aditi Sharma', customSubjectCode || '21IS41', customSemester || 4, 29, 30, 28, 20],
      ];
    } else if (moduleType === 'students') {
      fileName = `student_import_template.${format}`;
      headers = ['USN', 'Student Name', 'Email', 'Phone', 'Semester', 'Batch', 'Section', 'Parent Name', 'Parent Phone'];
      rows = [
        ['3VC23IS120', 'Arun Kumar', 'arun.3vc23is120@college.edu.in', '9845011221', 4, '2023-2027', 'A', 'Mr. Kumar', '9845099881'],
        ['3VC23IS121', 'Bhavana M', 'bhavana.3vc23is121@college.edu.in', '9845011222', 4, '2023-2027', 'A', 'Mrs. Manjula', '9845099882'],
      ];
    } else {
      fileName = `mentor_import_template.${format}`;
      headers = ['Faculty Name', 'Login ID', 'Email', 'Phone', 'Designation', 'Max Mentees'];
      rows = [['Dr. Suresh N', 'mentor_suresh', 'suresh.n@college.edu.in', '9448100112', 'Associate Professor', 10]];
    }

    // Try SheetJS if format is xlsx and library is available
    if (format === 'xlsx') {
      const xlsxLib = await getSheetJS();
      if (xlsxLib) {
        const dataObjects = rows.map((r) => {
          const obj: any = {};
          headers.forEach((h, idx) => {
            obj[h] = r[idx];
          });
          return obj;
        });
        const ws = xlsxLib.utils.json_to_sheet(dataObjects);
        const wb = xlsxLib.utils.book_new();
        xlsxLib.utils.book_append_sheet(wb, ws, 'Template');
        xlsxLib.writeFile(wb, fileName);
        return;
      }
      // If SheetJS is not available, download as CSV with prompt
      fileName = fileName.replace('.xlsx', '.csv');
    }

    // Standard CSV download (100% pure JS, works everywhere, opens in Excel by default)
    const csvContent = [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // -------------------------------------------------------------
  // INTELLIGENT AUTO-MAPPING
  // -------------------------------------------------------------
  const autoDetectColumnMapping = (headers: string[]): Record<string, string> => {
    const mapping: Record<string, string> = {};

    const findMatch = (regex: RegExp): string => {
      const found = headers.find((h) => regex.test(h.trim()));
      return found || '';
    };

    if (moduleType === 'attendance') {
      mapping.usn = findMatch(/usn|roll|reg|seat|student.*id|candidate|id/i) || headers[0] || '';
      mapping.name = findMatch(/student.*name|name|candidate/i);
      mapping.subjectCode = findMatch(/sub.*code|course.*code|subject|course|paper/i);
      mapping.date = findMatch(/date|day|session/i);
      mapping.status = findMatch(/stat|att|present|p.*a|a.*p/i) || headers.find((h) => h !== mapping.usn) || '';
    } else if (moduleType === 'ia_marks') {
      mapping.usn = findMatch(/usn|roll|reg|seat|student.*id|candidate/i) || headers[0] || '';
      mapping.name = findMatch(/student.*name|name/i);
      mapping.subjectCode = findMatch(/sub.*code|course.*code|subject|course/i);
      mapping.semester = findMatch(/sem/i);
      mapping.ia1 = findMatch(/ia.*1|test.*1|cie.*1|internal.*1/i);
      mapping.ia2 = findMatch(/ia.*2|test.*2|cie.*2|internal.*2/i);
      mapping.ia3 = findMatch(/ia.*3|test.*3|cie.*3|internal.*3/i);
      mapping.assignment = findMatch(/assign|aat|quiz|lab|activity/i);
    } else if (moduleType === 'students') {
      mapping.usn = findMatch(/usn|roll|reg/i) || headers[0] || '';
      mapping.name = findMatch(/name/i) || headers[1] || '';
      mapping.email = findMatch(/email/i);
      mapping.phone = findMatch(/phone|mob/i);
      mapping.semester = findMatch(/sem/i);
      mapping.batch = findMatch(/batch|year/i);
      mapping.section = findMatch(/sec/i);
    } else if (moduleType === 'mentors') {
      mapping.name = findMatch(/name/i) || headers[0] || '';
      mapping.loginId = findMatch(/login|user|id/i) || headers[1] || '';
      mapping.email = findMatch(/email/i);
      mapping.phone = findMatch(/phone|mob/i);
      mapping.designation = findMatch(/desig|role|pos/i);
    }

    return mapping;
  };

  // -------------------------------------------------------------
  // VALIDATE & PROCESS ROWS
  // -------------------------------------------------------------
  const validateRowsWithMapping = (
    headers: string[],
    dataRows: any[][],
    mapping: Record<string, string>
  ) => {
    let validCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;

    const validList: any[] = [];
    const errorList: { row: number; data: any; reason: string }[] = [];
    const seenKeys = new Set<string>();

    dataRows.forEach((row, idx) => {
      const rowNum = idx + 2;

      const getVal = (fieldKey: string): any => {
        const colHeader = mapping[fieldKey];
        if (!colHeader) return undefined;
        const colIdx = headers.indexOf(colHeader);
        if (colIdx < 0) return undefined;
        return row[colIdx];
      };

      if (moduleType === 'attendance') {
        const rawUsn = getVal('usn');
        const usn = rawUsn !== undefined && rawUsn !== null ? String(rawUsn).trim().toUpperCase() : '';

        if (!usn) {
          invalidCount++;
          errorList.push({ row: rowNum, data: row, reason: 'Missing Student USN' });
          return;
        }

        const rawSub = getVal('subjectCode');
        const subjectCode =
          rawSub !== undefined && rawSub !== null && String(rawSub).trim()
            ? String(rawSub).trim().toUpperCase()
            : (customSubjectCode || '21IS41').toUpperCase();

        const rawDate = getVal('date');
        const date = normalizeDateValue(rawDate);

        const rawStatus = getVal('status');
        const status = normalizeStatusValue(rawStatus);

        const rawName = getVal('name');
        const studentName = rawName ? String(rawName).trim() : undefined;

        const dedupeKey = `${usn}_${subjectCode}_${date}`;
        if (seenKeys.has(dedupeKey)) {
          duplicateCount++;
          errorList.push({ row: rowNum, data: row, reason: `Duplicate attendance entry for ${usn} on ${date}` });
          return;
        }
        seenKeys.add(dedupeKey);

        validCount++;
        validList.push({
          usn,
          subjectCode,
          date,
          status,
          studentName,
        });
      } else if (moduleType === 'ia_marks') {
        const rawUsn = getVal('usn');
        const usn = rawUsn !== undefined && rawUsn !== null ? String(rawUsn).trim().toUpperCase() : '';

        if (!usn) {
          invalidCount++;
          errorList.push({ row: rowNum, data: row, reason: 'Missing Student USN' });
          return;
        }

        const rawSub = getVal('subjectCode');
        const subjectCode =
          rawSub !== undefined && rawSub !== null && String(rawSub).trim()
            ? String(rawSub).trim().toUpperCase()
            : (customSubjectCode || '21IS41').toUpperCase();

        const rawSem = getVal('semester');
        const semester = Number(rawSem) || customSemester || 4;

        const ia1 = Number(getVal('ia1')) || 0;
        const ia2 = Number(getVal('ia2')) || 0;
        const ia3 = Number(getVal('ia3')) || 0;
        const assignment = Number(getVal('assignment')) || 0;
        const studentName = getVal('name') ? String(getVal('name')).trim() : undefined;

        const dedupeKey = `${usn}_${subjectCode}_${semester}`;
        if (seenKeys.has(dedupeKey)) {
          duplicateCount++;
          errorList.push({ row: rowNum, data: row, reason: `Duplicate IA record for ${usn} (${subjectCode})` });
          return;
        }
        seenKeys.add(dedupeKey);

        validCount++;
        validList.push({
          usn,
          subjectCode,
          semester,
          ia1,
          ia2,
          ia3,
          assignment,
          studentName,
        });
      } else if (moduleType === 'students') {
        const rawUsn = getVal('usn');
        const usn = rawUsn ? String(rawUsn).trim().toUpperCase() : '';
        const rawName = getVal('name');
        const name = rawName ? String(rawName).trim() : '';

        if (!usn || !name) {
          invalidCount++;
          errorList.push({ row: rowNum, data: row, reason: 'Missing USN or Name' });
          return;
        }

        if (seenKeys.has(usn)) {
          duplicateCount++;
          errorList.push({ row: rowNum, data: row, reason: `Duplicate USN ${usn}` });
          return;
        }
        seenKeys.add(usn);

        validCount++;
        validList.push({
          usn,
          name,
          email: getVal('email') ? String(getVal('email')).trim() : `${usn.toLowerCase()}@college.edu.in`,
          phone: getVal('phone') ? String(getVal('phone')).trim() : '+91 80000 00000',
          semester: Number(getVal('semester')) || 4,
          batch: getVal('batch') ? String(getVal('batch')).trim() : '2023-2027',
          section: getVal('section') ? String(getVal('section')).trim() : 'A',
        });
      } else if (moduleType === 'mentors') {
        const rawLogin = getVal('loginId');
        const loginId = rawLogin ? String(rawLogin).trim().toLowerCase() : '';
        const rawName = getVal('name');
        const name = rawName ? String(rawName).trim() : '';

        if (!loginId || !name) {
          invalidCount++;
          errorList.push({ row: rowNum, data: row, reason: 'Missing Login ID or Name' });
          return;
        }

        if (seenKeys.has(loginId)) {
          duplicateCount++;
          errorList.push({ row: rowNum, data: row, reason: `Duplicate Login ID ${loginId}` });
          return;
        }
        seenKeys.add(loginId);

        validCount++;
        validList.push({
          loginId,
          name,
          email: getVal('email') ? String(getVal('email')).trim() : `${loginId}@college.edu.in`,
          phone: getVal('phone') ? String(getVal('phone')).trim() : '+91 94480 00000',
          designation: getVal('designation') ? String(getVal('designation')).trim() : 'Assistant Professor',
        });
      }
    });

    setStats({
      total: dataRows.length,
      valid: validCount,
      duplicates: duplicateCount,
      invalid: invalidCount,
    });
    setValidRecords(validList);
    setErrorRecords(errorList);
    setPreviewRecords(validList.slice(0, 5));
  };

  // -------------------------------------------------------------
  // HANDLE FILE CHANGE (Works with both .xlsx / .xls and .csv)
  // -------------------------------------------------------------
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    setFileName(selected.name);
    setIsProcessing(true);
    setProcessError(null);

    const isExcelBinary = /\.(xlsx|xls|xlsb|xlsm)$/i.test(selected.name);

    if (isExcelBinary) {
      try {
        const xlsxLib = await getSheetJS();
        if (!xlsxLib) {
          throw new Error('Excel library unavailable. Please save your file as CSV in Excel or paste the cells.');
        }

        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const arrayBuffer = event.target?.result as ArrayBuffer;
            const workbook = xlsxLib.read(new Uint8Array(arrayBuffer), { type: 'array', cellDates: false });

            if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
              throw new Error('Workbook contains no sheets.');
            }

            setSheetNames(workbook.SheetNames);
            const firstSheet = workbook.SheetNames[0];
            setActiveSheet(firstSheet);

            const matrix: any[][] = xlsxLib.utils.sheet_to_json(workbook.Sheets[firstSheet], {
              header: 1,
              defval: '',
              blankrows: false,
            });

            if (!matrix || matrix.length === 0) {
              throw new Error('Sheet is empty.');
            }

            let headerIdx = 0;
            const headerKeywords = ['usn', 'roll', 'reg', 'name', 'subject', 'course', 'date', 'status', 'attendance', 'ia1', 'cie', 'marks'];
            for (let r = 0; r < Math.min(matrix.length, 6); r++) {
              const rowStrings = matrix[r].map((cell) => String(cell).toLowerCase().trim());
              if (rowStrings.some((s) => headerKeywords.some((k) => s.includes(k)))) {
                headerIdx = r;
                break;
              }
            }

            const rawHeaders = matrix[headerIdx].map((h, i) => (h ? String(h).trim() : `Column_${i + 1}`));
            const dataRows = matrix.slice(headerIdx + 1).filter((r) => r.some((c) => c !== '' && c !== null && c !== undefined));

            setDetectedHeaders(rawHeaders);
            setRawRowsData(dataRows);

            const mapping = autoDetectColumnMapping(rawHeaders);
            setColumnMapping(mapping);
            validateRowsWithMapping(rawHeaders, dataRows, mapping);
            setIsProcessing(false);
          } catch (err: any) {
            setProcessError(err.message || 'Failed to parse Excel workbook.');
            setIsProcessing(false);
          }
        };

        reader.readAsArrayBuffer(selected);
      } catch (err: any) {
        setProcessError(err.message || 'Failed to load Excel parser.');
        setIsProcessing(false);
      }
    } else {
      // CSV, TXT, or Delimited text (Zero dependency, 100% native)
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          const { headers, rows } = parseDelimitedText(content);

          if (headers.length === 0 || rows.length === 0) {
            throw new Error('No readable data rows found in CSV.');
          }

          setSheetNames(['CSV Data']);
          setActiveSheet('CSV Data');
          setDetectedHeaders(headers);
          setRawRowsData(rows);

          const mapping = autoDetectColumnMapping(headers);
          setColumnMapping(mapping);
          validateRowsWithMapping(headers, rows, mapping);
          setIsProcessing(false);
        } catch (err: any) {
          setProcessError(err.message || 'Failed to parse CSV file.');
          setIsProcessing(false);
        }
      };

      reader.readAsText(selected);
    }
  };

  // -------------------------------------------------------------
  // HANDLE PASTED DATA FROM EXCEL (Ctrl + V)
  // -------------------------------------------------------------
  const handlePastedDataSubmit = () => {
    if (!pastedText.trim()) return;

    setIsProcessing(true);
    setProcessError(null);

    try {
      const { headers, rows } = parseDelimitedText(pastedText);
      if (headers.length === 0 || rows.length === 0) {
        throw new Error('Please paste at least one header row and one student data row from Excel.');
      }

      setFileName('Pasted Excel Clipboard Data');
      setSheetNames(['Pasted Data']);
      setActiveSheet('Pasted Data');
      setDetectedHeaders(headers);
      setRawRowsData(rows);

      const mapping = autoDetectColumnMapping(headers);
      setColumnMapping(mapping);
      validateRowsWithMapping(headers, rows, mapping);
      setIsProcessing(false);
    } catch (err: any) {
      setProcessError(err.message || 'Failed to parse pasted table.');
      setIsProcessing(false);
    }
  };

  const handleMappingChange = (fieldKey: string, chosenCol: string) => {
    const updated = { ...columnMapping, [fieldKey]: chosenCol };
    setColumnMapping(updated);
    validateRowsWithMapping(detectedHeaders, rawRowsData, updated);
  };

  const handleDefaultsChangeAndRevalidate = (newSub: string, newDate: string, newSem: number) => {
    setCustomSubjectCode(newSub);
    setCustomDate(newDate);
    setCustomSemester(newSem);
    validateRowsWithMapping(detectedHeaders, rawRowsData, columnMapping);
  };

  const handleImportSubmit = () => {
    if (validRecords.length > 0) {
      onImport(validRecords);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-6 animate-fade-in text-slate-900">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-400/30">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">{title}</h3>
              <p className="text-xs text-indigo-200">
                Universal Spreadsheet Engine • Supports Excel (.xlsx, .xls), CSV, & Clipboard Paste
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Action: Download Sample Templates */}
          <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-slate-800">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 font-bold text-blue-950 text-xs">
                <FileText className="w-4 h-4 text-blue-700" />
                <span>Need a ready-to-use spreadsheet template?</span>
              </div>
              <p className="text-[11px] text-blue-800">
                Download pre-configured templates with sample VTU student USNs, course codes, and scoring headers.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadTemplate('xlsx')}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadTemplate('csv')}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 text-blue-900 border border-blue-300 font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" />
                <span>CSV (.csv)</span>
              </button>
            </div>
          </div>

          {/* Session Fallback Controls */}
          {(moduleType === 'attendance' || moduleType === 'ia_marks') && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                  <Settings2 className="w-3.5 h-3.5 text-indigo-600" />
                  Default Session Fallbacks (Applied if omitted in your spreadsheet)
                </span>
                <span className="text-[10px] text-slate-500 italic">Auto-applied if column is missing</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Subject / Course Code</label>
                  <input
                    type="text"
                    value={customSubjectCode}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      handleDefaultsChangeAndRevalidate(val, customDate, customSemester);
                    }}
                    placeholder="e.g. 21IS41"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {moduleType === 'attendance' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Session Date</label>
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        handleDefaultsChangeAndRevalidate(customSubjectCode, val, customSemester);
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}

                {moduleType === 'ia_marks' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester</label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={customSemester}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        handleDefaultsChangeAndRevalidate(customSubjectCode, customDate, val);
                      }}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Input Method Toggle */}
          {!stats && (
            <div className="flex border-b border-slate-200 pb-1 gap-2">
              <button
                type="button"
                onClick={() => setInputMode('FILE')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                  inputMode === 'FILE'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 bg-slate-100'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Excel / CSV File</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('PASTE')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                  inputMode === 'PASTE'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 bg-slate-100'
                }`}
              >
                <Clipboard className="w-3.5 h-3.5" />
                <span>Paste Directly from Excel</span>
              </button>
            </div>
          )}

          {/* File Upload Box or Paste Area */}
          {!stats ? (
            inputMode === 'FILE' ? (
              <label className="border-2 border-dashed border-slate-300 hover:border-indigo-600 bg-slate-50/70 hover:bg-indigo-50/30 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition-all text-center">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <div className="w-12 h-12 bg-indigo-100 rounded-2xl flex items-center justify-center text-indigo-700 mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Click to select Excel (.xlsx, .xls) or CSV file
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Supports Microsoft Excel Workbooks, Multi-sheet Excel, and comma-separated CSV files
                </p>
                {isProcessing && (
                  <div className="mt-4 flex items-center gap-2 text-indigo-700 font-bold text-xs animate-pulse">
                    <Sparkles className="w-4 h-4" />
                    <span>Processing spreadsheet and mapping columns...</span>
                  </div>
                )}
                {processError && (
                  <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                    {processError}
                  </div>
                )}
              </label>
            ) : (
              <div className="space-y-3">
                <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-xl text-blue-900 text-xs">
                  <strong>Copy-Paste Mode:</strong> Simply highlight your rows in Microsoft Excel (e.g. USN, Name, Status), press <strong>Ctrl + C</strong>, and paste into the box below.
                </div>
                <textarea
                  rows={6}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder={`USN\tStudent Name\tStatus\n3VC23IS001\tAakash Rao\tPRESENT\n3VC23IS002\tAditi Sharma\tPRESENT`}
                  className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!pastedText.trim() || isProcessing}
                    onClick={handlePastedDataSubmit}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Parse Pasted Data</span>
                  </button>
                </div>
                {processError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
                    {processError}
                  </div>
                )}
              </div>
            )
          ) : (
            /* Upload Success & Validation Review */
            <div className="space-y-4">
              {/* File Info Bar */}
              <div className="p-3 bg-slate-100 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-indigo-700" />
                  <span className="font-bold text-slate-900">{fileName}</span>
                  {sheetNames.length > 1 && (
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded text-[10px] font-bold">
                      Sheet: {activeSheet}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setPastedText('');
                    setStats(null);
                    setValidRecords([]);
                    setErrorRecords([]);
                    setPreviewRecords([]);
                    setShowMappingEditor(false);
                  }}
                  className="text-xs text-indigo-700 hover:text-indigo-900 font-bold underline cursor-pointer"
                >
                  Change File / Re-upload
                </button>
              </div>

              {/* Validation Stats Cards */}
              <div className="grid grid-cols-4 gap-2.5 text-center">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">Total Rows</span>
                  <span className="text-lg font-black text-slate-800">{stats.total}</span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="text-[10px] text-emerald-700 block uppercase font-bold">Valid</span>
                  <span className="text-lg font-black text-emerald-700 flex items-center justify-center gap-1">
                    <CheckCircle className="w-4 h-4 inline" /> {stats.valid}
                  </span>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                  <span className="text-[10px] text-amber-700 block uppercase font-bold">Duplicates</span>
                  <span className="text-lg font-black text-amber-700 flex items-center justify-center gap-1">
                    <AlertTriangle className="w-4 h-4 inline" /> {stats.duplicates}
                  </span>
                </div>
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
                  <span className="text-[10px] text-rose-700 block uppercase font-bold">Invalid</span>
                  <span className="text-lg font-black text-rose-700 flex items-center justify-center gap-1">
                    <XCircle className="w-4 h-4 inline" /> {stats.invalid}
                  </span>
                </div>
              </div>

              {/* Column Mapping Toolbar */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMappingEditor(!showMappingEditor)}
                  className="w-full p-3 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-800 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings2 className="w-3.5 h-3.5 text-indigo-600" />
                    Review / Adjust Detected Column Mappings ({Object.keys(columnMapping).filter((k) => columnMapping[k]).length} Mapped)
                  </span>
                  <span className="text-[11px] text-indigo-700 underline">
                    {showMappingEditor ? 'Hide Column Settings' : 'Edit Columns'}
                  </span>
                </button>

                {showMappingEditor && (
                  <div className="p-4 bg-white border-t border-slate-200 space-y-3">
                    <p className="text-[11px] text-slate-500">
                      Match the columns from your Excel sheet to our database fields:
                    </p>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {/* USN Mapping */}
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Student USN Column *</label>
                        <select
                          value={columnMapping.usn || ''}
                          onChange={(e) => handleMappingChange('usn', e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-slate-800"
                        >
                          <option value="">-- Select Column --</option>
                          {detectedHeaders.map((h, i) => (
                            <option key={i} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Status / Attendance Mapping */}
                      {moduleType === 'attendance' && (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Status Column (P / A)</label>
                          <select
                            value={columnMapping.status || ''}
                            onChange={(e) => handleMappingChange('status', e.target.value)}
                            className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-slate-800"
                          >
                            <option value="">-- Use Default (All Present) --</option>
                            {detectedHeaders.map((h, i) => (
                              <option key={i} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* IA Marks Mappings */}
                      {moduleType === 'ia_marks' && (
                        <>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">IA 1 Marks Column</label>
                            <select
                              value={columnMapping.ia1 || ''}
                              onChange={(e) => handleMappingChange('ia1', e.target.value)}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                            >
                              <option value="">-- Select Column --</option>
                              {detectedHeaders.map((h, i) => (
                                <option key={i} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">IA 2 Marks Column</label>
                            <select
                              value={columnMapping.ia2 || ''}
                              onChange={(e) => handleMappingChange('ia2', e.target.value)}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                            >
                              <option value="">-- Select Column --</option>
                              {detectedHeaders.map((h, i) => (
                                <option key={i} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">IA 3 Marks Column</label>
                            <select
                              value={columnMapping.ia3 || ''}
                              onChange={(e) => handleMappingChange('ia3', e.target.value)}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                            >
                              <option value="">-- Select Column --</option>
                              {detectedHeaders.map((h, i) => (
                                <option key={i} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Assignment Column</label>
                            <select
                              value={columnMapping.assignment || ''}
                              onChange={(e) => handleMappingChange('assignment', e.target.value)}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                            >
                              <option value="">-- Select Column --</option>
                              {detectedHeaders.map((h, i) => (
                                <option key={i} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                        </>
                      )}

                      {/* Subject Code Column Mapping */}
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Subject Code Column</label>
                        <select
                          value={columnMapping.subjectCode || ''}
                          onChange={(e) => handleMappingChange('subjectCode', e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                        >
                          <option value="">-- Use Default ({customSubjectCode}) --</option>
                          {detectedHeaders.map((h, i) => (
                            <option key={i} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Date Column Mapping */}
                      {moduleType === 'attendance' && (
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Date Column</label>
                          <select
                            value={columnMapping.date || ''}
                            onChange={(e) => handleMappingChange('date', e.target.value)}
                            className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
                          >
                            <option value="">-- Use Default ({customDate}) --</option>
                            {detectedHeaders.map((h, i) => (
                              <option key={i} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Live Preview Table of Extracted Records */}
              {previewRecords.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase tracking-wider">
                    <span>Live Verification Preview (First {previewRecords.length} Rows)</span>
                    <span className="text-emerald-700 flex items-center gap-1 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ready for Import
                    </span>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">USN</th>
                          {moduleType === 'attendance' ? (
                            <>
                              <th className="px-3 py-2">Subject</th>
                              <th className="px-3 py-2">Date</th>
                              <th className="px-3 py-2">Status</th>
                            </>
                          ) : moduleType === 'ia_marks' ? (
                            <>
                              <th className="px-3 py-2">Subject</th>
                              <th className="px-3 py-2 text-center">IA 1</th>
                              <th className="px-3 py-2 text-center">IA 2</th>
                              <th className="px-3 py-2 text-center">IA 3</th>
                              <th className="px-3 py-2 text-center">Assign</th>
                            </>
                          ) : (
                            <>
                              <th className="px-3 py-2">Name</th>
                              <th className="px-3 py-2">Email</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {previewRecords.map((rec, i) => (
                          <tr key={i} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">{rec.usn}</td>
                            {moduleType === 'attendance' ? (
                              <>
                                <td className="px-3 py-2 font-semibold text-indigo-700">{rec.subjectCode}</td>
                                <td className="px-3 py-2 text-slate-600">{rec.date}</td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      rec.status === 'PRESENT'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : rec.status === 'LATE'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {rec.status}
                                  </span>
                                </td>
                              </>
                            ) : moduleType === 'ia_marks' ? (
                              <>
                                <td className="px-3 py-2 font-semibold text-indigo-700">{rec.subjectCode}</td>
                                <td className="px-3 py-2 text-center font-bold">{rec.ia1}</td>
                                <td className="px-3 py-2 text-center font-bold">{rec.ia2}</td>
                                <td className="px-3 py-2 text-center font-bold">{rec.ia3}</td>
                                <td className="px-3 py-2 text-center font-bold">{rec.assignment}</td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-2 font-semibold">{rec.name}</td>
                                <td className="px-3 py-2 text-slate-500">{rec.email}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Error records drilldown */}
              {errorRecords.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-rose-700 font-bold">
                      {errorRecords.length} skipped rows with formatting issues
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowErrorDetails(!showErrorDetails)}
                      className="text-slate-600 hover:text-slate-900 underline font-semibold cursor-pointer"
                    >
                      {showErrorDetails ? 'Hide Error Details' : 'View Errors'}
                    </button>
                  </div>

                  {showErrorDetails && (
                    <div className="max-h-36 overflow-y-auto border border-rose-200 rounded-xl p-3 bg-rose-50/50 space-y-1.5 text-xs text-rose-800">
                      {errorRecords.map((err, i) => (
                        <div key={i} className="flex items-start gap-2 py-0.5">
                          <span className="font-mono font-bold bg-rose-200/70 px-1.5 py-0.5 rounded text-[10px]">
                            Row {err.row}
                          </span>
                          <span>{err.reason}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImportSubmit}
            disabled={!stats || validRecords.length === 0}
            className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" />
            <span>
              {validRecords.length > 0 ? `Import ${validRecords.length} Valid Records` : 'Import Valid Records'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};