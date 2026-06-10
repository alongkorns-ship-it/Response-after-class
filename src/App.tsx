import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, logoutUser, signInWithGoogle } from './firebase';
import { AppRoute } from './types';
import Header from './components/Header';
import { GraduationCap, Sparkles, Cloud, AlertTriangle, X, ShieldAlert } from 'lucide-react';

import HomeView from './pages/HomeView';
import NewSessionView from './pages/NewSessionView';
import JoinView from './pages/JoinView';
import DashboardView from './pages/DashboardView';
import ErrorView from './pages/ErrorView';
import DeploymentStatusView from './pages/DeploymentStatusView';

export default function App() {
  const [route, setRouteState] = useState<AppRoute>('home');
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<'instructor' | 'student' | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [bumailWarning, setBumailWarning] = useState<boolean>(false);

  // Helper converters
  const routeToHash = (r: AppRoute): string => {
    switch (r) {
      case 'home': return '#/';
      case 'new-session': return '#/teacher/session/new';
      case 'join': return '#/join';
      case 'dashboard': return '#/teacher/dashboard';
      case '404': return '#/404';
      case 'unauthorized': return '#/unauthorized';
      case 'session-not-found': return '#/session-not-found';
      case 'deployment-status': return '#/deployment-status';
    }
  };

  const hashToRoute = (hash: string): AppRoute => {
    if (hash === '' || hash === '#/') return 'home';
    if (hash === '#/teacher/session/new') return 'new-session';
    if (hash === '#/join' || hash.startsWith('#/join/')) return 'join';
    if (hash === '#/teacher/dashboard') return 'dashboard';
    if (hash === '#/unauthorized') return 'unauthorized';
    if (hash === '#/session-not-found') return 'session-not-found';
    if (hash === '#/404') return '404';
    if (hash === '#/deployment-status') return 'deployment-status';
    return '404';
  };

  // Synchronize route state with window location hash for robust browser back/forward and shareable links
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash || '';
      
      // Try to extract a 6-digit Join Code using our ultra-robust lookup (handles standard query params, pathnames, and dirty hashes)
      const urlParams = new URLSearchParams(window.location.search);
      const queryJoin = urlParams.get('join') || urlParams.get('code') || urlParams.get('pin');
      
      let matchedCode: string | null = null;
      
      if (queryJoin && /^\d{6}$/.test(queryJoin.trim())) {
        matchedCode = queryJoin.trim();
      } else if (hash.startsWith('#/join/')) {
        // Robust extraction from hash: extract everything after #/join/ and strip queries/slashes
        const hashSegment = hash.substring(7).split('?')[0].split('/')[0].trim();
        if (/^\d{6}$/.test(hashSegment)) {
          matchedCode = hashSegment;
        }
      } else {
        // Try pathname search just in case (e.g. /join/123456)
        const pathSegments = window.location.pathname.split('/');
        const joinIdx = pathSegments.indexOf('join');
        if (joinIdx !== -1 && pathSegments[joinIdx + 1]) {
          const pathSegment = pathSegments[joinIdx + 1].trim();
          if (/^\d{6}$/.test(pathSegment)) {
            matchedCode = pathSegment;
          }
        }
      }

      if (matchedCode) {
        setJoinCode(matchedCode);
        setRouteState('join');
        
        const expectedHash = `#/join/${matchedCode}`;
        if (window.location.hash !== expectedHash || window.location.search) {
          // If query param is present, rewrite clean path without ?join=... in browser history
          const cleanURL = `${window.location.origin}${window.location.pathname}${expectedHash}`;
          window.history.replaceState({}, '', cleanURL);
          window.location.hash = expectedHash;
        }
      } else {
        const parsedRoute = hashToRoute(hash);
        setRouteState(parsedRoute);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    // Initialize routing on first load
    handleHashChange();

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Update hash when app changes state internally
  const handleSetRoute = (newRoute: AppRoute) => {
    setRouteState(newRoute);
    if (newRoute === 'join' && joinCode) {
      window.location.hash = `#/join/${joinCode}`;
    } else {
      window.location.hash = routeToHash(newRoute);
    }
  };

  // Handle Firebaseauth state synchronization
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setLoadingAuth(true);
      if (currentUser) {
        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          
          if (userDocSnap.exists()) {
            const userData = userDocSnap.data();
            const role = userData.role as 'instructor' | 'student';
            
            setUser(currentUser);
            setUserRole(role);
          } else {
            // First time login - wait for creator/login flow to establish role in DB
            setUser(currentUser);
            setUserRole(null);
          }
        } catch (err) {
          console.error("Error fetching user role document:", err);
          setUser(currentUser);
          setUserRole(null);
        }
      } else {
        setUser(null);
        setUserRole(null);
      }
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  // Enforce security to prevent accessing views directly
  useEffect(() => {
    if (loadingAuth) return;

    if (route === 'dashboard' || route === 'new-session') {
      if (!user || userRole !== 'instructor') {
        handleSetRoute('unauthorized');
      }
    }
  }, [route, user, userRole, loadingAuth]);

  // Handle centralized login flow with specific role request
  const handleLoginWithRole = async (intendedRole: 'instructor' | 'student') => {
    setLoadingAuth(true);
    setBumailWarning(false);
    try {
      const loggedUser = await signInWithGoogle();
      if (!loggedUser) {
        setLoadingAuth(false);
        return;
      }
      
      const email = loggedUser.email || '';
      
      const userRef = doc(db, 'users', loggedUser.uid);
      const userSnap = await getDoc(userRef);
      
      let finalRole = intendedRole;
      if (userSnap.exists()) {
        finalRole = userSnap.data().role || intendedRole;
      } else {
        await setDoc(userRef, {
          uid: loggedUser.uid,
          email: email,
          displayName: loggedUser.displayName || 'User',
          role: intendedRole,
          createdAt: serverTimestamp()
        });
      }

      setUser(loggedUser);
      setUserRole(finalRole);
      
      // Navigate on successful login
      if (finalRole === 'instructor') {
        handleSetRoute('dashboard');
      } else if (route === 'join') {
        handleSetRoute('join');
      } else {
        handleSetRoute('home');
      }
    } catch (err) {
      console.error("Authentication error during role creation:", err);
    } finally {
      setLoadingAuth(false);
    }
  };

  // Render correct view wrapper page
  const renderRouteView = () => {
    switch (route) {
      case 'home':
        return (
          <HomeView
            setRoute={handleSetRoute}
            setJoinCode={(code) => {
              setJoinCode(code);
              window.location.hash = `#/join/${code}`;
            }}
            user={user}
            userRole={userRole}
            loadingAuth={loadingAuth}
            onLoginWithRole={handleLoginWithRole}
          />
        );
      case 'new-session':
        return (
          <NewSessionView
            setRoute={handleSetRoute}
            user={user}
            setSelectedSessionId={setSelectedSessionId}
          />
        );
      case 'join':
        return (
          <JoinView
            setRoute={handleSetRoute}
            joinCode={joinCode}
            setJoinCode={setJoinCode}
            user={user}
            userRole={userRole}
            loadingAuth={loadingAuth}
            onLoginWithRole={handleLoginWithRole}
          />
        );
      case 'dashboard':
        return (
          <DashboardView
            setRoute={handleSetRoute}
            user={user}
            selectedSessionId={selectedSessionId}
            setSelectedSessionId={setSelectedSessionId}
          />
        );
      case '404':
        return (
          <ErrorView
            type="404"
            setRoute={handleSetRoute}
          />
        );
      case 'unauthorized':
        return (
          <ErrorView
            type="unauthorized"
            setRoute={handleSetRoute}
          />
        );
      case 'session-not-found':
        return (
          <ErrorView
            type="session-not-found"
            setRoute={handleSetRoute}
            joinCode={joinCode}
          />
        );
      case 'deployment-status':
        return (
          <DeploymentStatusView
            setRoute={handleSetRoute}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between" id="applet-root-container">
      {/* Top Header */}
      <Header
        currentRoute={route}
        setRoute={handleSetRoute}
        user={user}
        userRole={userRole}
        loadingAuth={loadingAuth}
        onLoginWithRole={handleLoginWithRole}
      />

      {/* Main container with animations */}
      <main className="flex-grow">
        <AnimatePresence mode="wait">
          {loadingAuth ? (
            <div 
              className="flex flex-col items-center justify-center py-32 space-y-4" 
              id="full-screen-loading-auth"
            >
              <div className="relative">
                <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center text-blue-600">
                  <GraduationCap className="h-6 w-6" />
                </div>
              </div>
              <p className="text-sm font-semibold text-slate-500 animate-pulse">กำลังตรวจสอบสิทธิ์เข้าใช้งานระบบ...</p>
            </div>
          ) : (
            <motion.div
              key={route + (route === 'join' ? `-${joinCode}` : '')}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              id={`view-port-${route}`}
            >
              {renderRouteView()}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Domain restriction Warning Modal */}
      <AnimatePresence>
        {bumailWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" id="bumail-warning-modal">
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setBumailWarning(false)}
              className="absolute inset-0 bg-slate-950"
            />
            {/* Modal Box */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-rose-100 shadow-2xl relative z-10 text-center"
            >
              <button 
                onClick={() => setBumailWarning(false)}
                className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full cursor-pointer transition-colors"
                id="btn-close-bumail-modal"
              >
                <X className="h-5 w-5" />
              </button>
              
              <div className="w-16 h-16 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center text-rose-500 mx-auto mb-6 shadow-sm">
                <ShieldAlert className="h-8 w-8 animate-bounce" />
              </div>

              <h3 className="text-lg font-extrabold text-slate-900 mb-2">เข้าสู่ระบบไม่สำเร็จ</h3>
              <p className="text-slate-500 text-sm leading-relaxed mb-6">
                กรุณาเข้าสู่ระบบด้วยอีเมลมหาวิทยาลัย <strong className="text-rose-600 font-bold">(@bumail.net)</strong> เท่านั้น เพื่อให้วิสัยทัศน์ความคุ้มครองระบบสะท้อนวิสัยทัศน์ของนักศึกษาเรียนรู้เป็นไปอย่างถูกต้อง
              </p>

              <button
                onClick={() => setBumailWarning(false)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl cursor-pointer transition-all shadow-md active:scale-98"
                id="btn-acknowledge-unauthorized"
              >
                รับทราบและลองใหม่
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Footer featuring architectural guidance (Netlify deploy notices + anti-Cloud Run) */}
      <footer className="bg-white border-t border-slate-100 py-8 text-center text-xs text-slate-400 mt-20" id="applet-footer">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <div className="flex justify-center items-center space-x-2">
            <GraduationCap className="h-4 w-4 text-slate-300" />
            <span className="font-bold text-slate-500">ประเมินผลการเรียนรู้ — Reflection After Class</span>
          </div>
          <p className="max-w-md mx-auto leading-relaxed">
            รองรับการประมวลผลบนเครื่องข่ายแบบไร้เซิร์ฟเวอร์บน **Firebase Spark Plan (แบบฟรี 100%)** สามารถซิงก์ source code และ deploy บน **Netlify & GitHub** ได้อย่างราบรื่นโดยตรง
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2 text-[10px]" id="hosting-meta-notices">
            <span className="bg-slate-50 text-slate-500 py-1 px-2.5 rounded-full border border-slate-100">🚫 ไม่ใช้ Google Cloud Run</span>
            <span className="bg-blue-50 text-blue-600 py-1 px-2.5 rounded-full border border-blue-100 font-medium">🚀 โฮสต์บน Netlify ผ่าน Client SDK Direct</span>
            <button 
              onClick={() => handleSetRoute('deployment-status')} 
              className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 py-1 px-2.5 rounded-full border border-indigo-100 font-bold cursor-pointer transition-all active:scale-95"
              id="btn-nav-to-deployment-status"
            >
              📊 ดูสถานะระบบ (Deployment Status)
            </button>
            <span className="bg-emerald-50 text-emerald-600 py-1 px-2.5 rounded-full border border-emerald-100">🔒 ความปลอดภัยผ่าน Firebase Rules</span>
          </div>
          <p className="text-[9px] text-slate-300">
            *หากระบบอนาคตจำเป็นต้องทำ Google Calendar / Gmail Integration ขอแนะนำให้ปรับใช้ Google Sheets + Google Apps Script แทนที่จะโฮสต์เซิร์ฟเวอร์แยกต่างหาก
          </p>
        </div>
      </footer>
    </div>
  );
}
