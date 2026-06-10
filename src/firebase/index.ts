import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

// Load values from process env (Vite import.meta.env) or fallback to json config for local sandbox
const metaEnv = (import.meta as any).env || {};
const firebaseConfig = {
  apiKey: metaEnv.VITE_FIREBASE_API_KEY || firebaseConfigJson.apiKey,
  authDomain: metaEnv.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson.authDomain,
  projectId: metaEnv.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson.projectId,
  appId: metaEnv.VITE_FIREBASE_APP_ID || firebaseConfigJson.appId,
  firestoreDatabaseId: firebaseConfigJson.firestoreDatabaseId,
  storageBucket: firebaseConfigJson.storageBucket,
  messagingSenderId: firebaseConfigJson.messagingSenderId,
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Firestore with databaseId exactly as specified in the config
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize Authentication
export const auth = getAuth(app);

// Authentication Provider
export const googleProvider = new GoogleAuthProvider();

// Standard login method using popups
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Error signing in with Google:", error);
    throw error;
  }
}

// Log out method
export async function logoutUser() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
    throw error;
  }
}

// Operation Types defined by Firebase Skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Global Firebase Error Handler to capture Permission Denied errors
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface AppErrorInfo {
  type: 'unauthorized' | 'forbidden' | 'not-found' | 'network' | 'generic';
  title: string;
  message: string;
}

export function parseAppError(error: any): AppErrorInfo {
  let errMsg = '';
  
  if (error instanceof Error) {
    errMsg = error.message;
  } else if (typeof error === 'string') {
    errMsg = error;
  } else {
    errMsg = JSON.stringify(error) || '';
  }
  
  // Check for specialized FirestoreErrorInfo JSON
  if (errMsg.trim().startsWith('{') && errMsg.trim().endsWith('}')) {
    try {
      const parsed = JSON.parse(errMsg);
      const innerErr = parsed.error || '';
      if (innerErr.includes('permission-denied') || innerErr.includes('Missing or insufficient permissions') || innerErr.includes('permissions')) {
        return {
          type: 'forbidden',
          title: 'สิทธิ์การเข้าถึงไม่ถูกต้อง (Forbidden)',
          message: 'บัญชีผู้ใช้นี้ไม่ได้รับอนุญาตให้ดำเนินการในส่วนนี้ กรุณาลงชื่อใช้งานด้วยบัญชีอีเมลหรือบทบาทที่ถูกต้อง',
        };
      }
    } catch (e) {
      // fallback
    }
  }

  const normalized = errMsg.toLowerCase();
  
  if (normalized.includes('permission-denied') || normalized.includes('permission_denied') || normalized.includes('insufficient permissions') || normalized.includes('permission')) {
    return {
      type: 'forbidden',
      title: 'ไม่ได้รับสิทธิ์เข้าถึง (Forbidden)',
      message: 'ระบบปฏิเสธการเข้าถึงเนื่องจากระดับการอนุญาตไม่เหมาะสม กรุณาสลับผู้ใช้หรือติดต่ออาจารย์ประจำวิชา',
    };
  }
  
  if (normalized.includes('unauthenticated') || normalized.includes('auth/') || normalized.includes('sign in') || normalized.includes('logged in')) {
    return {
      type: 'unauthorized',
      title: 'กรุณาลงชื่อเข้าใช้ (Unauthorized)',
      message: 'กรุณาล็อกอินเข้าระบบด้วย Google Account ให้สมบูรณ์ก่อนดำเนินการต่อ',
    };
  }
  
  if (normalized.includes('not-found') || normalized.includes('not found') || normalized.includes('no-session') || normalized.includes('ไม่พบ')) {
    return {
      type: 'not-found',
      title: 'ไม่พบคาบเรียนที่คุณระบุ (Session Not Found)',
      message: 'ไม่ปรากฏรหัส PIN หรือคาบเรียนดังกล่าวในระบบอีกต่อไป กรุณาตรวจสอบตัวเลขอักษรอีกครั้ง',
    };
  }
  
  if (normalized.includes('offline') || normalized.includes('network') || normalized.includes('failed-precondition') || normalized.includes('unavailable') || normalized.includes('internet')) {
    return {
      type: 'network',
      title: 'ข้อผิดพลาดเกี่ยวกับเครือข่าย (Network Error)',
      message: 'ล้มเหลวในการเชื่อมต่อเซิร์ฟเวอร์คลาวด์ โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ต WiFi/Data ของคุณ',
    };
  }
  
  return {
    type: 'generic',
    title: 'เกิดเรื่องผิดพลาดระบบขัดข้อง',
    message: errMsg || 'ไม่สามารถทำกิจกรรมนี้ได้ในขณะนี้ โปรดรีเฟรชหน้าเบราว์เซอร์แล้วลองใหม่อีกครั้ง',
  };
}

// Connection validation test as requested by Firebase Integration guidelines
export async function validateFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration. Client is offline.");
    }
  }
}

// Run connection validation
validateFirestoreConnection().catch(err => console.error("Firestore connection check idle", err));
