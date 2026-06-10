import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { BookOpen, User as UserIcon, Send, Sparkles, CheckCircle2, AlertTriangle, Key, LogIn } from 'lucide-react';
import { db, handleFirestoreError, OperationType, parseAppError, AppErrorInfo } from '../firebase';
import { doc, getDoc, setDoc, collection, addDoc, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { Session, StudentResponse, AppRoute } from '../types';
import { User } from 'firebase/auth';

interface JoinViewProps {
  setRoute: (route: AppRoute) => void;
  joinCode: string;
  setJoinCode: (code: string) => void;
  user?: User | null;
  userRole?: 'instructor' | 'student' | null;
  loadingAuth?: boolean;
  onLoginWithRole?: (role: 'instructor' | 'student') => void;
}

export default function JoinView({ 
  setRoute, 
  joinCode, 
  setJoinCode, 
  user,
  userRole,
  loadingAuth,
  onLoginWithRole
}: JoinViewProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [pinEntry, setPinEntry] = useState(joinCode || '');
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Submission checks
  const [checkingSubmission, setCheckingSubmission] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  // Form states
  const studentName = user?.displayName || '';
  const studentEmail = user?.email || '';
  const [studentId, setStudentId] = useState('');
  const [r1, setR1] = useState('');
  const [r2, setR2] = useState('');
  const [r3, setR3] = useState('');
  const [r4, setR4] = useState<number>(3); // Slider default in the middle (3)
  const [r5, setR5] = useState<number>(3); // Slider default in the middle (3)
  const [r6, setR6] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fetchErrorDetail, setFetchErrorDetail] = useState<AppErrorInfo | null>(null);
  const [submitErrorDetail, setSubmitErrorDetail] = useState<AppErrorInfo | null>(null);

  // Thai Buddhist Era Date Formatter
  const formatThaiDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const year = parseInt(parts[0]) + 543; // Conversion
      const months = [
        'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
        'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
      ];
      const month = months[parseInt(parts[1]) - 1];
      const day = parseInt(parts[2]);
      return `${day} ${month} ${year}`;
    } catch (e) {
      return dateStr;
    }
  };

  // Fetch session details
  const fetchSession = async (codeToFetch: string) => {
    if (!codeToFetch || codeToFetch.length !== 6) return;
    setLoading(true);
    setFetchError(null);
    try {
      const docRef = doc(db, 'sessions', codeToFetch);
      const snapshot = await getDoc(docRef);
      if (snapshot.exists()) {
        const data = snapshot.data();
        setSession({ id: snapshot.id, ...data } as Session);
        setJoinCode(codeToFetch);
      } else {
        setRoute('session-not-found');
      }
    } catch (err) {
      console.error(err);
      try {
        handleFirestoreError(err, OperationType.GET, `sessions/${codeToFetch}`);
      } catch (e: any) {
        const parsed = parseAppError(e);
        setFetchErrorDetail(parsed);
        setFetchError(parsed.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (joinCode) {
      fetchSession(joinCode);
    }
  }, [joinCode]);

  // Check unique student response
  useEffect(() => {
    const checkPreviousSubmission = async () => {
      if (!session || !user) return;
      setCheckingSubmission(true);
      try {
        const docRef = doc(db, 'sessions', session.id, 'responses', user.uid);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setAlreadySubmitted(true);
        } else {
          setAlreadySubmitted(false);
        }
      } catch (err) {
        console.error("Error checking submission history:", err);
      } finally {
        setCheckingSubmission(false);
      }
    };

    checkPreviousSubmission();
  }, [session, user]);

  const handleFetchOnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinEntry.length === 6) {
      fetchSession(pinEntry);
    } else {
      setFetchError('กรุณากรอกรหัส PIN ให้ครบถ้วน 6 หลัก');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitErrorDetail(null);

    if (!session || !user) return;

    // Word trimming
    const r1Clean = r1.trim();
    const r2Clean = r2.trim();
    const r3Clean = r3.trim();
    const r6Clean = r6.trim();

    // Input bounds validation (10 - 500 chars)
    if (r1Clean.length < 10 || r1Clean.length > 500) {
      setSubmitError('ความยาวคำตอบวิชาที่เข้าใจมากที่สุด ต้องอยู่ระหว่าง 10 - 500 ตัวอักษร');
      return;
    }
    if (r2Clean.length < 10 || r2Clean.length > 500) {
      setSubmitError('ความยาวคำตอบประเด็นที่ยังเรียนรู้สงสัย ต้องอยู่ระหว่าง 10 - 500 ตัวอักษร');
      return;
    }
    if (r3Clean.length < 10 || r3Clean.length > 500) {
      setSubmitError('ความยาวคำตอบแนวทางประยุกต์ใช้ในธุรกิจและชีวิตจริง ต้องอยู่ระหว่าง 10 - 500 ตัวอักษร');
      return;
    }
    if (r6Clean.length < 10 || r6Clean.length > 500) {
      setSubmitError('ความยาวคำตอบเรื่องที่อยู่อาจารย์อธิบายเพิ่มเติม ต้องอยู่ระหว่าง 10 - 500 ตัวอักษร');
      return;
    }

    if (r4 < 1 || r4 > 5 || r5 < 1 || r5 > 5) {
      setSubmitError('กรุณาระบุคะแนนความประเมินค่าความเข้าใจ 1-5');
      return;
    }

    setSubmitting(true);

    try {
      // Submitting subcollection document: sessions/{sessionId}/responses/{responseId}
      const responsePayload = {
        sessionId: session.id,
        studentUid: user.uid,
        studentEmail: studentEmail,
        studentName: studentName,
        studentId: studentId.trim(),
        learned: r1Clean,
        confused: r2Clean,
        application: r3Clean,
        confidence: r4,
        submittedAt: serverTimestamp(),
        // Backwards compatibility keys
        r1: r1Clean,
        r2: r2Clean,
        r3: r3Clean,
        r4: r4,
        r5: r5,
        r6: r6Clean,
        createdAt: serverTimestamp()
      };

      const responseRef = doc(db, 'sessions', session.id, 'responses', user.uid);
      await setDoc(responseRef, responsePayload);

      setSubmitted(true);
      setSubmitting(false);
    } catch (err) {
      console.error(err);
      setSubmitting(false);
      try {
        handleFirestoreError(err, OperationType.CREATE, `sessions/${session.id}/responses/${user.uid}`);
      } catch (wrappedError: any) {
        const parsed = parseAppError(wrappedError);
        setSubmitErrorDetail(parsed);
        setSubmitError(parsed.message);
      }
    }
  };

  // Google Login Gate Screen (if not authenticated)
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-12" id="join-login-required">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xl text-center"
        >
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-6 mx-auto">
            <BookOpen className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">ลงชื่อเข้าเรียนก่อนสะท้อนผล</h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            เพื่อให้สิทธิ์คำตอบและการสะท้อนความเห็นของผู้เรียนได้รับการยืนยันอย่างเป็นทางการ กรุณาลงชื่อเข้าใช้งานด้วยบัญชี Google ของท่าน
          </p>

          <button
            type="button"
            onClick={() => onLoginWithRole?.('student')}
            disabled={loadingAuth}
            className="w-full flex items-center justify-center space-x-3 bg-slate-950 text-white hover:bg-slate-800 font-bold py-4 px-6 rounded-2xl cursor-pointer transition-all hover:shadow-lg shadow-slate-900/15"
          >
            {loadingAuth ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <LogIn className="h-5 w-5" />
                <span>ลงชื่อเข้าใช้งานด้วย Google</span>
              </>
            )}
          </button>
        </motion.div>
      </div>
    );
  }

  // Successfully submitted screen
  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center" id="submission-success-page">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-100 shadow-xl shadow-slate-100/50 flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mb-6 shadow-md shadow-emerald-100">
            <CheckCircle2 className="h-12 w-12" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-4 font-sans tracking-tight">ส่งแบบสะท้อนผลสำเร็จ!</h1>
          <p className="text-slate-500 text-sm sm:text-base leading-relaxed max-w-md mb-8">
            ขอขอบคุณคุณ <span className="font-bold text-blue-600">{studentName}</span> ที่ได้ช่วยแชร์สะท้อนเสียงสัมฤทธิ์เรียนรู้ในคาบเรียน <strong className="text-slate-700">"{session?.title}"</strong> เรียบร้อยแล้ว
          </p>

          <button
            onClick={() => {
              setRoute('home');
              setJoinCode('');
              setPinEntry('');
              setSession(null);
              setStudentId('');
              setR1('');
              setR2('');
              setR3('');
              setR4(3);
              setR5(3);
              setR6('');
              setSubmitted(false);
            }}
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3.5 px-8 rounded-xl transition-colors cursor-pointer text-sm"
            id="btn-return-home"
          >
            กลับสู่หน้าหลัก
          </button>
        </motion.div>
      </div>
    );
  }

  // Session gate / PIN screen
  if (!session) {
    return (
      <div className="max-w-md mx-auto px-4 py-12" id="join-request-page">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xl"
        >
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
              <Key className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 font-sans tracking-tight">กรอกรหัสเข้าคาบเรียน</h2>
              <p className="text-xs text-slate-500 font-mono">กรุณาระบุรหัสเพื่อเปิดดูคำถามห้องเรียนสะท้อนผล</p>
            </div>
          </div>

          <form onSubmit={handleFetchOnSubmit} className="space-y-4">
            <div>
              <input
                type="text"
                maxLength={6}
                placeholder="กรอก PIN 6 หลัก"
                value={pinEntry}
                onChange={(e) => setPinEntry(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full text-center text-xl font-bold py-3.5 px-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-slate-300"
              />
            </div>

            {fetchErrorDetail ? (
              <div className="bg-rose-50 border border-rose-150 p-4 rounded-2xl text-left space-y-1">
                <div className="flex items-center space-x-2 text-rose-800 font-extrabold text-sm">
                  <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
                  <span>{fetchErrorDetail.title}</span>
                </div>
                <p className="text-xs text-rose-600 leading-normal font-medium">{fetchErrorDetail.message}</p>
              </div>
            ) : fetchError ? (
              <div className="bg-rose-50 border border-rose-100 text-rose-600 p-3.5 rounded-lg text-xs flex items-center space-x-2">
                <AlertTriangle className="h-4.5 w-4.5 text-rose-500 shrink-0" />
                <p>{fetchError}</p>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading || pinEntry.length !== 6}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-bold py-3 px-4 rounded-2xl transition-all shadow-lg shadow-blue-200/50 cursor-pointer text-sm"
            >
              {loading ? (
                <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto"></div>
              ) : (
                'ยืนยันรหัสเข้าห้องเรียน'
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  // CLOSED Session screen
  if (session.status === 'closed') {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center" id="session-closed-page1">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl flex flex-col items-center"
        >
          <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mb-6">
            <AlertTriangle className="h-8 w-8" />
          </div>
          
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">ห้องเรียนสถานะปิดรับสายสะท้อน</span>
          <h1 className="text-2xl font-bold text-slate-800 mt-2 mb-1">{session.title}</h1>
          <p className="text-xs text-slate-400 font-medium mb-4">{session.courseName} • {formatThaiDate(session.date || '')}</p>
          
          <div className="bg-rose-50/50 border border-rose-100/55 rounded-2xl p-4 w-full mb-6 max-w-sm">
            <p className="text-sm font-bold text-rose-700">คาบนี้ปิดรับคำตอบแล้ว</p>
            <p className="text-xs text-rose-500 font-medium mt-1">อาจารย์ผู้ควบคุมระบบได้สั่งปิดตู้รับข้อความสะท้อนการเรียนรู้ปัญญาคุณแล้ว</p>
          </div>

          <button
            onClick={() => {
              setRoute('home');
              setSession(null);
              setJoinCode('');
            }}
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 px-6 rounded-xl transition-all text-sm cursor-pointer"
          >
            กลับสู่หน้าหลัก
          </button>
        </motion.div>
      </div>
    );
  }

  // ALREADY SUBMITTED Screen
  if (alreadySubmitted) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center" id="session-already-submitted-page1">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl flex flex-col items-center"
        >
          <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">บันทึกข้อมูลเรียบร้อย</span>
          <h1 className="text-2xl font-semibold text-slate-800 mt-2 mb-1 font-sans">{session.title}</h1>
          <p className="text-xs text-slate-400 font-medium mb-4">{session.courseName} • {formatThaiDate(session.date || '')}</p>
          
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 w-full mb-6 max-w-sm">
            <p className="text-sm font-bold text-indigo-700">คุณส่งคำตอบของคาบนี้แล้ว</p>
            <p className="text-xs text-slate-500 mt-1">คุณได้ส่งประเมินผลการเรียนรู้ของบทเรียนคลาสรูมรหัสนี้แล้ว ระบบสงวนสิทธิ์การส่งคำตอบได้เพียงครั้งเดียวต่อท่าน</p>
          </div>

          <button
            onClick={() => {
              setRoute('home');
              setSession(null);
              setJoinCode('');
            }}
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 px-6 rounded-xl transition-all text-sm cursor-pointer"
          >
            กลับสู่หน้าหลัก
          </button>
        </motion.div>
      </div>
    );
  }

  // checking submission check state spinner
  if (checkingSubmission) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center" id="checking-submission-spinner">
        <div className="h-8 w-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-sm text-slate-500 font-medium">กำลังตรวจสอบสิทธิ์การแชร์สะท้อนผล...</p>
      </div>
    );
  }

  // FORM Screen
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 animate-fadeIn" id="reflection-form-page">
      <div className="mb-6 flex justify-between items-center">
        <button
          onClick={() => {
            setSession(null);
            setJoinCode('');
          }}
          className="text-slate-500 hover:text-slate-800 text-sm font-semibold flex items-center space-x-1 cursor-pointer"
          id="btn-quit-session"
        >
          <span>← ย้อนกลับไปกรอกรหัสใหม่</span>
        </button>
        <span className="bg-blue-50 text-blue-700 font-bold px-3.5 py-1 rounded-full text-xs font-mono">
          PIN: {session.id}
        </span>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden"
      >
        {/* Class Header Banner */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 sm:p-8 text-white">
          <div className="flex items-center space-x-2 bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-semibold w-max mb-3">
            <Sparkles className="h-3.5 w-3.5 text-blue-200" />
            <span>กระดาษกิจกรรมบันทึกสะท้อนผล (Reflection Paper)</span>
          </div>
          <p className="text-[11px] text-blue-100/90 font-bold tracking-wide uppercase">{session.courseName}</p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight mb-1 font-sans">{session.title}</h1>
          <p className="text-white/85 text-xs">
            วันจัดคาบเรียนเรียนรู้: {formatThaiDate(session.date || '')}
          </p>
        </div>

        {/* Core Form Questionnaire */}
        <form onSubmit={handleFormSubmit} className="p-6 sm:p-8 space-y-6">
          {submitErrorDetail ? (
            <div className="bg-rose-50 border border-rose-150 p-4 rounded-2xl text-left space-y-1" id="submit-error-bubble">
              <div className="flex items-center space-x-2 text-rose-800 font-extrabold text-sm">
                <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
                <span>{submitErrorDetail.title}</span>
              </div>
              <p className="text-xs text-rose-600 leading-normal font-medium">{submitErrorDetail.message}</p>
            </div>
          ) : submitError ? (
            <div className="bg-rose-50 border border-rose-100 text-rose-600 p-4 rounded-xl text-sm flex items-center space-x-2" id="submit-error-bubble">
              <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0" />
              <p>{submitError}</p>
            </div>
          ) : null}

          {/* Section: Student credentials (readonly) */}
          <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200/40 space-y-4">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">สิทธิ์ข้อมูลผู้บันทึกความจำ (Readonly)</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase">
                  ชื่อ-นามสกุล นักศึกษา
                </label>
                <div className="mt-1 relative rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <UserIcon className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={studentName}
                    className="w-full pl-9 pr-3 py-2 bg-slate-100 border border-slate-200/50 text-slate-500 text-sm rounded-lg focus:outline-none cursor-not-allowed font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase">
                  อีเมลสิทธิ์มหาวิทยาลัย
                </label>
                <input
                  type="email"
                  readOnly
                  value={studentEmail}
                  className="w-full mt-1 px-3 py-2 bg-slate-100 border border-slate-200/50 text-slate-500 text-sm rounded-lg focus:outline-none cursor-not-allowed font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="student-id" className="block text-[11px] font-bold text-slate-500 mb-1">
                รหัสนักศึกษา (กรอกความสมัครใจ)
              </label>
              <input
                id="student-id"
                type="text"
                placeholder="เช่น 166XXXXXXXX"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.replace(/[^0-9]/g, '').slice(0, 50))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm text-slate-700 bg-white"
              />
            </div>
          </div>

          {/* Part: Reflection questions inputs */}
          <div className="space-y-6 pt-4 border-t border-slate-50">
            
            {/* Q1 */}
            <div className="space-y-1">
              <label htmlFor="r1" className="block text-sm font-bold text-slate-700">
                {session.q1 || "1. วันนี้เข้าใจเรื่องอะไรมากที่สุด?"} <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-400">ระบุหัวข้อที่เข้าใจเด่นชัดพร้อมบอกเหตุผลความเข้าใจ</p>
              <textarea
                id="r1"
                rows={3}
                required
                minLength={10}
                maxLength={500}
                placeholder="อธิบายสิ่งที่คุณเรียนรู้ได้ดียิ่งในคาบนี้ (ความยาว 10 - 500 อักษร)"
                value={r1}
                onChange={(e) => setR1(e.target.value)}
                className="w-full mt-1.5 py-3 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400 text-sm leading-relaxed"
              ></textarea>
              <div className="flex justify-between text-[10px] mt-0.5 font-bold">
                <span className={r1.trim().length >= 10 && r1.trim().length <= 500 ? "text-emerald-600" : "text-rose-500"}>
                  {r1.trim().length < 10 ? "ต้องการอย่างน้อย 10 ตัวอักษร" : r1.trim().length > 500 ? "ยาวเกินกำหนด" : "ความยาวที่บันทึกถูกต้อง"}
                </span>
                <span className="text-slate-400">
                  {r1.trim().length}/500 ตัวอักษร
                </span>
              </div>
            </div>

            {/* Q2 */}
            <div className="space-y-1">
              <label htmlFor="r2" className="block text-sm font-bold text-slate-700">
                {session.q2 || "2. วันนี้ยังงงหรือไม่เข้าใจเรื่องอะไร?"} <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-400">บอกส่วนที่ยังสับสน สงสัย หรือมีความไม่แน่ใจตกค้าง</p>
              <textarea
                id="r2"
                rows={3}
                required
                minLength={10}
                maxLength={500}
                placeholder="ระบุจุดที่ติดขัดอยากพัฒนาสิทธิปัญญาหรือยังเรียนรู้งงอยู่บ้าง (ความยาว 10 - 500 อักษร)"
                value={r2}
                onChange={(e) => setR2(e.target.value)}
                className="w-full mt-1.5 py-3 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400 text-sm leading-relaxed"
              ></textarea>
              <div className="flex justify-between text-[10px] mt-0.5 font-bold">
                <span className={r2.trim().length >= 10 && r2.trim().length <= 500 ? "text-emerald-600" : "text-rose-500"}>
                  {r2.trim().length < 10 ? "ต้องการอย่างน้อย 10 ตัวอักษร" : r2.trim().length > 500 ? "ยาวเกินกำหนด" : "ความยาวที่บันทึกถูกต้อง"}
                </span>
                <span className="text-slate-400">
                  {r2.trim().length}/500 ตัวอักษร
                </span>
              </div>
            </div>

            {/* Q3 */}
            <div className="space-y-1">
              <label htmlFor="r3" className="block text-sm font-bold text-slate-700">
                {session.q3 || "3. สิ่งที่เรียนวันนี้สามารถนำไปใช้กับธุรกิจ การเรียน หรือชีวิตจริงได้อย่างไร?"} <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-400">อธิบายวิสัยที่จะน้อมนำความรู้ไปร่วมประยุกต์ปฏิบัติ</p>
              <textarea
                id="r3"
                rows={3}
                required
                minLength={10}
                maxLength={500}
                placeholder="ระบุตัวอย่างแนวทางการประยุกต์ใช้ในอุตสาหกรรม การเรียนต่อ หรือแก้ไขปัญหาทั่วไป (ความยาว 10 - 500 อักษร)"
                value={r3}
                onChange={(e) => setR3(e.target.value)}
                className="w-full mt-1.5 py-3 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400 text-sm leading-relaxed"
              ></textarea>
              <div className="flex justify-between text-[10px] mt-0.5 font-bold">
                <span className={r3.trim().length >= 10 && r3.trim().length <= 500 ? "text-emerald-600" : "text-rose-500"}>
                  {r3.trim().length < 10 ? "ต้องการอย่างน้อย 10 ตัวอักษร" : r3.trim().length > 500 ? "ยาวเกินกำหนด" : "ความยาวที่บันทึกถูกต้อง"}
                </span>
                <span className="text-slate-400">
                  {r3.trim().length}/500 ตัวอักษร
                </span>
              </div>
            </div>

            {/* Q4 Rating Slider */}
            <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/40 space-y-3">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">
                    {session.q4 || "4. ให้คะแนนความเข้าใจของตัวเอง 1–5"} <span className="text-rose-500">*</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">เลื่อนระดับสไลเดอร์ตามความมั่นใจของคุณ</p>
                </div>
                <span className="text-lg font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full font-mono">
                  {r4} / 5 คะแนน
                </span>
              </div>
              <div className="relative pt-4 pb-2">
                <input
                  id="r4-slider"
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={r4}
                  onChange={(e) => setR4(parseInt(e.target.value))}
                  className="w-full h-2.5 bg-slate-205 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-bold mt-2">
                  <span>1 = ยังไม่มั่นใจ</span>
                  <span>2</span>
                  <span>3</span>
                  <span>4</span>
                  <span>5 = มั่นใจมาก</span>
                </div>
              </div>
            </div>

            {/* Q5 Rating Slider */}
            <div className="bg-slate-50/70 rounded-2xl p-5 border border-slate-200/40 space-y-3">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">
                    {session.q5 || "5. ให้คะแนนความน่าสนใจของกิจกรรมวันนี้ 1–5"} <span className="text-rose-500">*</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">เลื่อนเฉลี่ยความเด่นกิจกรรม ความสนุก หรือความอยากมีส่วนร่วมวันนี้</p>
                </div>
                <span className="text-lg font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full font-mono">
                  {r5} / 5 คะแนน
                </span>
              </div>
              <div className="relative pt-4 pb-2">
                <input
                  id="r5-slider"
                  type="range"
                  min="1"
                  max="5"
                  step="1"
                  value={r5}
                  onChange={(e) => setR5(parseInt(e.target.value))}
                  className="w-full h-2.5 bg-slate-205 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                />
                <div className="flex justify-between text-[11px] text-slate-400 font-bold mt-2">
                  <span>1 = น้อยที่สุด</span>
                  <span>2</span>
                  <span>3</span>
                  <span>4</span>
                  <span>5 = สนุกมาก</span>
                </div>
              </div>
            </div>

            {/* Q6 */}
            <div className="space-y-1">
              <label htmlFor="r6" className="block text-sm font-bold text-slate-700">
                {session.q6 || "6. อยากให้อาจารย์อธิบายเพิ่มเรื่องอะไรในคาบหน้า?"} <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-400">ระบุหัวข้อที่ต้องการเน้นซ้ำ (หรือพิมพ์ 'ไม่มีประเด็นเพิ่มเติม' หากเข้าใจดีหมดแล้ว)</p>
              <textarea
                id="r6"
                rows={3}
                required
                minLength={10}
                maxLength={500}
                placeholder="ระบุความประสงค์สนับสนุนเรียนซ่อมเสริมในคาบสัปดาห์ถัดไป (ความยาว 10 - 500 อักษร)"
                value={r6}
                onChange={(e) => setR6(e.target.value)}
                className="w-full mt-1.5 py-3 px-4 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700 placeholder:text-slate-400 text-sm leading-relaxed"
              ></textarea>
              <div className="flex justify-between text-[10px] mt-0.5 font-bold">
                <span className={r6.trim().length >= 10 && r6.trim().length <= 500 ? "text-emerald-600" : "text-rose-500"}>
                  {r6.trim().length < 10 ? "ต้องการอย่างน้อย 10 ตัวอักษร" : r6.trim().length > 500 ? "ยาวเกินกำหนด" : "ความยาวที่บันทึกถูกต้อง"}
                </span>
                <span className="text-slate-400">
                  {r6.trim().length}/500 ตัวอักษร
                </span>
              </div>
            </div>

          </div>

          {/* Form Submit Footer */}
          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <span className="text-xs text-slate-400 italic">ขอบพระคุณคุณงามความสุจริตทางวิชาการและเสียงสะท้อนปัญญาชน</span>
            <button
              type="submit"
              disabled={
                submitting ||
                r1.trim().length < 10 || r1.trim().length > 500 ||
                r2.trim().length < 10 || r2.trim().length > 500 ||
                r3.trim().length < 10 || r3.trim().length > 500 ||
                r6.trim().length < 10 || r6.trim().length > 500
              }
              className="w-full sm:w-auto flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-2xl transition-all shadow-lg shadow-blue-200/50 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none"
              id="btn-submit-answers"
            >
              {submitting ? (
                <>
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>กำลังบันทึกส่งสะท้อน...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>บันทึกและส่งรายงานเรียนรู้</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
