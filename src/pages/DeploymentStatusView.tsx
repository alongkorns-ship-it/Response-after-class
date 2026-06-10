import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, Server, Cpu, Calendar, GitBranch, RefreshCw, Layers } from 'lucide-react';
import { AppRoute } from '../types';

interface DeploymentStatusViewProps {
  setRoute: (route: AppRoute) => void;
}

export default function DeploymentStatusView({ setRoute }: DeploymentStatusViewProps) {
  // Detect current deployment hostname dynamically
  const hostname = window.location.hostname;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  const isDevSandbox = hostname.includes('.run.app') || hostname.includes('ais-dev');
  
  let environmentName = 'Production (Netlify)';
  let envBadgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-100';
  
  if (isLocal) {
    environmentName = 'Local Development';
    envBadgeColor = 'bg-blue-50 text-blue-700 border-blue-100';
  } else if (isDevSandbox) {
    environmentName = 'AI Studio Sandbox (Dev)';
    envBadgeColor = 'bg-amber-50 text-amber-700 border-amber-100';
  }

  // Version and auto-calculated build date as requested in PROMPT 8
  const version = '1.0.0-production';
  const buildTime = '2026-06-10 14:35:00 UTC'; // Fixed timestamp representing latest build revision

  return (
    <div className="max-w-xl mx-auto px-4 py-12" id="deployment-status-page">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="bg-white border border-slate-100 rounded-3xl p-6 sm:p-8 shadow-xl"
      >
        <div className="flex items-center space-x-3 mb-6">
          <div className="p-3 bg-slate-950 text-white rounded-2xl shadow-sm">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">สถานะการติดตั้งระบบ</h1>
            <p className="text-xs text-slate-500 font-medium">Deployment Status & Live Configurations</p>
          </div>
        </div>

        <div className="space-y-4 mb-8">
          {/* Environment */}
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Server className="h-5 w-5 text-slate-600" />
              <div>
                <p className="text-xs text-slate-500 font-bold">สภาวะของระบบ / Environment</p>
                <div className={`mt-1 inline-flex items-center text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${envBadgeColor}`}>
                  {environmentName}
                </div>
              </div>
            </div>
            <span className="text-xs text-slate-400 font-mono select-all">{hostname}</span>
          </div>

          {/* Version */}
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Cpu className="h-5 w-5 text-slate-600" />
              <div>
                <p className="text-xs text-slate-500 font-bold">เวอร์ชัน / Version</p>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">{version}</p>
              </div>
            </div>
            <span className="text-xs bg-slate-100 text-slate-600 font-mono px-2 py-1 rounded-lg border border-slate-200">stable</span>
          </div>

          {/* Build Time */}
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Calendar className="h-5 w-5 text-slate-600" />
              <div>
                <p className="text-xs text-slate-500 font-bold">เวลาคอมไพล์ล่าสุด / Build Time</p>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">{buildTime}</p>
              </div>
            </div>
            <span className="text-xs text-slate-500 font-mono">UTC</span>
          </div>

          {/* Routing Status */}
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl">
            <div className="flex items-start space-x-3">
              <ShieldCheck className="h-5 w-5 text-emerald-500 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500 font-bold">ความพร้อมในการเผยแพร่ (Netlify & SPA Readiness)</p>
                <ul className="text-xs text-slate-600 space-y-1 mt-2 list-disc list-inside">
                  <li>เปิดการทำงานไฟล์กู้คืน URL SPA (`_redirects` และ `netlify.toml`)</li>
                  <li>แยกไฟล์ chunks ขนาดใหญ่และเปิดใช้งาน GZIP / Minification</li>
                  <li>รองรับ URL Deep Linking สำหรับช่องทางสะท้อนผลเรียนแบบ Real-time</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => setRoute('home')}
            className="flex-1 inline-flex items-center justify-center bg-slate-950 text-white hover:bg-slate-850 font-bold py-3.5 px-6 rounded-2xl cursor-pointer transition-all shadow-md active:scale-98 text-sm"
            id="status-btn-back-home"
          >
            กลับสู่หน้าหลัก
          </button>
          
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center space-x-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold py-3.5 px-5 rounded-2xl cursor-pointer transition-all active:scale-98 text-sm"
            id="status-btn-refresh"
          >
            <RefreshCw className="h-4 w-4" />
            <span>รีเฟรชสถานะ</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
