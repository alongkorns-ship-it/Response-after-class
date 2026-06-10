import React from 'react';
import { motion } from 'motion/react';
import { FileQuestion, ShieldAlert, Search, RefreshCw, ArrowLeft, Home } from 'lucide-react';
import { AppRoute } from '../types';

interface ErrorViewProps {
  type: '404' | 'unauthorized' | 'session-not-found';
  setRoute: (route: AppRoute) => void;
  joinCode?: string;
  onRetry?: () => void;
}

export default function ErrorView({ type, setRoute, joinCode, onRetry }: ErrorViewProps) {
  const renderContent = () => {
    switch (type) {
      case '404':
        return (
          <div className="text-center" id="error-view-404">
            <div className="w-20 h-20 bg-rose-50 border border-rose-100 rounded-3xl flex items-center justify-center text-rose-500 mx-auto mb-6 shadow-sm">
              <FileQuestion className="h-10 w-10 animate-pulse" />
            </div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-3">404</h1>
            <h2 className="text-xl font-bold text-slate-800 mb-2">ไม่พบหน้าเว็บที่คุณต้องการ</h2>
            <p className="text-slate-500 text-sm leading-relaxed max-w-sm mx-auto mb-8">
              ขออภัย ลิงก์ที่คุณใช้งานอาจไม่ถูกต้องหรือหน้านี้อาจถูกย้ายไปที่อื่นเรียบร้อยแล้ว
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <button
                onClick={() => setRoute('home')}
                className="inline-flex items-center justify-center space-x-2 bg-slate-950 text-white hover:bg-slate-850 font-bold py-3.5 px-6 rounded-2xl cursor-pointer transition-all shadow-md active:scale-98"
                id="404-btn-back-home"
              >
                <Home className="h-4 w-4" />
                <span>กลับสู่หน้าหลัก</span>
              </button>
            </div>
          </div>
        );

      case 'unauthorized':
        return (
          <div className="text-center" id="error-view-unauthorized">
            <div className="w-20 h-20 bg-amber-50 border border-amber-100 rounded-3xl flex items-center justify-center text-amber-500 mx-auto mb-6 shadow-sm">
              <ShieldAlert className="h-10 w-10 animate-bounce" />
            </div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-3">401</h1>
            <h2 className="text-xl font-bold text-slate-800 mb-2">ไม่ได้รับสิทธิ์เข้าใช้งานระบบ (Unauthorized)</h2>
            <p className="text-slate-500 text-sm leading-relaxed max-w-sm mx-auto mb-8">
              บัญชีอีเมลของคุณไม่ผ่านเกณฑ์การเข้าถึงสำหรับส่วนผู้สอน หรือคุณยังไม่ได้ทำการตรวจสอบสิทธิ์ด้วยกระบวนการล็อกอิน Google
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <button
                onClick={() => setRoute('home')}
                className="inline-flex items-center justify-center space-x-2 bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold py-3.5 px-6 rounded-2xl cursor-pointer transition-all active:scale-98"
                id="unauth-btn-back-home"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>ย้อนกลับไปล็อกอิน</span>
              </button>
            </div>
          </div>
        );

      case 'session-not-found':
        return (
          <div className="text-center" id="error-view-session-not-found">
            <div className="w-20 h-20 bg-indigo-50 border border-indigo-100 rounded-3xl flex items-center justify-center text-indigo-500 mx-auto mb-6 shadow-sm">
              <Search className="h-10 w-10" />
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-3">ไม่พบคาบเรียน</h1>
            <h2 className="text-xl font-bold text-slate-850 mb-2">
              {joinCode ? `รหัส PIN "${joinCode}" ไม่ปรากฏในระบบ` : 'ไม่พบคลาสเรียนที่คุณระบุ'}
            </h2>
            <p className="text-slate-500 text-sm leading-relaxed max-w-sm mx-auto mb-8">
              กรุณาขอรหัสผ่าน PIN 6 หลักชุดใหม่จากผู้สอน หรือตรวจสอบให้อีกครั้งผ่าน QR Code ประจำคาบเรียน
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <button
                onClick={() => setRoute('home')}
                className="inline-flex items-center justify-center space-x-2 bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold py-3.5 px-6 rounded-2xl cursor-pointer transition-all active:scale-98"
                id="session-notfound-btn-back-home"
              >
                <Home className="h-4 w-4" />
                <span>กลับหน้าหลัก</span>
              </button>
              <button
                onClick={() => setRoute('join')}
                className="inline-flex items-center justify-center space-x-2 bg-slate-950 text-white hover:bg-slate-850 font-bold py-3.5 px-6 rounded-2xl cursor-pointer transition-all shadow-md active:scale-98"
                id="session-notfound-btn-retry"
              >
                <RefreshCw className="h-4 w-4" />
                <span>ลองป้อนรหัสใหม่</span>
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-20 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2 }}
        className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl w-full"
      >
        {renderContent()}
      </motion.div>
    </div>
  );
}
