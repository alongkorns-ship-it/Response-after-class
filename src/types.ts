export interface Session {
  id: string; // The 6-digit classroom code is used as the document ID
  title: string; // Subject or topic name
  courseName: string; // Course name / รายวิชา
  sessionCode: string; // Short code for session
  sessionLink: string; // Direct link for students to join and answer
  createdBy: string; // Owner UID of the teacher / creator
  code: string; // 6-digit PIN code for accessibility
  teacherId: string; // Owner UID of the teacher (backward compatibility)
  createdAt: {
    seconds: number;
    nanoseconds: number;
  } | Date | any; // Firestore timestamp or standard Date object
  status: 'active' | 'closed' | 'open'; // Support active, open, and closed states
  q1: string; // Question 1
  q2: string; // Question 2
  q3: string; // Question 3
  q4: string; // Question 4: Rating 1-5 (understanding)
  q5: string; // Question 5: Rating 1-5 (engagement)
  q6: string; // Question 6
  date?: string; // Optional custom session date
}

export interface StudentResponse {
  id: string; // Unique submission document ID
  sessionId: string; // Reference to parent session ID
  studentUid?: string; // UID of the student
  studentEmail?: string; // Email of the student
  studentName: string; // Student name or alias
  studentId: string; // Student registration number (optional)
  learned?: string; // Map of r1
  confused?: string; // Map of r2
  application?: string; // Map of r3
  confidence?: number; // Map of r4
  submittedAt?: any; // Timestamp map of createdAt
  r1: string; // Answer to q1
  r2: string; // Answer to q2
  r3: string; // Answer to q3
  r4: number; // Rating response to q4 (1-5)
  r5: number; // Rating response to q5 (1-5)
  r6: string; // Answer to q6
  createdAt: {
    seconds: number;
    nanoseconds: number;
  } | Date | any; // Firestore timestamp
}

export type AppRoute =
  | 'home'
  | 'new-session'
  | 'join'
  | 'dashboard'
  | '404'
  | 'unauthorized'
  | 'session-not-found'
  | 'deployment-status';
