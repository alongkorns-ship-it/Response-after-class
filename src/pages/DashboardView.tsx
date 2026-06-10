import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, MessageSquare, Copy, Trash2, PlusCircle, Search, 
  FileSpreadsheet, ChevronRight, AlertCircle, BookOpen, Tag,
  ArrowLeft, RefreshCw
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, parseAppError } from '../firebase';
import { 
  collection, query, where, orderBy, onSnapshot, doc, updateDoc, deleteDoc, getDocs, limit, startAfter 
} from 'firebase/firestore';
import { Session, StudentResponse, AppRoute } from '../types';
import { User } from 'firebase/auth';

interface DashboardViewProps {
  setRoute: (route: AppRoute) => void;
  user: User | null;
  selectedSessionId: string | null;
  setSelectedSessionId: (id: string | null) => void;
}

export default function DashboardView({ 
  setRoute, user, selectedSessionId, setSelectedSessionId 
}: DashboardViewProps) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [responses, setResponses] = useState<StudentResponse[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingResponses, setLoadingResponses] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Pagination states and response count caching
  const [responseCounts, setResponseCounts] = useState<{[key: string]: number}>({});
  const pageSize = 10;
  const [lastVisible, setLastVisible] = useState<any>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Load teacher sessions
  useEffect(() => {
    if (!user) return;

    setLoadingSessions(true);
    const sessionsRef = collection(db, 'sessions');
    const q = query(
      sessionsRef, 
      where('teacherId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docsList: Session[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        docsList.push({ id: docSnap.id, ...data } as Session);
      });
      setSessions(docsList);
      setLoadingSessions(false);

      // Auto select first session if none picked yet
      if (docsList.length > 0 && !selectedSessionId) {
        setSelectedSessionId(docsList[0].id);
      }
    }, (err) => {
      console.error(err);
      setLoadingSessions(false);
      const parsed = parseAppError(err);
      setFeedbackMsg({ type: 'error', text: `${parsed.title}: ${parsed.message}` });
    });

    return () => unsubscribe();
  }, [user]);

  // Load response counts for each session card
  useEffect(() => {
    if (sessions.length === 0) return;

    const fetchCounts = async () => {
      const counts: {[key: string]: number} = {};
      await Promise.all(sessions.map(async (sess) => {
        try {
          const respRef = collection(db, 'sessions', sess.id, 'responses');
          const snap = await getDocs(respRef);
          counts[sess.id] = snap.size;
        } catch (e) {
          console.error("Error fetching count for session", sess.id, e);
          counts[sess.id] = 0;
        }
      }));
      setResponseCounts(prev => ({...prev, ...counts}));
    };

    fetchCounts();
  }, [sessions]);

  // Initial paginated fetch for responses when selectedSessionId changes
  const fetchInitialResponses = async (sessionId: string) => {
    setLoadingResponses(true);
    setLastVisible(null);
    setHasMore(false);
    setResponses([]);
    
    try {
      const responsesRef = collection(db, 'sessions', sessionId, 'responses');
      const q = query(
        responsesRef, 
        orderBy('createdAt', 'desc'),
        limit(pageSize)
      );
      const snapshot = await getDocs(q);
      const respList: StudentResponse[] = [];
      snapshot.forEach((docSnap) => {
        respList.push({ id: docSnap.id, ...docSnap.data() } as StudentResponse);
      });
      setResponses(respList);
      
      if (snapshot.docs.length > 0) {
        setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
        setHasMore(snapshot.docs.length === pageSize);
      }
    } catch (err) {
      console.error("Error fetching responses:", err);
      const parsed = parseAppError(err);
      setFeedbackMsg({ type: 'error', text: `${parsed.title}: ${parsed.message}` });
    } finally {
      setLoadingResponses(false);
    }
  };

  useEffect(() => {
    if (!selectedSessionId) {
      setResponses([]);
      setLastVisible(null);
      setHasMore(false);
      return;
    }

    fetchInitialResponses(selectedSessionId);
  }, [selectedSessionId]);

  // Load more responses (pagination)
  const handleLoadMore = async () => {
    if (!selectedSessionId || !lastVisible || loadingMore) return;
    
    setLoadingMore(true);
    try {
      const responsesRef = collection(db, 'sessions', selectedSessionId, 'responses');
      const q = query(
        responsesRef,
        orderBy('createdAt', 'desc'),
        startAfter(lastVisible),
        limit(pageSize)
      );
      
      const snapshot = await getDocs(q);
      const respList: StudentResponse[] = [];
      snapshot.forEach((docSnap) => {
        respList.push({ id: docSnap.id, ...docSnap.data() } as StudentResponse);
      });
      
      setResponses(prev => [...prev, ...respList]);
      
      if (snapshot.docs.length > 0) {
        setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
        setHasMore(snapshot.docs.length === pageSize);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Error loading more responses:", err);
      const parsed = parseAppError(err);
      setFeedbackMsg({ type: 'error', text: `${parsed.title}: ${parsed.message}` });
    } finally {
      setLoadingMore(false);
    }
  };

  // Actions: Toggle session status (active/open/closed)
  const toggleSessionStatus = async (sessionItem: Session) => {
    const isOpen = sessionItem.status === 'active' || sessionItem.status === 'open';
    const newStatus = isOpen ? 'closed' : 'open';
    try {
      const docRef = doc(db, 'sessions', sessionItem.id);
      await updateDoc(docRef, { status: newStatus });
      setFeedbackMsg({ 
        type: 'success', 
        text: `ทำการ${!isOpen ? 'เปิด' : 'ปิด'}การรับส่งข้อมูลสะท้อนสำเร็จ` 
      });
    } catch (err) {
      console.error(err);
      try {
        handleFirestoreError(err, OperationType.UPDATE, `sessions/${sessionItem.id}`);
      } catch (e) {
        setFeedbackMsg({ type: 'error', text: 'เกิดข้อผิดพลาดในการเปลี่ยนสถานะห้องเรียน' });
      }
    }
  };

  // Actions: Delete Session
  const handleDeleteSession = async (sessionItem: Session) => {
    if (!window.confirm(`คุณแน่ใจหรือไม่ที่จะลบคาบเรียน "${sessionItem.title}"? ข้อมูลการสะท้อนผลทั้งหมดของคุณคลาสนี้จะถูกลบออกถาวร`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'sessions', sessionItem.id));
      setFeedbackMsg({ type: 'success', text: 'ลบวิชาคลาสเรียนและผลการตอบกลับเรียบร้อยแล้ว' });
      setSelectedSessionId(null);
    } catch (err) {
      console.error(err);
      try {
        handleFirestoreError(err, OperationType.DELETE, `sessions/${sessionItem.id}`);
      } catch (e) {
        setFeedbackMsg({ type: 'error', text: 'เกิดปัญหาสิทธิ์ในการลบรายวิชานี้' });
      }
    }
  };

  // Copy PIN to clipboard
  const copyToClipboard = (pin: string) => {
    navigator.clipboard.writeText(pin);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Export to CSV for Google Sheets / Excel
  const downloadCSV = (sessionItem: Session) => {
    if (responses.length === 0) {
      setFeedbackMsg({ type: 'error', text: 'ไม่มีข้อมูลให้นำออกเป็นไฟล์' });
      return;
    }

    const headers = [
      'ชื่อนักเรียน', 
      'รหัสนักศึกษา', 
      sessionItem.q1 || 'สิ่งที่เข้าใจที่สุด', 
      sessionItem.q2 || 'สิ่งที่ยังติดขัด', 
      sessionItem.q3 || 'การนำไปประยุกต์ใช้', 
      'คะแนนความเข้าใจ (r4)', 
      'คะแนนควาพึงพอใจกจิกรรม (r5)', 
      sessionItem.q6 || 'ข้อเสนอแนะเพิ่มเติม', 
      'เวลาส่ง'
    ];
    const csvRows = [headers.join(',')];

    responses.forEach((resp) => {
      const dateStr = resp.createdAt?.toDate ? resp.createdAt.toDate().toLocaleString('th-TH') : '';
      const r4Val = resp.r4 !== undefined ? resp.r4 : '';
      const r5Val = resp.r5 !== undefined ? resp.r5 : '';
      const r6Val = resp.r6 || '';
      const row = [
        `"${(resp.studentName || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${(resp.studentId || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${(resp.r1 || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${(resp.r2 || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${(resp.r3 || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${r4Val}"`,
        `"${r5Val}"`,
        `"${(r6Val || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${dateStr}"`
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = "\ufeff" + csvRows.join("\n"); // Prepend UTF-8 BOM for automatic Thai font recognition in Excel
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Reflection_${sessionItem.id}_${sessionItem.title.substring(0, 30)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Computed: Get the current selected session details
  const activeSession = sessions.find(s => s.id === selectedSessionId) || null;

  // Filtered student responses
  const filteredResponses = responses.filter(resp => {
    const qText = searchQuery.toLowerCase();
    const studentName = (resp.studentName || '').toLowerCase();
    const studentId = (resp.studentId || '').toLowerCase();
    const r1 = (resp.r1 || '').toLowerCase();
    const r2 = (resp.r2 || '').toLowerCase();
    const r3 = (resp.r3 || '').toLowerCase();
    const r6 = (resp.r6 || '').toLowerCase();
    
    return (
      studentName.includes(qText) ||
      studentId.includes(qText) ||
      r1.includes(qText) ||
      r2.includes(qText) ||
      r3.includes(qText) ||
      r6.includes(qText)
    );
  });

  // Simple Word/Topic frequency cloud analysis of students' concerns (Q2 answers)
  const getKeywordsConcern = () => {
    if (responses.length === 0) return [];
    
    const keywordsPool = [
      { word: 'ยาก', label: 'เนื้อหายาก', color: 'bg-rose-50 border-rose-100 text-rose-700' },
      { word: 'โค้ด', label: 'การเขียนโปรแกรม/โค้ด', color: 'bg-amber-50 border-amber-100 text-amber-700' },
      { word: 'เร็ว', label: 'คุณครูสอนเร็วไป', color: 'bg-orange-50 border-orange-100 text-orange-700' },
      { word: 'ตัวอย่าง', label: 'อยากให้มีตัวอย่างเพิ่ม', color: 'bg-sky-50 border-sky-100 text-sky-700' },
      { word: 'สอบ', label: 'ความกังวลในการสอบ', color: 'bg-purple-50 border-purple-100 text-purple-700' },
      { word: 'ไม่เข้าใจ', label: 'ยังไม่ค่อยเข้าใจหัวข้อ', color: 'bg-red-50 border-red-100 text-red-700' },
      { word: 'ลืม', label: 'กลัวว่าจะลืมกระบวนการ', color: 'bg-indigo-50 border-indigo-100 text-indigo-700' }
    ];

    const results: { keyword: string, count: number, color: string }[] = [];
    keywordsPool.forEach((item) => {
      let count = 0;
      responses.forEach((resp) => {
        const text = ((resp.r1 || '') + ' ' + (resp.r2 || '') + ' ' + (resp.r3 || '') + ' ' + (resp.r6 || '')).toLowerCase();
        if (text.includes(item.word)) count++;
      });
      if (count > 0) {
        results.push({ keyword: item.label, count, color: item.color });
      }
    });

    return results.sort((a, b) => b.count - a.count).slice(0, 5);
  };

  const concernKeywords = getKeywordsConcern();

  const r4Responses = responses.filter(r => r.r4 !== undefined);
  const avgUnderstanding = r4Responses.length > 0
    ? (r4Responses.reduce((acc, r) => acc + (r.r4 || 0), 0) / r4Responses.length).toFixed(1)
    : '0.0';

  const r5Responses = responses.filter(r => r.r5 !== undefined);
  const avgEngagement = r5Responses.length > 0
    ? (r5Responses.reduce((acc, r) => acc + (r.r5 || 0), 0) / r5Responses.length).toFixed(1)
    : '0.0';

  // helper to format dates nicely with Buddhist Era year
  const formatThaiDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const year = parseInt(parts[0]) + 543;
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

  const handleToggleState = async (sessionItem: Session) => {
    const isOpen = sessionItem.status === 'active' || sessionItem.status === 'open';
    const newStatus = isOpen ? 'closed' : 'open';
    try {
      await updateDoc(doc(db, 'sessions', sessionItem.id), { status: newStatus });
      setFeedbackMsg({
        type: 'success',
        text: `ทำการ${newStatus === 'open' ? 'เปิด' : 'ปิด'}การรับสะท้อนผลเรียนรู้สำเร็จ!`
      });
      setSessions(prev => prev.map(s => s.id === sessionItem.id ? { ...s, status: newStatus } : s));
    } catch (err) {
      console.error(err);
      setFeedbackMsg({ type: 'error', text: 'ไม่สามารถสลับสถานะคาบเรียนรู้ได้' });
    }
  };

  if (loadingSessions) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center" id="dashboard-loading-state">
        <div className="h-10 w-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-sm font-semibold text-slate-500 animate-pulse">กำลังโหลดข้อมูลห้องเรียนและคำสะท้อนจากระบบ...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-10" id="dashboard-view-wrapper">
      {/* Dynamic system feedback banners */}
      <AnimatePresence>
        {feedbackMsg && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-4 rounded-2xl text-sm mb-6 flex justify-between items-center shadow-sm ${
              feedbackMsg.type === 'success' 
                ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' 
                : 'bg-rose-50 border border-rose-100 text-rose-800'
            }`}
          >
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{feedbackMsg.text}</span>
            </div>
            <button onClick={() => setFeedbackMsg(null)} className="text-slate-400 hover:text-slate-600 px-2 cursor-pointer font-bold">×</button>
          </motion.div>
        )}
      </AnimatePresence>

      {sessions.length === 0 ? (
        /* Empty State */
        <div className="max-w-md mx-auto py-16 text-center" id="dashboard-empty-state">
          <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl flex flex-col items-center">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6 shadow-sm border border-blue-100/50">
              <BookOpen className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-800 mb-2">ยังไม่มีห้องเรียนใดๆ</h2>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              อาจารย์ผู้สอนยังไม่ได้สร้างคาบเพื่อจัดทำฟอร์มหรือรับความคิดสะท้อนกลับของนักศึกษาเลย เริ่มต้นสร้างทันทีด้วยปุ่มด้านล่างนี้
            </p>
            <button
              onClick={() => setRoute('new-session')}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-6 rounded-2xl cursor-pointer transition-all shadow-lg shadow-blue-200/50 text-sm active:scale-98"
            >
              สร้างคาบเรียนใหม่คลาสด่วน
            </button>
          </div>
        </div>
      ) : !selectedSessionId ? (
        /* หน้ารายการคาบ */
        <div className="space-y-8" id="sessions-list-view">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center space-x-3">
                <BookOpen className="h-8 w-8 text-blue-600" />
                <span>รายวิชาและคาบสะท้อนผลสะสม</span>
              </h1>
              <p className="text-slate-500 text-sm mt-1.5 font-medium">รายการคาบเรียนทั้งหมดที่คุณสร้างเพื่อเปิดรับและประมวลผลคำสะท้อนจากนักศึกษา</p>
            </div>
            <button
              onClick={() => setRoute('new-session')}
              className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-3.5 px-6 rounded-2xl transition-all shadow-lg shadow-blue-200/50 cursor-pointer text-sm whitespace-nowrap"
            >
              <PlusCircle className="h-4.5 w-4.5" />
              <span>สร้างคาบเรียนสะท้อนผลใหม่</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="sessions-grid-container">
            {sessions.map((sess) => {
              const count = responseCounts[sess.id] ?? 0;
              const isSessionOpen = sess.status === 'active' || sess.status === 'open';
              return (
                <motion.div
                  key={sess.id}
                  whileHover={{ y: -4, shadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}
                  onClick={() => setSelectedSessionId(sess.id)}
                  className="bg-white rounded-3xl p-6 border border-slate-100 hover:border-blue-200 transition-all cursor-pointer flex flex-col justify-between h-56 group relative"
                >
                  <div className="absolute top-6 right-6">
                    <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-blue-500 transition-colors" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2 mb-3">
                      <span className="text-[10px] font-extrabold bg-blue-50 text-blue-600 px-2.5 py-1 rounded-full uppercase tracking-wider block truncate max-w-[150px]">
                        {sess.courseName || 'ไม่มีรายวิชา'}
                      </span>
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${
                        isSessionOpen
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                          : 'bg-slate-50 text-slate-400 border-slate-100'
                      }`}>
                        {isSessionOpen ? 'กำลังเปิดรับคำตอบ' : 'ปิดแล้ว'}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-800 line-clamp-2 h-14 leading-snug group-hover:text-blue-600 transition-colors pr-6">{sess.title}</h3>
                  </div>

                  <div className="border-t border-slate-100 pt-4 flex justify-between items-center text-xs">
                    <div className="flex items-center space-x-1.5 font-bold text-slate-600">
                      <Users className="h-4 w-4 text-slate-400" />
                      <span>{count} ผู้ตอบ</span>
                    </div>
                    <div className="text-slate-400 font-bold">
                      {formatThaiDate(sess.date || '')}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      ) : (
        /* หน้ารายละเอียด */
        <div className="space-y-8" id="session-detail-view">
          {/* Back Action Header */}
          <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-100 pb-5">
            <button
              onClick={() => setSelectedSessionId(null)}
              className="flex items-center space-x-2 text-slate-500 hover:text-slate-800 transition-colors font-bold text-sm cursor-pointer"
              id="back-list-btn"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>กลับไปหน้ารายการคาบ</span>
            </button>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => fetchInitialResponses(activeSession!.id)}
                className="p-2 text-slate-400 hover:text-blue-600 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                title="รีเฟรชข้อมูลคำตอบ"
                id="btn-refresh-responses"
              >
                <RefreshCw className={`h-4.5 w-4.5 ${loadingResponses ? 'animate-spin text-blue-500' : ''}`} />
              </button>
              <button
                onClick={() => downloadCSV(activeSession!)}
                disabled={responses.length === 0}
                className="flex items-center space-x-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 px-3.5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                id="btn-download-csv"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                <span>ดาวน์โหลด CSV</span>
              </button>
            </div>
          </div>

          {/* ส่วนบน: รายละเอียดและสรุป */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden" id="details-top-card">
            {/* Background absolute decor elements */}
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/10 rounded-full blur-2xl"></div>
            <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-emerald-500/5 rounded-full blur-2xl"></div>

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex-grow space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase font-black tracking-widest bg-blue-500/20 text-blue-300 px-3 py-1 rounded-full border border-blue-500/30">
                    {activeSession?.courseName || 'รายวิชา'}
                  </span>
                  <span className="text-[10px] font-bold bg-slate-800 text-slate-300 px-3 py-1 rounded-full border border-slate-700">
                    PIN: {activeSession?.id}
                  </span>
                  <span className={`text-[10px] font-bold px-3 py-1 rounded-full border ${
                    activeSession?.status === 'active' || activeSession?.status === 'open'
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                  }`}>
                    {activeSession?.status === 'active' || activeSession?.status === 'open' ? '● กำลังเปิดรับคำตอบ' : '○ ปิดรับคำตอบชั่วคราว'}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight pt-1 text-slate-50">{activeSession?.title}</h2>
                <p className="text-slate-400 text-xs font-medium">วันที่จัดกิจกรรม: {formatThaiDate(activeSession?.date || '')}</p>
              </div>

              {/* Action Buttons to Open/Close */}
              <div className="flex items-center gap-3 self-start md:self-center shrink-0">
                {(activeSession?.status === 'active' || activeSession?.status === 'open') ? (
                  <button
                    onClick={() => handleToggleState(activeSession!)}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm py-3 px-5 rounded-2xl shadow-lg shadow-rose-900/20 transition-all cursor-pointer active:scale-98"
                    id="btn-close-session"
                  >
                    ปิดรับ
                  </button>
                ) : (
                  <button
                    onClick={() => handleToggleState(activeSession!)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm py-3 px-5 rounded-2xl shadow-lg shadow-emerald-950/20 transition-all cursor-pointer active:scale-98"
                    id="btn-open-session"
                  >
                    เปิดรับ
                  </button>
                )}
                <button
                  onClick={() => handleDeleteSession(activeSession!)}
                  className="bg-slate-800 hover:bg-rose-950/30 text-slate-400 hover:text-rose-400 border border-slate-700 p-3 rounded-2xl transition-all cursor-pointer"
                  title="ลบคาบเรียนรู้นี้"
                  id="btn-delete-session-main"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* Stats Metrics Sub-grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 border-t border-slate-800 mt-6 pt-6 relative z-10" id="stats-metrics-sub-grid">
              <div className="bg-slate-800/40 border border-slate-800 p-4 rounded-2xl">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">จำนวนผู้ตอบ</div>
                <div className="text-2xl font-black text-slate-50 font-mono">
                  {responseCounts[activeSession!.id] ?? responses.length} <span className="text-sm font-normal text-slate-400">คน</span>
                </div>
              </div>
              <div className="bg-slate-800/40 border border-slate-800 p-4 rounded-2xl">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">ค่าเฉลี่ยความเข้าใจ</div>
                <div className="text-2xl font-black text-slate-50 font-mono flex items-center space-x-1">
                  <span className="text-amber-400">★</span>
                  <span>{avgUnderstanding}</span>
                  <span className="text-xs text-slate-400 font-normal">/ 5.0</span>
                </div>
              </div>
              <div className="bg-slate-800/40 border border-slate-800 p-4 rounded-2xl col-span-2 md:col-span-1">
                <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">สะท้อนผลลิงก์เข้าร่วม</div>
                <div className="text-sm font-extrabold text-blue-400 flex items-center justify-between">
                  <span className="font-mono tracking-widest bg-blue-950/50 px-2 py-0.5 rounded border border-blue-900/30">{activeSession?.id}</span>
                  <button
                    onClick={() => copyToClipboard(activeSession!.id)}
                    className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white transition-colors cursor-pointer"
                    id="btn-copy-code-detail"
                  >
                    {copiedCode ? <span className="text-[10px] text-emerald-400 font-bold">คัดลอกแล้ว!</span> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-8 space-y-6">

              {/* SECTION 1 */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm md:text-left" id="section-1-understandings">
                <h3 className="text-base font-extrabold text-slate-800 mb-4 flex items-center space-x-2 border-b border-slate-50 pb-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 block"></span>
                  <span className="font-extrabold text-slate-900">สิ่งที่นักศึกษาเข้าใจ</span>
                </h3>
                {responses.length === 0 && !loadingResponses ? (
                  <div className="text-center py-10 text-sm text-slate-400 font-bold" id="empty-understandings-msg">
                    ยังไม่มีผู้ตอบ
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {responses.filter(r => r.r1).map((resp) => (
                      <div key={`s1-${resp.id}`} className="bg-blue-50/20 border border-blue-100 rounded-2xl p-4 flex flex-col justify-between hover:shadow-sm transition-all text-left">
                        <p className="text-sm text-slate-700 leading-relaxed font-normal mb-4">"{resp.r1}"</p>
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 border-t border-blue-50/50 pt-2 shrink-0">
                          <span className="text-slate-650 text-slate-600">{resp.studentName}</span>
                          <span>ID: {resp.studentId || 'ไม่ระบุ'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION 2 */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm md:text-left" id="section-2-confused">
                <h3 className="text-base font-extrabold text-slate-800 mb-4 flex items-center space-x-2 border-b border-slate-50 pb-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 block"></span>
                  <span className="font-extrabold text-slate-900">สิ่งที่นักศึกษายังสงสัย</span>
                </h3>
                {responses.length === 0 && !loadingResponses ? (
                  <div className="text-center py-10 text-sm text-slate-400 font-bold" id="empty-confused-msg">
                    ยังไม่มีผู้ตอบ
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {responses.filter(r => r.r2).map((resp) => (
                      <div key={`s2-${resp.id}`} className="bg-amber-50/20 border border-amber-100 rounded-2xl p-4 flex flex-col justify-between hover:shadow-sm transition-all text-left">
                        <p className="text-sm text-slate-700 leading-relaxed font-normal mb-4">"{resp.r2}"</p>
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 border-t border-amber-50/50 pt-2 shrink-0">
                          <span className="text-slate-650 text-slate-600">{resp.studentName}</span>
                          <span>ID: {resp.studentId || 'ไม่ระบุ'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION 3 */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm md:text-left" id="section-3-application">
                <h3 className="text-base font-extrabold text-slate-800 mb-4 flex items-center space-x-2 border-b border-slate-50 pb-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 block"></span>
                  <span className="font-extrabold text-slate-900">การนำไปใช้</span>
                </h3>
                {responses.length === 0 && !loadingResponses ? (
                  <div className="text-center py-10 text-sm text-slate-400 font-bold" id="empty-apps-msg">
                    ยังไม่มีผู้ตอบ
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {responses.filter(r => r.r3).map((resp) => (
                      <div key={`s3-${resp.id}`} className="bg-emerald-50/20 border border-emerald-100 rounded-2xl p-4 flex flex-col justify-between hover:shadow-sm transition-all text-left">
                        <p className="text-sm text-slate-700 leading-relaxed font-normal mb-4">"{resp.r3}"</p>
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 border-t border-emerald-55 border-emerald-50/50 pt-2 shrink-0">
                          <span className="text-slate-650 text-slate-600">{resp.studentName}</span>
                          <span>ID: {resp.studentId || 'ไม่ระบุ'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION 4: รายการตอบทั้งหมด TABLE */}
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden" id="section-4-all-table">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <h3 className="text-sm font-extrabold text-slate-900">รายการตอบทั้งหมด</h3>
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">เรียงล่าสุด</span>
                </div>
                {responses.length === 0 && !loadingResponses ? (
                  <div className="text-center py-12 text-sm text-slate-400 font-bold" id="empty-table-msg">
                    ยังไม่มีผู้ตอบ
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 border-b border-slate-100 font-extrabold text-[10px] uppercase tracking-wider">
                          <th className="py-4 px-6 col-span-2">ชื่อ / รหัสนิสิต</th>
                          <th className="py-2 px-6">เวลาส่ง</th>
                          <th className="py-2 px-6 text-right">คะแนนความมั่นใจ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {responses.map((resp) => {
                          const formattedTime = resp.createdAt?.toDate 
                            ? resp.createdAt.toDate().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) 
                            : resp.submittedAt?.toDate 
                              ? resp.submittedAt.toDate().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) 
                              : 'เมื่อสักครู่';
                          const score = resp.r4 !== undefined ? resp.r4 : 3;
                          return (
                            <tr key={`table-row-${resp.id}`} className="hover:bg-slate-50/70 transition-colors text-slate-700">
                              <td className="py-4 px-6">
                                <div className="font-extrabold text-slate-800">{resp.studentName}</div>
                                {resp.studentEmail && <div className="text-[10px] text-slate-400 font-mono mt-0.5">{resp.studentEmail}</div>}
                                {resp.studentId && <div className="text-[9px] text-slate-500 italic">รหัส: {resp.studentId}</div>}
                              </td>
                              <td className="py-4 px-6 font-mono text-xs">{formattedTime} น.</td>
                              <td className="py-4 px-6 text-right">
                                <span className="inline-flex items-center space-x-1.5 font-bold text-slate-800 bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-mono">
                                  <span>★</span>
                                  <span>{score}</span>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Dynamic pagination control if hasMore is true */}
              {hasMore && (
                <div className="flex justify-center pt-2 pb-6" id="pagination-control-holder">
                  <button
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white font-extrabold py-3 px-8 rounded-2xl transition-all shadow-md shadow-blue-200/50 cursor-pointer text-xs flex items-center space-x-2"
                    id="btn-load-more"
                  >
                    {loadingMore ? (
                      <>
                        <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>กำลังโหลดคำตอบเพิ่ม...</span>
                      </>
                    ) : (
                      <span>ดูเพิ่มเติม</span>
                    )}
                  </button>
                </div>
              )}

            </div>

            {/* Sidebar details segment */}
            <div className="md:col-span-4 space-y-6" id="detail-sidebar-widgets">
              
              {/* Dynamic QR block */}
              <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm text-center">
                <h4 className="text-sm font-extrabold text-slate-800 mb-4">QR Code ประจำคาบ</h4>
                <div className="bg-slate-50 p-4 rounded-2xl inline-block border border-slate-100">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`${window.location.origin}/?join=${activeSession?.id}`)}`}
                    alt="QR Code สำหรับตอบคำถาม"
                    className="w-40 h-40 mx-auto"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-normal mt-3 px-2">ให้นักศึกษาสแกนคิวอาร์โค้ดนี้เพื่อเปิดเข้าหน้าส่งสะท้อนความรู้สึกจากสมาร์ทโฟนของนักศึกษาได้ทันทีในชั้นเรียน</p>
              </div>

              {/* Topic badging analysis clouds */}
              {concernKeywords.length > 0 && (
                <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
                  <h4 className="text-sm font-extrabold text-slate-800 mb-4 flex items-center space-x-2">
                    <Tag className="h-4.5 w-4.5 text-blue-500" />
                    <span>หัวข้อหลักความติดขัดของห้องเรียน</span>
                  </h4>
                  <div className="flex flex-wrap gap-2 text-left">
                    {concernKeywords.map((item, idx) => (
                      <div
                        key={`cloud-${idx}`}
                        className={`text-xs py-1.5 px-3 rounded-xl border font-bold flex items-center space-x-1.5 ${item.color}`}
                      >
                        <span>{item.keyword}</span>
                        <span className="bg-white bg-opacity-65 px-1.5 rounded-md text-[10px] font-mono">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
