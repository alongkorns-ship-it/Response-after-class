import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GraduationCap, Menu, X, LogIn, LogOut, LayoutDashboard, PlusCircle, Home, ShieldCheck } from 'lucide-react';
import { logoutUser } from '../firebase';
import { AppRoute } from '../types';
import { User } from 'firebase/auth';

interface HeaderProps {
  currentRoute: AppRoute;
  setRoute: (route: AppRoute) => void;
  user: User | null;
  userRole: 'instructor' | 'student' | null;
  loadingAuth: boolean;
  onLoginWithRole: (role: 'instructor' | 'student') => void;
}

export default function Header({ 
  currentRoute, 
  setRoute, 
  user, 
  userRole, 
  loadingAuth, 
  onLoginWithRole 
}: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);

  const navigates = (route: AppRoute) => {
    setRoute(route);
    setIsOpen(false);
  };

  const handleLogin = async () => {
    onLoginWithRole('instructor');
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigates('home');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm" id="main-app-header">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo and Brand */}
          <div 
            className="flex items-center space-x-3 cursor-pointer group" 
            onClick={() => navigates('home')}
            id="brand-logo-container"
          >
            <div className="bg-blue-600 text-white p-2.5 rounded-xl shadow-md shadow-blue-100 group-hover:bg-blue-700 transition-colors">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <span className="text-lg font-bold text-slate-800 tracking-tight block sm:inline">
                ประเมินผลการเรียนรู้
              </span>
              <span className="text-xs text-blue-600 font-semibold block -mt-1 sm:mt-0">
                Reflection After Class
              </span>
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center space-x-6" id="desktop-navigation">
            <button 
              onClick={() => navigates('home')}
              className={`flex items-center space-x-2 text-sm font-medium transition-colors cursor-pointer py-1.5 px-3 rounded-lg ${currentRoute === 'home' ? 'text-blue-600 bg-blue-50/70 border border-blue-100/50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
              id="nav-link-home"
            >
              <Home className="h-4 w-4" />
              <span>หน้าแรก</span>
            </button>

            {user && userRole === 'instructor' && (
              <>
                <button 
                  onClick={() => navigates('dashboard')}
                  className={`flex items-center space-x-2 text-sm font-medium transition-colors cursor-pointer py-1.5 px-3 rounded-lg ${currentRoute === 'dashboard' ? 'text-blue-600 bg-blue-50/70 border border-blue-100/50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
                  id="nav-link-dashboard"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>แดชบอร์ดอาจารย์</span>
                </button>
                <button 
                  onClick={() => navigates('new-session')}
                  className={`flex items-center space-x-2 text-sm font-medium transition-colors cursor-pointer py-1.5 px-3 rounded-lg ${currentRoute === 'new-session' ? 'text-blue-600 bg-blue-50/70 border border-blue-100/50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}`}
                  id="nav-link-new"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>สร้างคาบเรียนใหม่</span>
                </button>
              </>
            )}

            {/* Auth Section */}
            <div className="border-l border-slate-100 pl-6 flex items-center space-x-4">
              {loadingAuth ? (
                <div className="h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              ) : user ? (
                <div className="flex items-center space-x-3" id="user-profile-menu">
                  <img 
                    src={user.photoURL || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80'} 
                    alt={user.displayName || 'User'} 
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full border border-slate-200"
                  />
                  <div className="text-left hidden lg:block">
                    <div className="flex items-center space-x-1">
                      <p className="text-xs font-semibold text-slate-800 leading-none">{user.displayName}</p>
                      {userRole === 'student' ? (
                        <span className="bg-blue-50 text-[9px] text-blue-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tight">Student</span>
                      ) : (
                        <span className="bg-emerald-50 text-[9px] text-emerald-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tight">Instructor</span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-none mt-1">{user.email}</p>
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="flex items-center space-x-1.5 text-xs text-rose-500 font-medium hover:text-rose-700 hover:bg-rose-50 px-2 py-1.5 rounded-lg transition-colors cursor-pointer"
                    id="btn-logout"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleLogin}
                  className="flex items-center space-x-2 bg-blue-600 text-white hover:bg-blue-700 text-sm font-bold py-2.5 px-5 rounded-2xl transition-all shadow-lg shadow-blue-200 cursor-pointer text-nowrap"
                  id="btn-login"
                >
                  <LogIn className="h-4 w-4" />
                  <span>เข้าสู่ระบบ (อาจารย์)</span>
                </button>
              )}
            </div>
          </nav>

          {/* Mobile hamburger menu */}
          <div className="md:hidden flex items-center space-x-3">
            {user && (
              <img 
                src={user.photoURL || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80'} 
                alt={user.displayName || 'User'} 
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full border border-slate-200"
              />
            )}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 cursor-pointer"
              aria-label="Toggle Menu"
              id="mobile-menu-toggle"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t border-slate-100 overflow-hidden"
            id="mobile-drawer"
          >
            <div className="px-4 pt-2 pb-6 space-y-2">
              <button
                onClick={() => navigates('home')}
                className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-slate-700 hover:bg-slate-50 text-left font-medium"
              >
                <Home className="h-5 w-5 text-slate-400" />
                <span>หน้าแรก (นักศึกษา/อาจารย์)</span>
              </button>

              {user ? (
                <>
                  {userRole === 'instructor' && (
                    <>
                      <button
                        onClick={() => navigates('dashboard')}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-slate-700 hover:bg-slate-50 text-left font-medium"
                      >
                        <LayoutDashboard className="h-5 w-5 text-slate-400" />
                        <span>แดชบอร์ดอาจารย์</span>
                      </button>
                      <button
                        onClick={() => navigates('new-session')}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-slate-700 hover:bg-slate-50 text-left font-medium"
                      >
                        <PlusCircle className="h-5 w-5 text-slate-400" />
                        <span>สร้างคาบเรียนใหม่</span>
                      </button>
                    </>
                  )}
                  <div className="pt-2 border-t border-slate-100 mt-2">
                    <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      บัญชี{userRole === 'student' ? 'นักศึกษา' : 'อาจารย์ผู้สอน'}
                    </p>
                    <div className="px-4 py-2 mt-1">
                      <p className="text-sm font-medium text-slate-800">{user.displayName}</p>
                      <p className="text-xs text-slate-400 truncate">{user.email}</p>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-rose-500 hover:bg-rose-50 text-left font-medium mt-1"
                    >
                      <LogOut className="h-5 w-5" />
                      <span>ออกจากระบบ</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="pt-4 border-t border-slate-100">
                  <button
                    onClick={handleLogin}
                    className="w-full flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-2xl shadow-lg shadow-blue-100 cursor-pointer"
                  >
                    <LogIn className="h-5 w-5" />
                    <span>เข้าสู่ระบบ (สำหรับอาจารย์)</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
