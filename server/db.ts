import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = process.env.MDC_DB_PATH
  ? path.resolve(process.env.MDC_DB_PATH)
  : path.join(DATA_DIR, 'mdc_cgms.sqlite');

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      institutional_id TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('administrator', 'faculty', 'registrar', 'student')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended', 'inactive')),
      email_verified INTEGER NOT NULL DEFAULT 0,
      email_verification_token TEXT,
      email_verification_expires_at TEXT,
      first_name TEXT NOT NULL,
      middle_name TEXT DEFAULT '',
      last_name TEXT NOT NULL,
      date_of_birth TEXT DEFAULT '',
      gender TEXT DEFAULT 'Prefer not to say',
      contact_number TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      total_units INTEGER NOT NULL DEFAULT 140,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0,
      grading_open INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(academic_year_id, name)
    );

    CREATE TABLE IF NOT EXISTS sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      year_level TEXT NOT NULL,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      adviser_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 3,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      year_level TEXT NOT NULL,
      semester_name TEXT NOT NULL DEFAULT '1st Semester',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL UNIQUE,
      course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
      course_code TEXT NOT NULL,
      year_level TEXT NOT NULL,
      section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
      section_name TEXT DEFAULT 'Unassigned',
      admission_status TEXT NOT NULL DEFAULT 'Regular',
      gwa REAL DEFAULT 0,
      gpa REAL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS faculty_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      employee_id TEXT NOT NULL UNIQUE,
      department TEXT NOT NULL,
      institutional_email TEXT NOT NULL,
      position_title TEXT NOT NULL DEFAULT 'Instructor',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS registrar_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      employee_id TEXT NOT NULL UNIQUE,
      office_unit TEXT NOT NULL DEFAULT 'Office of the College Registrar',
      permissions_json TEXT NOT NULL DEFAULT '[]',
      authorized_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      admin_code TEXT NOT NULL UNIQUE,
      clearance_level TEXT NOT NULL DEFAULT 'System Administrator',
      designated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS registration_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      requested_role TEXT NOT NULL CHECK (requested_role IN ('student', 'faculty')),
      institutional_id TEXT NOT NULL,
      submitted_payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_notes TEXT DEFAULT '',
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS class_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      schedule TEXT DEFAULT 'MWF 09:00-10:00 AM',
      room TEXT DEFAULT 'Room 301',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(subject_id, section_id, academic_year_id, semester_id)
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'dropped', 'completed')),
      enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(student_id, subject_id, academic_year_id, semester_id)
    );

    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_id INTEGER NOT NULL UNIQUE REFERENCES enrollments(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      class_assignment_id INTEGER REFERENCES class_assignments(id) ON DELETE SET NULL,
      prelim REAL,
      midterm REAL,
      final REAL,
      final_grade REAL,
      equivalent_point REAL,
      remarks TEXT DEFAULT 'Pending',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'encoded', 'submitted', 'verified', 'approved', 'locked', 'returned')),
      encoded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS grade_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_assignment_id INTEGER NOT NULL REFERENCES class_assignments(id) ON DELETE CASCADE,
      faculty_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      total_students INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'approved', 'returned')),
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      verified_at TEXT,
      remarks TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS grade_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      grade_submission_id INTEGER NOT NULL REFERENCES grade_submissions(id) ON DELETE CASCADE,
      reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reviewer_role TEXT NOT NULL,
      decision TEXT NOT NULL CHECK (decision IN ('verified', 'approved', 'rejected', 'correction_requested')),
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      link TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'student', 'faculty', 'registrar')),
      author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      requested_ip TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      details_json TEXT DEFAULT '{}',
      ip_address TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS login_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      identifier_attempted TEXT NOT NULL,
      portal_type TEXT NOT NULL,
      success INTEGER NOT NULL,
      failure_reason TEXT DEFAULT '',
      ip_address TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      ip_address TEXT DEFAULT '',
      user_agent TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS registrar_invitations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL COLLATE NOCASE,
      institutional_id TEXT NOT NULL,
      first_name TEXT NOT NULL,
      middle_name TEXT DEFAULT '',
      last_name TEXT NOT NULL,
      office_unit TEXT NOT NULL DEFAULT 'Office of the College Registrar',
      permissions_json TEXT NOT NULL DEFAULT '[]',
      invited_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedAcademicCatalog();
  syncEnvAdminPasscode();
}

