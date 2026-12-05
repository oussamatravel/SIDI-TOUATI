import React, { useState, useMemo } from 'react';
import { X, Printer, QrCode, Link2, CheckSquare, Square, BookOpen, Smartphone, KeyRound, CheckCircle2, RotateCcw } from 'lucide-react';
import { generateQrSvgMarkup } from '../utils/qrCode';

function ParentCodeCard({ students = [], teachers = [], onClose }) {
  const defaultOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://sidi-touati.vercel.app';
  const [portalUrl, setPortalUrl] = useState(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('school_portal_url') : null;
    return saved || defaultOrigin;
  });

  const [selectedIds, setSelectedIds] = useState(() => students.map(s => s.id));
  const [includeDirectQrParam, setIncludeDirectQrParam] = useState(true);

  const cleanBaseUrl = useMemo(() => {
    const trimmed = (portalUrl || defaultOrigin).trim().replace(/\/+$/, '');
    if (!trimmed) return defaultOrigin;
    if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`;
    return trimmed;
  }, [portalUrl, defaultOrigin]);

  const handleUrlChange = (val) => {
    setPortalUrl(val);
    try {
      localStorage.setItem('school_portal_url', val);
    } catch {
      // ignore storage errors
    }
  };

  const resetToCurrentUrl = () => {
    setPortalUrl(defaultOrigin);
    try {
      localStorage.removeItem('school_portal_url');
    } catch {
      // ignore
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedIds(students.map(s => s.id));
  const deselectAll = () => setSelectedIds([]);

  const selectedStudents = useMemo(
    () => students.filter(s => selectedIds.includes(s.id)),
    [students, selectedIds]
  );

  const getQrMarkupSafe = (studentCode) => {
    const targetUrl = includeDirectQrParam && studentCode
      ? `${cleanBaseUrl}/?code=${encodeURIComponent(studentCode)}`
      : cleanBaseUrl;
    try {
      return generateQrSvgMarkup(targetUrl, { size: 132, margin: 2, fgColor: '#064e3b', bgColor: '#ffffff' });
    } catch {
      return generateQrSvgMarkup(cleanBaseUrl, { size: 132, margin: 2, fgColor: '#064e3b', bgColor: '#ffffff' });
    }
  };

  const escapeHtml = (str) => {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const handlePrint = () => {
    if (selectedStudents.length === 0) {
      alert('يرجى تحديد طالب واحد على الأقل للطباعة.');
      return;
    }

    const cardsHtml = selectedStudents.map((student) => {
      const assignedIds = Array.from(new Set([
        student.teacherId,
        ...(Array.isArray(student.teacherIds) ? student.teacherIds : [])
      ].filter(Boolean)));
      const teacherNames = assignedIds
        .map(id => teachers.find(t => t.id === id)?.name)
        .filter(Boolean)
        .join('، ');
      const qrSvg = getQrMarkupSafe(student.code || '');
      const studentCode = escapeHtml(student.code || '------');
      const studentName = escapeHtml(student.name || '');
      const parentName = escapeHtml(student.parentName || 'ولي الأمر المحترم');
      const branch = escapeHtml(student.branch || 'المدرسة القرآنية');
      const level = escapeHtml(student.shariaGroup ? `${student.level || ''} (${student.shariaGroup})` : (student.level || ''));
      const teacherName = escapeHtml(teacherNames);
      const safeUrl = escapeHtml(cleanBaseUrl);

      return `
        <div class="parent-card">
          <div class="card-header">
            <div class="header-right">
              <div class="school-badge">مدرسة سيدي تواتي لتعليم القرآن الكريم</div>
              <div class="card-title">بطاقة الدخول إلى بوابة الوالدين</div>
            </div>
            <div class="header-left">
              <span class="meta-pill">${branch}${level ? ' • ' + level : ''}</span>
            </div>
          </div>

          <div class="card-body">
            <div class="student-strip">
              <div><span class="lbl">الطالب(ة):</span> <strong>${studentName}</strong></div>
              <div><span class="lbl">ولي الأمر:</span> <strong>${parentName}</strong></div>
              ${teacherName ? `<div><span class="lbl">الأستاذ:</span> <strong>${teacherName}</strong></div>` : ''}
            </div>

            <div class="credentials-row">
              <div class="credentials-info">
                <div class="code-box">
                  <div class="box-label">كود الدخول الخاص بالطالب (رمز المتابعة)</div>
                  <div class="code-value">${studentCode}</div>
                </div>
                <div class="link-box">
                  <div class="box-label">رابط المنصة (Adresse du site)</div>
                  <div class="link-value" dir="ltr">${safeUrl}</div>
                </div>
              </div>

              <div class="qr-box">
                <div class="qr-frame">${qrSvg}</div>
                <div class="qr-caption">امسح الرمز بكاميرا الهاتف للدخول المباشر</div>
              </div>
            </div>

            <div class="guide-box">
              <div class="guide-title">طريقة الدخول إلى فضاء الأولياء (بوابة الوالدين):</div>
              <ol class="guide-steps">
                <li><strong>عبر رمز QR (الطريقة الأسرع):</strong> افتح كاميرا الهاتف ووجّهها نحو رمز الاستجابة السريعة (QR)، ثم اضغط على الرابط الظاهر لفتح ملف ابنكم تلقائياً.</li>
                <li><strong>عبر الرابط يدوياً:</strong> افتح متصفح الإنترنت واكتب العنوان <span dir="ltr" class="inline-url">${safeUrl}</span></li>
                <li>اختر تبويب <strong>«بوابة الوالدين»</strong> في الصفحة الرئيسية، ثم أدخل كود الطالب (<span class="inline-code">${studentCode}</span>) واضغط على <strong>«الدخول ومتابعة درجات الحفظ والحضور»</strong>.</li>
              </ol>
            </div>
          </div>

          <div class="card-footer">
            <span>يمكنكم عبر البوابة متابعة: الحفظ والمراجعة • الحضور والغياب • نتائج السبر • الشارات • الاشتراكات السنوية</span>
          </div>
        </div>
      `;
    }).join('');

    const win = window.open('', '_blank', 'width=900,height=750');
    if (!win) {
      alert('يرجى السماح بالنوافذ المنبثقة (Pop-ups) لإتمام الطباعة.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="UTF-8" />
        <title>بطاقات كود الوالدين - مدرسة سيدي تواتي</title>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
        <style>
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #0f172a;
          }
          .cards-wrapper {
            display: flex;
            flex-direction: column;
            gap: 10mm;
          }
          .parent-card {
            border: 2px solid #065f46;
            border-radius: 14px;
            overflow: hidden;
            background: #ffffff;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .card-header {
            background: linear-gradient(135deg, #064e3b 0%, #0f766e 100%);
            color: #ffffff;
            padding: 10px 16px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
          }
          .school-badge {
            font-size: 11px;
            color: #a7f3d0;
            font-weight: 700;
          }
          .card-title {
            font-size: 17px;
            font-weight: 900;
          }
          .meta-pill {
            background: rgba(255, 255, 255, 0.16);
            border: 1px solid rgba(255, 255, 255, 0.3);
            padding: 4px 10px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 700;
            white-space: nowrap;
          }
          .card-body {
            padding: 12px 16px;
            display: flex;
            flex-direction: column;
            gap: 10px;
          }
          .student-strip {
            display: flex;
            flex-wrap: wrap;
            gap: 8px 20px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 10px;
            padding: 8px 12px;
            font-size: 12px;
          }
          .student-strip .lbl {
            color: #64748b;
            font-weight: 600;
          }
          .credentials-row {
            display: flex;
            gap: 14px;
            align-items: stretch;
          }
          .credentials-info {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 8px;
          }
          .code-box {
            background: #ecfdf5;
            border: 2px dashed #059669;
            border-radius: 12px;
            padding: 8px 12px;
            text-align: center;
          }
          .link-box {
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            border-radius: 10px;
            padding: 7px 12px;
            text-align: center;
          }
          .box-label {
            font-size: 10px;
            font-weight: 700;
            color: #475569;
            margin-bottom: 2px;
          }
          .code-value {
            font-family: 'Courier New', monospace;
            font-size: 26px;
            font-weight: 900;
            letter-spacing: 5px;
            color: #064e3b;
          }
          .link-value {
            font-family: 'Courier New', monospace;
            font-size: 12px;
            font-weight: 700;
            color: #0f172a;
            word-break: break-all;
          }
          .qr-box {
            width: 155px;
            flex-shrink: 0;
            background: #ffffff;
            border: 1.5px solid #cbd5e1;
            border-radius: 12px;
            padding: 8px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
          }
          .qr-frame {
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .qr-caption {
            font-size: 9.5px;
            font-weight: 700;
            color: #065f46;
            margin-top: 4px;
            line-height: 1.3;
          }
          .guide-box {
            background: #fffbeb;
            border: 1px solid #fde68a;
            border-radius: 10px;
            padding: 8px 12px;
          }
          .guide-title {
            font-size: 11.5px;
            font-weight: 800;
            color: #92400e;
            margin-bottom: 4px;
          }
          .guide-steps {
            margin: 0;
            padding-right: 18px;
            font-size: 10.5px;
            color: #334155;
            line-height: 1.55;
          }
          .guide-steps li {
            margin-bottom: 2px;
          }
          .inline-url, .inline-code {
            font-family: 'Courier New', monospace;
            font-weight: 800;
            background: #ffffff;
            padding: 0 5px;
            border-radius: 4px;
            border: 1px solid #e2e8f0;
            color: #0f172a;
          }
          .card-footer {
            background: #f8fafc;
            border-top: 1px solid #e2e8f0;
            padding: 6px 14px;
            text-align: center;
            font-size: 10px;
            font-weight: 700;
            color: #475569;
          }
          @media print {
            .parent-card:nth-child(2n) {
              page-break-after: always;
              break-after: page;
            }
          }
        </style>
      </head>
      <body>
        <div class="cards-wrapper">
          ${cardsHtml}
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 400);
          };
        </script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const previewStudent = selectedStudents[0] || students[0];
  const previewTeacherNames = previewStudent
    ? Array.from(new Set([
        previewStudent.teacherId,
        ...(Array.isArray(previewStudent.teacherIds) ? previewStudent.teacherIds : [])
      ].filter(Boolean)))
        .map(id => teachers.find(t => t.id === id)?.name)
        .filter(Boolean)
        .join('، ')
    : '';

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[80] flex items-center justify-center p-3 sm:p-4" onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden border border-emerald-100"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/15 border border-white/20">
              <QrCode size={22} className="text-emerald-300" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg">
                طباعة بطاقة كود الوالدين (QR + الرابط + الشرح)
              </h3>
              <p className="text-xs text-emerald-200/80">
                {students.length > 1
                  ? `تم تحديد ${selectedStudents.length} من أصل ${students.length} طالب للطباعة (بطاقتان في كل صفحة A4)`
                  : `جاهزة للطباعة والتسليم لولي أمر الطالب: ${previewStudent?.name || ''}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs sm:text-sm shadow-lg transition-all active:scale-95"
            >
              <Printer size={16} />
              <span>طباعة ({selectedStudents.length})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 bg-slate-50">
          {/* Portal Link & QR Options Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Link2 size={15} className="text-emerald-600" />
                <span>عنوان رابط المنصة المطبوع في البطاقة ورمز QR:</span>
              </label>
              {portalUrl !== defaultOrigin && (
                <button
                  type="button"
                  onClick={resetToCurrentUrl}
                  className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-1 self-start sm:self-auto"
                >
                  <RotateCcw size={12} />
                  استعادة الرابط الحالي ({defaultOrigin})
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                dir="ltr"
                value={portalUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://sidi-touati.vercel.app"
                className="flex-1 px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono bg-slate-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeDirectQrParam}
                  onChange={(e) => setIncludeDirectQrParam(e.target.checked)}
                  className="accent-emerald-600 w-4 h-4"
                />
                <span>فتح ملف الطالب تلقائياً عند مسح QR</span>
              </label>
            </div>
          </div>

          {/* Multi-student selection list (only shown when batch >= 2) */}
          {students.length > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <span className="text-xs font-bold text-slate-700">
                  اختر الطلبة المراد طباعة بطاقاتهم ({selectedStudents.length} / {students.length}):
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  >
                    تحديد الكل
                  </button>
                  <button
                    type="button"
                    onClick={deselectAll}
                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                  >
                    إلغاء التحديد
                  </button>
                </div>
              </div>
              <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {students.map((st) => {
                  const checked = selectedIds.includes(st.id);
                  return (
                    <button
                      type="button"
                      key={st.id}
                      onClick={() => toggleSelect(st.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-all text-right ${
                        checked
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {checked ? <CheckSquare size={14} className="text-emerald-600 flex-shrink-0" /> : <Square size={14} className="text-slate-400 flex-shrink-0" />}
                        <span className="truncate">{st.name}</span>
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 flex-shrink-0">
                        {st.code || '---'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Card Preview */}
          {previewStudent && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 font-bold px-1">
                <span>معاينة البطاقة الجاهزة للطباعة {students.length > 1 ? `(نموذج للطالب: ${previewStudent.name})` : ''}:</span>
                <span className="text-emerald-700">A4 Print-Ready</span>
              </div>

              <div className="paper-preview bg-white rounded-2xl border-2 border-emerald-800 shadow-lg overflow-hidden">
                {/* Card Header */}
                <div className="bg-gradient-to-r from-emerald-900 to-teal-800 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-white/15">
                      <BookOpen size={20} className="text-emerald-200" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-emerald-200">مدرسة سيدي تواتي لتعليم القرآن الكريم</p>
                      <h4 className="text-base sm:text-lg font-black">بطاقة الدخول إلى بوابة الوالدين</h4>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold">
                    {previewStudent.branch || 'المدرسة'}{previewStudent.level ? ` • ${previewStudent.level}` : ''}{previewStudent.shariaGroup ? ` (${previewStudent.shariaGroup})` : ''}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-5 space-y-4">
                  {/* Student Details Strip */}
                  <div className="flex flex-wrap gap-x-6 gap-y-1.5 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-700">
                    <div>
                      <span className="text-slate-500">الطالب(ة): </span>
                      <strong className="text-slate-900">{previewStudent.name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">ولي الأمر: </span>
                      <strong className="text-slate-900">{previewStudent.parentName || 'ولي الأمر المحترم'}</strong>
                    </div>
                    {previewTeacherNames && (
                      <div>
                        <span className="text-slate-500">الأستاذ: </span>
                        <strong className="text-slate-900">{previewTeacherNames}</strong>
                      </div>
                    )}
                  </div>

                  {/* Code + Link + QR */}
                  <div className="flex flex-col sm:flex-row gap-4 items-stretch">
                    <div className="flex-1 flex flex-col justify-between gap-3">
                      <div className="bg-emerald-50 border-2 border-dashed border-emerald-600 rounded-2xl p-3.5 text-center">
                        <p className="text-[11px] font-bold text-emerald-800 flex items-center justify-center gap-1.5 mb-1">
                          <KeyRound size={13} />
                          <span>كود الدخول الخاص بالطالب (رمز المتابعة)</span>
                        </p>
                        <p className="font-mono text-3xl font-black tracking-[0.25em] text-emerald-950">
                          {previewStudent.code || '------'}
                        </p>
                      </div>

                      <div className="bg-slate-100 border border-slate-200 rounded-xl p-3 text-center">
                        <p className="text-[11px] font-bold text-slate-600 mb-0.5">رابط المنصة (Adresse du site)</p>
                        <p dir="ltr" className="font-mono text-xs sm:text-sm font-bold text-slate-900 break-all">
                          {cleanBaseUrl}
                        </p>
                      </div>
                    </div>

                    {/* QR Box */}
                    <div className="sm:w-44 bg-white border-2 border-slate-200 rounded-2xl p-3 flex flex-col items-center justify-center text-center shadow-inner">
                      <div
                        className="rounded-lg overflow-hidden"
                        dangerouslySetInnerHTML={{ __html: getQrMarkupSafe(previewStudent.code || '') }}
                      />
                      <p className="text-[10px] font-bold text-emerald-800 mt-1.5 flex items-center gap-1">
                        <Smartphone size={12} />
                        <span>امسح الكود بكاميرا الهاتف</span>
                      </p>
                    </div>
                  </div>

                  {/* Instructions Box */}
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                    <h5 className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                      <CheckCircle2 size={15} className="text-amber-700" />
                      <span>طريقة الدخول إلى فضاء الأولياء (بوابة الوالدين):</span>
                    </h5>
                    <ol className="list-decimal pr-5 space-y-1 text-xs text-slate-700 leading-relaxed">
                      <li>
                        <strong>الطريقة السريعة (QR):</strong> افتح كاميرا الهاتف ووجّهها نحو رمز <strong>QR</strong> أعلاه، ثم اضغط على الرابط الظاهر لفتح صفحة الطالب مباشرة.
                      </li>
                      <li>
                        <strong>الطريقة اليدوية:</strong> افتح المتصفح وانتقل إلى الرابط{' '}
                        <span dir="ltr" className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-amber-200 text-slate-900">
                          {cleanBaseUrl}
                        </span>
                      </li>
                      <li>
                        اضغط على تبويب <strong>«بوابة الوالدين»</strong>، ثم أدخل كود الطالب (
                        <span className="font-mono font-black text-emerald-800 bg-white px-1.5 py-0.5 rounded border border-amber-200">
                          {previewStudent.code || '------'}
                        </span>
                        ) واضغط على <strong>«الدخول ومتابعة درجات الحفظ والحضور»</strong>.
                      </li>
                    </ol>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 text-center text-[11px] font-bold text-slate-500">
                  متابعة الحفظ والمراجعة • سجل الحضور والغياب • نتائج السبر • الشارات • الاشتراكات السنوية
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ParentCodeCard;
