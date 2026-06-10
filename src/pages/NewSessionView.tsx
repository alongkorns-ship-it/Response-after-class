import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PlusCircle, Info, HelpCircle, ArrowRight, Check, Copy, ExternalLink, 
  Calendar, BookOpen, QrCode, FileText, CheckCircle2, ChevronRight, Home
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, parseAppError, AppErrorInfo } from '../firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { AppRoute, Session } from '../types';
import { User } from 'firebase/auth';

interface NewSessionViewProps {
  setRoute: (route: AppRoute) => void;
  user: User | null;
  setSelectedSessionId: (id: string) => void;
}

export default function NewSessionView({ setRoute, user, setSelectedSessionId }: NewSessionViewProps) {
  // Get today's local date in YYYY-MM-DD
  const getTodayString = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [courseName, setCourseName] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayString());
  
  const [q1, setQ1] = useState('1. วันนี้เข้าใจเรื่องอะไรมากที่สุด?');
  const [q2, setQ2] = useState('2. วันนี้ยังงงหรือไม่เข้าใจเรื่องอะไร?');
  const [q3, setQ3] = useState('3. สิ่งที่เรียนวันนี้สามารถนำไปใช้กับธุรกิจ การเรียน หรือชีวิตจริงได้อย่างไร?');
  const [q4, setQ4] = useState('4. ให้คะแนนความเข้าใจของตัวเอง 1–5');
  const [q5, setQ5] = useState('5. ให้คะแนนความน่าสนใจของกิจกรรมวันนี้ 1–5');
  const [q6, setQ6] = useState('6. อยากให้อาจารย์อธิบายเพิ่มเรื่องอะไรในคาบหน้า?');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<AppErrorInfo | null>(null);
  
  // Success state container
  const [createdSession, setCreatedSession] = useState<Session | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Helper code generator
  const generatePin = () => {
    return Math.floor(100000 + Math.random() * 900000).toString(); // Generates 6 digits
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('กรุณาลงชื่อเข้าใช้งานก่อนทำกิจกรรมนี้');
      return;
    }

    // Validation: Do not allow blank fields
    if (!courseName.trim()) {
      setError('กรุณากรอกข้อมูล "รายวิชา"');
      return;
    }
    if (!title.trim()) {
      setError('กรุณากรอกข้อมูล "ชื่อคาบ"');
      return;
    }
    if (!date.trim()) {
      setError('กรุณาระบุ "วันที่จัดคาบเรียน"');
      return;
    }

    setLoading(true);
    setError(null);

    const code = generatePin();
    const computedLink = `${window.location.origin}/#/join/${code}`;

    try {
      // Setup payload matching our expanded Session Schema
      const sessionPayload = {
        id: code,
        title: title.trim(),
        courseName: courseName.trim(),
        sessionCode: code,
        sessionLink: computedLink,
        createdBy: user.uid,
        code: code,
        teacherId: user.uid, // Keep for backward-compatibility
        status: 'open', // Store status as 'open' as requested
        createdAt: serverTimestamp(),
        q1: q1.trim(),
        q2: q2.trim(),
        q3: q3.trim(),
        q4: q4.trim(),
        q5: q5.trim(),
        q6: q6.trim(),
        date: date
      };

      // Set document with id = code for fast lookups
      await setDoc(doc(db, 'sessions', code), sessionPayload);
      
      // Update local state to trigger the QR/Share Card layout
      setCreatedSession(sessionPayload as unknown as Session);
      setSelectedSessionId(code);
    } catch (err) {
      console.error(err);
      setLoading(false);
      try {
        handleFirestoreError(err, OperationType.CREATE, `sessions/${code}`);
      } catch (wrappedError: any) {
        const parsed = parseAppError(wrappedError);
        setErrorDetail(parsed);
        setError(parsed.message);
      }
    }
  };

  const copyLinkToClipboard = () => {
    if (!createdSession) return;
    navigator.clipboard.writeText(createdSession.sessionLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyCodeToClipboard = () => {
    if (!createdSession) return;
    navigator.clipboard.writeText(createdSession.sessionCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Convert Date string for gorgeous display (e.g., 2026-06-10 to readable Thai form)
  const formatThaiDate = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const months = [
        'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
        'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
      ];
      const thaiYear = parseInt(parts[0]) + 543;
      return `${parseInt(parts[2])} ${months[parseInt(parts[1]) - 1]} ${thaiYear}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8" id="new-session-view-container">
      {/* Back button */}
      <div className="mb-6">
        <button
          onClick={() => setRoute('dashboard')}
          className="text-slate-500 hover:text-slate-800 text-sm font-medium flex items-center space-x-1 cursor-pointer"
          id="btn-back-dashboard"
        >
          <span>← ย้อนกลับไปหน้าแดชบอร์ด</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        {!createdSession ? (
          // STATE 1: Create Session Form
          <motion.div
            key="creation-form"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-100 shadow-xl shadow-slate-100/40"
            id="session-form-card"
          >
            <div className="flex items-center space-x-3 mb-8">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                <PlusCircle className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800">สร้างคาบเรียนใหม่</h1>
                <p className="text-sm text-slate-400">กำหนดรายละเอียดรายวิชา วันที่ และชุดคำถามสะท้อนผล</p>
              </div>
            </div>

            {errorDetail ? (
              <div className="bg-rose-50 border border-rose-150 p-4 rounded-2xl text-left space-y-1 mb-6" id="new-session-error">
                <div className="flex items-center space-x-2 text-rose-800 font-extrabold text-sm">
                  <Info className="h-4.5 w-4.5 text-rose-600 shrink-0" />
                  <span>{errorDetail.title}</span>
                </div>
                <p className="text-xs text-rose-600 leading-normal font-medium">{errorDetail.message}</p>
              </div>
            ) : error ? (
              <div className="bg-rose-50 border border-rose-100 text-rose-600 p-4 rounded-xl text-sm mb-6 flex items-center space-x-2" id="new-session-error">
                <Info className="h-4.5 w-4.5 shrink-0" />
                <p>{error}</p>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Core Information Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Course Name Field */}
                <div className="md:col-span-2">
                  <label htmlFor="session-course-name" className="block text-sm font-bold text-slate-700 mb-2">
                    รายวิชา / ชื่อวิชา <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <BookOpen className="h-4.5 w-4.5" />
                    </div>
                    <input
                      id="session-course-name"
                      type="text"
                      required
                      placeholder="เช่น INT-201 การออกแบบสถาปัตยกรรมซอฟต์แวร์"
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                {/* Session Title Field */}
                <div>
                  <label htmlFor="session-title" className="block text-sm font-bold text-slate-700 mb-2 font-sans">
                    ชื่อคาบเรียน / หัวข้อสอน <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <FileText className="h-4.5 w-4.5" />
                    </div>
                    <input
                      id="session-title"
                      type="text"
                      required
                      placeholder="เช่น บทเรียนที่ 4: RESTful API & Microservices"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                {/* Session Date Field */}
                <div>
                  <label htmlFor="session-date" className="block text-sm font-bold text-slate-700 mb-2">
                    วันที่จัดคาบเรียน <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Calendar className="h-4.5 w-4.5" />
                    </div>
                    <input
                      id="session-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Question Settings Section */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-2">
                  <HelpCircle className="h-4 w-4" />
                  <span>ปรับแต่งหัวข้อคำถามสะท้อนผลเรียนรู้ (Active Learning)</span>
                </h3>
                
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-xs text-slate-500 font-normal leading-relaxed mb-6">
                  ระบบจัดเตรียมเทมเพลตคำถามมาตรฐานสากลเพื่อการทบทวนความเข้าใจเชิงวิชาการไว้ให้อัตโนมัติ สามารถแก้ข้อความเพื่อปรับแต่งได้ตามความเหมาะสม
                </div>

                <div className="space-y-4">
                  {/* Question 1 */}
                  <div>
                    <label htmlFor="q1-input" className="block text-xs font-semibold text-slate-500 mb-1">
                      คำถามที่ 1: เข้าใจมากที่สุด
                    </label>
                    <input
                      id="q1-input"
                      type="text"
                      required
                      value={q1}
                      onChange={(e) => setQ1(e.target.value)}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 bg-white"
                    />
                  </div>

                  {/* Question 2 */}
                  <div>
                    <label htmlFor="q2-input" className="block text-xs font-semibold text-slate-500 mb-1">
                      คำถามที่ 2: ยังงงหรือไม่เข้าใจ
                    </label>
                    <input
                      id="q2-input"
                      type="text"
                      required
                      value={q2}
                      onChange={(e) => setQ2(e.target.value)}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 bg-white"
                    />
                  </div>

                  {/* Question 3 */}
                  <div>
                    <label htmlFor="q3-input" className="block text-xs font-semibold text-slate-500 mb-1">
                      คำถามที่ 3: การประยุกต์ใช้ในชีวิต/ธุรกิจ/การเรียน
                    </label>
                    <input
                      id="q3-input"
                      type="text"
                      required
                      value={q3}
                      onChange={(e) => setQ3(e.target.value)}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 bg-white"
                    />
                  </div>

                  {/* Question 4 */}
                  <div>
                    <label htmlFor="q4-input" className="block text-xs font-semibold text-slate-500 mb-1">
                      คำถามที่ 4: คะแนนความเข้าใจส่วนตัว (ประเมิน 1-5 ดาว)
                    </label>
                    <input
                      id="q4-input"
                      type="text"
                      required
                      value={q4}
                      onChange={(e) => setQ4(e.target.value)}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 bg-white"
                    />
                  </div>

                  {/* Question 5 */}
                  <div>
                    <label htmlFor="q5-input" className="block text-xs font-semibold text-slate-500 mb-1">
                      คำถามที่ 5: คะแนนความน่าสนใจกิจกรรมวันนี้ (ประเมิน 1-5 ดาว)
                    </label>
                    <input
                      id="q5-input"
                      type="text"
                      required
                      value={q5}
                      onChange={(e) => setQ5(e.target.value)}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 bg-white"
                    />
                  </div>

                  {/* Question 6 */}
                  <div>
                    <label htmlFor="q6-input" className="block text-xs font-semibold text-slate-500 mb-1">
                      คำถามที่ 6: หัวข้อเรื่องที่อยากให้อธิบายเพิ่มในคาบหน้า
                    </label>
                    <input
                      id="q6-input"
                      type="text"
                      required
                      value={q6}
                      onChange={(e) => setQ6(e.target.value)}
                      className="w-full py-2.5 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-600 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Submit triggers */}
              <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-6 rounded-2xl transition-all shadow-lg shadow-blue-200/50 cursor-pointer disabled:bg-slate-200 disabled:shadow-none"
                  id="btn-confirm-create-session"
                >
                  {loading ? (
                    <>
                      <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>กำลังสร้างคาบเรียน...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-5 w-5" />
                      <span>บันทึกและสร้างคาบเรียน</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('dashboard')}
                  className="bg-slate-50 border border-slate-100 hover:bg-slate-100 text-slate-600 py-3.5 px-6 rounded-xl font-semibold cursor-pointer transition-colors"
                  id="btn-cancel-create-session"
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          </motion.div>
        ) : (
          // STATE 2: Success showcase (รหัสคาบ + QR Code + Copy Link + เปิดหน้าตอบ)
          <motion.div
            key="success-display"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white rounded-3xl p-6 sm:p-10 border border-emerald-100 shadow-2xl relative"
            id="session-success-card"
          >
            {/* Celebration status banner */}
            <div className="flex items-center space-x-3 mb-8 pb-6 border-b border-slate-100 text-left">
              <div className="p-3 bg-emerald-500 text-white rounded-2xl shadow-sm shadow-emerald-200 animate-bounce">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-wider mb-1 inline-block">
                  บันทึกสำเร็จ
                </span>
                <h1 className="text-2xl font-black text-slate-800 tracking-tight">สร้างคาบเรียนสะท้อนผลสำมะเร็จจริง!</h1>
              </div>
            </div>

            {/* Session details overview card */}
            <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-100 mb-8 text-left space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">ชื่อวิชา / รายวิชา</p>
                  <p className="font-bold text-slate-800 text-base">{createdSession.courseName}</p>
                </div>
                <span className="text-xs bg-slate-200 text-slate-600 px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap">
                  {formatThaiDate(createdSession.date || '')}
                </span>
              </div>
              <div>
                <p className="text-xs text-slate-400 font-medium">คาบเรียน / หัวข้อสอน</p>
                <p className="font-semibold text-slate-600 text-sm">{createdSession.title}</p>
              </div>
            </div>

            {/* Main Interactive Share Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center border border-slate-100 rounded-3xl p-6 bg-gradient-to-tr from-slate-50 via-white to-white shadow-sm mb-8">
              
              {/* Left Column: QR Code Container */}
              <div className="flex flex-col items-center justify-center space-y-3">
                <div className="p-4 bg-white border border-slate-100 rounded-3xl shadow-sm inline-block">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${window.location.origin}/?join=${createdSession.sessionCode}`)}`} 
                    alt="คิวอาร์โค้ดสำหรับนักเรียนเข้าตอบ"
                    className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
                    id="session-qr-code-img"
                  />
                </div>
                <div className="flex items-center space-x-1.5 text-xs text-slate-500 font-medium">
                  <QrCode className="h-4 w-4 text-slate-400" />
                  <span>สแกน QR Code เพื่อข้ามหน้าและกรอกข้อมูลทันที</span>
                </div>
              </div>

              {/* Right Column: Code and Share Controls */}
              <div className="space-y-6 text-left border-t md:border-t-0 md:border-l border-slate-100 pt-6 md:pt-0 md:pl-8">
                <div>
                  <p className="text-xs font-bold text-blue-700 mb-1 uppercase tracking-wider">รหัสคาบเรียน (PIN เข้าตอบ)</p>
                  <div className="flex items-center space-x-2">
                    <span className="text-4xl font-extrabold text-blue-800 tracking-wider font-mono">{createdSession.sessionCode}</span>
                    <button
                      onClick={copyCodeToClipboard}
                      className="bg-white hover:bg-slate-50 text-slate-600 p-2 rounded-xl border border-slate-200 cursor-pointer shadow-sm active:scale-95 transition-all"
                      title="คัดลอกรหัสเข้าเรียน"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  {copiedCode && <span className="text-[10px] text-emerald-600 font-bold mt-1 block">✓ คัดลอกรหัสสำเร็จ!</span>}
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">ลิงก์ประเมินสำหรับแชร์</p>
                  <div className="flex items-center space-x-2">
                    <input 
                      type="text" 
                      readOnly 
                      value={createdSession.sessionLink}
                      className="bg-slate-50 border border-slate-200 text-slate-500 rounded-xl px-3 py-2 text-xs w-full focus:outline-none"
                    />
                    <button
                      onClick={copyLinkToClipboard}
                      className="bg-blue-600 hover:bg-blue-700 text-white p-2 px-3 rounded-xl cursor-pointer shadow-sm active:scale-95 transition-all text-xs font-bold shrink-0"
                    >
                      {copiedLink ? 'คัดลอกแล้ว!' : 'คัดลอกลิงก์'}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <a
                    href={createdSession.sessionLink}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl shadow-md transition-all text-sm group"
                    id="btn-open-student-view"
                  >
                    <span>เปิดหน้าตอบ (Student Answering)</span>
                    <ExternalLink className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                  </a>
                </div>
              </div>

            </div>

            {/* Navigation Triggers */}
            <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4">
              <button
                onClick={() => setRoute('dashboard')}
                className="flex-1 inline-flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-6 rounded-2xl cursor-pointer shadow-lg shadow-blue-200/40 transition-all text-base"
                id="btn-go-to-dashboard-success"
              >
                <span>ไปที่หน้าแดชบอร์ดสรุปผลเรียนรู้</span>
                <ChevronRight className="h-5 w-5" />
              </button>
              <button
                onClick={() => {
                  setCourseName('');
                  setTitle('');
                  setCreatedSession(null);
                }}
                className="bg-slate-50 border border-slate-150 hover:bg-slate-100 text-slate-600 py-3.5 px-6 rounded-2xl font-bold cursor-pointer transition-colors text-sm"
              >
                สร้างคาบเรียนอื่นเพิ่ม
              </button>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