function seedAcademicCatalog(): void {
  const existingCourses = db.prepare('SELECT COUNT(*) AS count FROM courses').get() as { count: number };
  if (existingCourses.count > 0) return;

  const insertCourse = db.prepare(
    'INSERT INTO courses (code, name, department, total_units) VALUES (?, ?, ?, ?)'
  );
  const bscsId = insertCourse.run('BSCS', 'Bachelor of Science in Computer Science', 'College of Computer Studies', 148).lastInsertRowid;
  const bsitId = insertCourse.run('BSIT', 'Bachelor of Science in Information Technology', 'College of Computer Studies', 146).lastInsertRowid;
  const bsbaId = insertCourse.run('BSBA', 'Bachelor of Science in Business Administration', 'College of Business Administration', 140).lastInsertRowid;
  const bstmId = insertCourse.run('BSTM', 'Bachelor of Science in Tourism Management', 'College of Tourism and Hospitality Management', 138).lastInsertRowid;

  const insertAY = db.prepare(
    'INSERT INTO academic_years (label, start_date, end_date, is_current) VALUES (?, ?, ?, ?)'
  );
  insertAY.run('2024-2025', '2024-08-12', '2025-05-30', 0);
  const currentAyId = insertAY.run('2025-2026', '2025-08-11', '2026-05-29', 1).lastInsertRowid;

  const insertSem = db.prepare(
    'INSERT INTO semesters (academic_year_id, name, is_current, grading_open) VALUES (?, ?, ?, ?)'
  );
  insertSem.run(currentAyId, '1st Semester', 1, 1);
  insertSem.run(currentAyId, '2nd Semester', 0, 0);

  const insertSection = db.prepare(
    'INSERT INTO sections (code, course_id, year_level, academic_year_id) VALUES (?, ?, ?, ?)'
  );
  insertSection.run('BSCS 1A', bscsId, '1st Year', currentAyId);
  insertSection.run('BSCS 3A', bscsId, '3rd Year', currentAyId);
  insertSection.run('BSIT 2B', bsitId, '2nd Year', currentAyId);
  insertSection.run('BSBA 1A', bsbaId, '1st Year', currentAyId);
  insertSection.run('BSTM 1A', bstmId, '1st Year', currentAyId);

  const insertSubject = db.prepare(
    'INSERT INTO subjects (code, title, units, course_id, year_level, semester_name) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertSubject.run('CS 101', 'Introduction to Computing', 3, bscsId, '1st Year', '1st Semester');
  insertSubject.run('IT 102', 'Networking Fundamentals', 3, bsitId, '1st Year', '1st Semester');
  insertSubject.run('MATH 101', 'Discrete Mathematics', 3, bscsId, '1st Year', '1st Semester');
  insertSubject.run('NSTP 1', 'National Service Training', 3, bscsId, '1st Year', '1st Semester');
  insertSubject.run('PE 101', 'Physical Education', 2, bscsId, '1st Year', '1st Semester');
  insertSubject.run('CS 301', 'Data Structures and Algorithms', 3, bscsId, '3rd Year', '1st Semester');
  insertSubject.run('IT 204', 'Web Systems and Technologies', 3, bsitId, '2nd Year', '1st Semester');
  insertSubject.run('BA 101', 'Principles of Management', 3, bsbaId, '1st Year', '1st Semester');
  insertSubject.run('TM 101', 'Macro Perspective of Tourism', 3, bstmId, '1st Year', '1st Semester');

  const insertAnnouncement = db.prepare(
    'INSERT INTO announcements (title, body, audience) VALUES (?, ?, ?)'
  );
  insertAnnouncement.run(
    'Enrollment for 2nd Semester AY 2025-2026',
    'Enrollment is now open. Please complete your enrollment verification through the Registrar and Student Portal.',
    'all'
  );
  insertAnnouncement.run(
    'Midterm Examination Schedule',
    'Midterm examinations for 1st Semester AY 2025-2026 will be conducted on November 15-20, 2025.',
    'student'
  );
  insertAnnouncement.run(
    'Grade Encoding & Submission Reminder',
    'Faculty members are reminded to encode and submit Prelim, Midterm, and Final grades prior to the deadline.',
    'faculty'
  );
  insertAnnouncement.run(
    'College Maintenance Schedule',
    'Scheduled server maintenance will take place on Sunday from 8:00 PM to 11:00 PM PHT.',
    'all'
  );
}

function syncEnvAdminPasscode(): void {
  const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  const adminEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@mdc.edu.ph').toLowerCase();
  if (!envPasscode) return;

  const existing = db
    .prepare("SELECT id FROM users WHERE role = 'administrator' AND email = ?")
    .get(adminEmail) as { id: number } | undefined;

  const hashed = hashPassword(envPasscode);
  if (existing) {
    db.prepare(
      "UPDATE users SET password_hash = ?, status = 'approved', email_verified = 1, failed_login_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?"
    ).run(hashed, existing.id);
  } else {
    const info = db
      .prepare(
        `INSERT INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, last_name, contact_number, avatar_url)
         VALUES (?, ?, ?, ?, 'administrator', 'approved', 1, 'System', 'Administrator', '09170000000', ?)`
      )
      .run('ADM-0001', 'admin', adminEmail, hashed, '/src/assets/images/avatar_admin_portrait_1795667062629.jpg');
    db.prepare(
      'INSERT INTO admin_profiles (user_id, admin_code, clearance_level) VALUES (?, ?, ?)'
    ).run(info.lastInsertRowid, 'ADM-0001', 'Root Administrator');
  }
}

export function getAdminBootstrapStatus(): {
  needsInitialAdminSetup: boolean;
  envConfigured: boolean;
} {
  const envConfigured = Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim());
  const adminCount = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'administrator'")
    .get() as { count: number };
  return {
    needsInitialAdminSetup: !envConfigured && adminCount.count === 0,
    envConfigured,
  };
}
