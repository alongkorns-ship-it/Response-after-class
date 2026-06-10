# Security Specification for "ประเมินผลการเรียนรู้" (Reflection After Class)

## 1. Data Invariants
- **Session Integrity**:
  - A Session can only be created by an authenticated user (Teacher).
  - Only the creator (Teacher) of a Session can update it, delete it, or read its details (along with its student responses subcollection).
  - The `teacherId` of a newly created Session must exactly match the authenticated teacher's UID.
  - The `createdAt` timestamp of a Session must be set to the server-assigned token (`request.time`) and remain immutable.
  - The ID of a Session must match its alphanumeric `code` or follow standard ID verification rules. Let's make the document ID of the session the same as its unique 6-digit access code (e.g., `"123456"`) or a generated Firestore ID. If the document ID matches the code, it makes resource lookups trivial for students without needing complex queries.

- **Student Response Integrity**:
  - Anyone (even unauthenticated users, as students generally don't log in to write class reflections to reduce friction in the classroom) can submit (create) a response in a subcollection under a session, but *only* if the parent session exists and has a status of `"active"`.
  - Once created, a response is immutable and cannot be updated or deleted by anyone (including the student, ensuring teachers get authentic, tamper-free feedback).
  - The responses subcollection can *only* be read (listed or got) by the authenticated teacher who owns the parent session document.
  - Total list size checking: Individual responses cannot contain answers (`r1`, `r2`, `r3`) exceeding `2000` characters to protect against Denial of Wallet (resource bloat).
  - `createdAt` of response must be set to `request.time`.

---

## 2. The "Dirty Dozen" Payloads
These payloads are designed to challenge our rules and will be blocked by Firestore security rules.

1. **Spoofed Session Owner**: Authenticated user `evil` tries to create a session with `teacherId: "victim"`.
2. **State Jumper**: Student tries to change a closed session status back to `"active"`.
3. **Ghost Fields injection**: Teacher tries to create a session with an unsanctioned field `isAdmin: true` or `proEdition: true`.
4. **Session hijacking**: User `evil` tries to delete or modify a session created by user `good_teacher`.
5. **PII Reader**: Unauthenticated student `evil_student` tries to query/list all classmates' reflection responses in the subcollection.
6. **Bypassing active state**: Student tries to write a reflection response to a session that has `status: "closed"`.
7. **Junk character session ID / injection**: Attacker tries to inject an ID of 1MB junk characters to crash queries or consume bandwidth.
8. **Negative / huge payload**: Attacker submits a reflection answer containing a string of 1MB in `r1` to trigger storage limits.
9. **Tampering with history**: A student tries to edit (`update`) an existing reflection response to delete their critique after realizing the teacher is looking at it.
10. **Spoofed timestamp**: A student tries to submit a reflection with retroactively modified `createdAt: timestamp("2010-01-01T00:00:00Z")` to predate a deadline.
11. **Impersonating a teacher**: An unauthenticated student tries to view the teacher's dashboard analytics by calling a list query on all sessions.
12. **Bypassing validation schema**: Creating a Session lacking the required `q1` key entirely, or containing missing fields.

---

## 3. Firestore Rules Structure
The rules will implement:
- Global Deny as the master gate.
- ID validation helpers.
- Context-aware validation schemas for `Session` and `Response`.
- Derivation logic targeting parent session configuration when validating student response submissions.
