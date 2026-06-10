import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Play, LogIn, ArrowRight, BookOpen, Clock, AlertCircle, Sparkles, CheckCircle, Shield, LogOut, UserCheck, GraduationCap, ArrowLeftRight, QrCode } from 'lucide-react';
import { db, logoutUser, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { AppRoute } from '../types';
import { User } from 'firebase/auth';
import QrScannerModal from '../components/QrScannerModal';

interface HomeViewProps {
  setRoute: (route: AppRoute) => void;
  setJoinCode: (code: string) => void;
  user: User | null;
  userRole: 'instructor' | 'student' | null;
  loadingAuth: boolean;
  onLoginWithRole: (role: 'instructor' | 'student') => void;
}

export default function HomeView({ 
  setRoute, 
  setJoinCode, 
  user, 
  userRole, 
  loadingAuth,
  onLoginWithRole 
}: HomeViewProps) {
  const [pinCode, setPinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isQrOpen, setIsQrOpen] = useState(false);

  const handleScanSuccess = async (scannedPin: string) => {
    setPinCode(scannedPin);
    setError(null);
    setLoading(true);
    try {
      const sessionRef = doc(db, 'sessions', scannedPin);
      const sessionSnap = await getDoc(sessionRef);

      if (!sessionSnap.exists()) {
        setError('ไม่พบคาบเรียนรหัสนี้ (Session Not Found) คิวอาร์โค้ดอาจเก่าหรืออ้างอิงผิดพลาด');
        setLoading(false);
        return;
      }

      const sessionData = sessionSnap.data();
      if (sessionData.status !== 'active' && sessionData.status !== 'open') {
        setError('คลาสห้องเรียนนี้ปิดการตอบสะท้อนผลเรียนรู้แล้ว');
        setLoading(false);
        return;
      }

      setJoinCode(scannedPin);
      setRoute('join');
    } catch (err) {
      setLoading(false);
      try {
        handleFirestoreError(err, OperationType.GET, `sessions/${scannedPin}`);
      } catch (wrappedError: any) {
        setError('เกิดข้อผิดพลาดในการเชื่อมต่อคลาสเรียนผ่านทาง QR Code');
      }
    }
  };

  const handleJoinSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Guard to ensure logged in as student
    if (!user || userRole !== 'student') {
      setError('กรุณาลงชื่อเข้าใช้งานบัญชีนักศึกษาก่อนเริ่มทำสะท้อนผล');
      return;
    }

    const cleanPin = pinCode.trim();
    if (cleanPin.length !== 6) {
      setError('กรุณากรอกรหัสเข้าเรียนให้ครบบริบูรณ์ 6 หลัก');
      return;
    }

    setLoading(true);
    try {
      const sessionRef = doc(db, 'sessions', cleanPin);
      const sessionSnap = await getDoc(sessionRef);

      if (!sessionSnap.exists()) {
        setError('ไม่พบคลาสเรียนรหัสนี้ กรุณาตรวจสอบความถูกต้องจากผู้สอนอีกครั้ง');
        setLoading(false);
        return;
      }

      const sessionData = sessionSnap.data();
      if (sessionData.status !== 'active') {
        setError('คลาสเรียนนี้ได้ปิดการตอบสะท้อนผลเรียนรู้แล้ว');
        setLoading(false);
        return;
      }

      setJoinCode(cleanPin);
      setRoute('join');
    } catch (err) {
      setLoading(false);
      try {
        handleFirestoreError(err, OperationType.GET, `sessions/${cleanPin}`);
      } catch (wrappedError: any) {
        setError('เกิดข้อผิดพลาดในการเชื่อมต่อกรุณาลองใหม่อีกครั้ง');
      }
    }
  };

  const handleSignOutAndReset = async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.error(err);
    }
  };

  const testimonials = [
    { name: "อาจารย์ สมชาย (ผู้สอนวิชาคอมพิวเตอร์)", text: "ตั้งแต่ใช้งานระบบนี้ ผมรู้เลยว่าหัวข้อเรื่องเขียนโค้ดลูปเด็กยังไม่เก็ต ทำให้เตรียมชีทติวเสริมตรงจุดทันที" },
    { name: "น้องพลอย (นักศึกษาชั้นปีที่ 2)", text: "ชอบมากค่ะ ได้สะท้อนสิ่งที่ติดขัดแบบไม่ต้องเขินอาย มีประโยชน์กว่าทำประเมินปลายเทอมเยอะเลย" }
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:py-16 md:py-20" id="home-view-container">
      {/* Hero Section */}
      <div className="text-center mb-12 sm:mb-20" id="hero-banner">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center space-x-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider mb-6"
        >
          <Sparkles className="h-4 w-4 text-blue-500 animate-pulse" />
          <span>เครื่องมือประเมินในห้องเรียนระดับปัญญาชน</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight mb-6"
        >
          ระบบสะท้อนผล<span className="text-blue-600">หลังเรียน</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-lg sm:text-xl md:text-2xl text-slate-500 max-w-2xl mx-auto font-light leading-relaxed mb-10"
        >
          ให้อาจารย์เข้าใจว่านักศึกษาเรียนรู้และติดขัดตรงไหนได้อย่างแม่นยำและเรียลไทม์
        </motion.p>
      </div>

      {/* Main Action Panels */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch mb-16" id="home-actions-grid">
        
        {/* Student Section - Enter PIN Code */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="md:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col justify-between"
          id="student-join-panel"
        >
          <div>
            <div className="flex items-center space-x-3 mb-6">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                <BookOpen className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">เข้าสำหรับนักศึกษา</h2>
                <p className="text-sm text-slate-400">ลงชื่อเข้าใช้ด้วยบัญชี Google เพื่อทำแบบสะท้อนผล</p>
              </div>
            </div>

            {/* If NOT logged in as Student */}
            {(!user || userRole !== 'student') ? (
              <div className="space-y-6 py-4" id="student-auth-prompt">
                <div className="bg-blue-50/50 rounded-2xl p-4 sm:p-5 border border-blue-100/50">
                  <div className="flex items-start space-x-3">
                    <Shield className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">ลงชื่อเข้าเรียนด้วยบัญชีผู้ใช้</h4>
                      <p className="text-xs text-slate-500 leading-relaxed mt-1">
                        เพื่อให้ผลสะท้อนของผู้เรียนได้รับการเชื่อมโยงและระบุตัวตนถูกต้อง ระบบจะจัดเก็บข้อมูลผ่านบัญชี Google ของท่าน
                      </p>
                    </div>
                  </div>
                </div>

                {user && userRole === 'instructor' && (
                  <div className="bg-amber-50 border border-amber-100 rounded-xl p-3.5 text-xs text-amber-700 flex items-center space-x-2">
                    <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                    <span>คุณกำลังลงชื่อเข้าใช้ด้วยตำแหน่ง <strong>อาจารย์</strong> หากประสงค์จะเข้าร่วมฐานะผู้เรียนเพื่อตอบสะท้อนผล กรุณาลงชื่อออกหรือสลับบัญชีผู้เรียนด้านล่าง</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onLoginWithRole('student')}
                  disabled={loadingAuth}
                  className="w-full flex items-center justify-between bg-blue-600 text-white py-3.5 px-6 rounded-2xl hover:bg-blue-700 font-bold cursor-pointer transition-all duration-300 shadow-lg shadow-blue-200"
                  id="student-sign-in-action"
                >
                  <span>เข้าสู่ระบบด้วย Google Account</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            ) : (
              // If logged in as Student
              <div className="space-y-6 py-4" id="student-logged-in-panel">
                <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200/40 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-medium">สิทธิ์นักศึกษาได้รับการตรวจเรียบร้อย</p>
                      <p className="text-sm font-bold text-slate-800 leading-none mt-0.5">{user.displayName || user.email}</p>
                    </div>
                  </div>
                  <button 
                    type="button"
                    onClick={handleSignOutAndReset}
                    className="text-xs font-semibold text-rose-500 hover:text-rose-700 flex items-center space-x-1 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                    id="btn-student-logout-switch"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>สลับบัญชี</span>
                  </button>
                </div>

                <form onSubmit={handleJoinSession} className="space-y-4">
                  <div>
                    <label htmlFor="pin-input" className="block text-xs font-bold text-slate-500 mb-2 uppercase">
                      พิมพ์รหัสห้องเรียน / PIN คลาสเรียน (6 หลัก)
                    </label>
                    <input
                      id="pin-input"
                      type="text"
                      placeholder="ป้อนรหัส 6 หลัก เช่น 102456"
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      disabled={loading}
                      className="w-full text-center tracking-widest text-2xl font-bold py-3.5 px-6 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all duration-300"
                    />
                  </div>

                  <div className="flex items-center space-x-3 my-2">
                    <div className="h-px bg-slate-200 flex-grow"></div>
                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">หรือ (Or)</span>
                    <div className="h-px bg-slate-200 flex-grow"></div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsQrOpen(true)}
                    className="w-full flex items-center justify-center space-x-2 bg-slate-50 border border-slate-200 hover:bg-slate-100/90 text-slate-700 font-bold py-3 px-6 rounded-2xl cursor-pointer transition-colors"
                    id="student-scan-qr-btn"
                  >
                    <QrCode className="h-5 w-5 text-blue-600 animate-pulse shrink-0" />
                    <span>สแกน QR Code เข้าประเมินผล</span>
                  </button>

                  {error && (
                    <div className="flex items-center space-x-2 bg-rose-50 border border-rose-100 text-rose-600 p-4 rounded-xl text-sm" id="pin-error-alert">
                      <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                      <p>{error}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || pinCode.length !== 6}
                    className="w-full flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-lg py-3.5 px-6 rounded-2xl cursor-pointer transition-all hover:translate-y-[-2px] disabled:translate-y-0 active:translate-y-0 shadow-lg shadow-blue-200 disabled:shadow-none"
                    id="student-submit-pin"
                  >
                    {loading ? (
                      <>
                        <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>กำลังเข้าสู่คลาสเรียน...</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-5 w-5 fill-white" />
                        <span>เริ่มทำสะท้อนผลหลังเรียน</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Quick instructions */}
          <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between text-[11px] text-slate-400 w-full">
            <span className="flex items-center space-x-1">
              <Clock className="h-3.5 w-3.5 text-slate-300 animate-pulse" />
              <span>ใช้เวลาให้ข้อมูลเพียง 3 นาที</span>
            </span>
            <span className="flex items-center space-x-1">
              <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
              <span>ข้อมูลได้รับการคุ้มครองสิทธิ์</span>
            </span>
          </div>
        </motion.div>

        {/* Teacher Section - Log In */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="md:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 text-white flex flex-col justify-between shadow-xl shadow-slate-900/10"
          id="teacher-portal-panel"
        >
          <div>
            <div className="bg-white/10 text-blue-400 p-3 rounded-2xl w-max mb-6">
              <LogIn className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold mb-2">เข้าสำหรับอาจารย์ผู้สอน</h2>
            <p className="text-slate-300 text-xs leading-relaxed mb-6">
              เข้าสะสมสถิติวัดคุณภาพการสอน สร้างคลาสเรียน ถอดรหัสคำถาม คัดกรองและประเมินผลสะท้อนสัมฤทธิ์ภาพคุณค่าการเรียนรู้สดเรียลไทม์
            </p>
          </div>

          <div className="space-y-4">
            {user && userRole === 'instructor' ? (
              <div className="space-y-3" id="teacher-authenticated-actions">
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-slate-400">อาจารย์ผู้อำนวยการสอน</p>
                    <p className="text-sm font-bold text-white truncate max-w-[150px]">{user.displayName}</p>
                  </div>
                  <button 
                    onClick={handleSignOutAndReset}
                    className="text-xs text-rose-400 hover:text-rose-300 flex items-center space-x-1 hover:bg-white/5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>ออกระบบ</span>
                  </button>
                </div>

                <button
                  onClick={() => setRoute('dashboard')}
                  className="w-full flex items-center justify-between bg-blue-600 text-white py-3.5 px-6 rounded-2xl hover:bg-blue-700 font-bold cursor-pointer transition-all duration-300 shadow-md transform hover:-translate-y-0.5"
                  id="teacher-go-dashboard"
                >
                  <span>เข้าสู่แดชบอร์ดชั้นเรียน</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {user && userRole === 'student' && (
                  <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-[10px] text-slate-300">
                    * คุณกำลังใช้งานระบบสิทธิ์นักเรียน หากประสงค์จะเข้าใช้หน้าอาจารย์ กรุณาสลับบัญชี
                  </div>
                )}
                
                <button
                  onClick={() => onLoginWithRole('instructor')}
                  disabled={loadingAuth}
                  className="w-full flex items-center justify-between bg-white text-slate-800 py-3.5 px-6 rounded-2xl hover:bg-blue-50 font-bold cursor-pointer transition-all duration-300 shadow-sm active:scale-98"
                  id="teacher-sign-in-action"
                >
                  <span>เข้าสู่ระบบด้วย Google</span>
                  <ArrowRight className="h-5 w-5 text-blue-600" />
                </button>
              </div>
            )}
            
            <p className="text-[10px] text-center text-slate-400">
              ล็อกอินและจัดเก็บข้อมูลคลาสร่วมกับ Firebase Spark (ฟรี)
            </p>
          </div>
        </motion.div>

      </div>

      {/* Testimonials / Dynamic Live Feed example */}
      <div className="bg-slate-50/50 rounded-3xl p-6 sm:p-8 border border-slate-150" id="testimonials-box">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6 text-center">เสียงสะท้อนจากผู้ใช้จริง</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {testimonials.map((test, index) => (
            <div key={index} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
              <p className="text-slate-600 text-sm italic leading-relaxed">"{test.text}"</p>
              <div className="mt-4 flex items-center space-x-2">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                <p className="text-xs font-bold text-slate-800">{test.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <QrScannerModal 
        isOpen={isQrOpen} 
        onClose={() => setIsQrOpen(false)} 
        onScanSuccess={handleScanSuccess} 
      />
    </div>
  );
}
