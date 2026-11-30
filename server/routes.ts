import express from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import {
  db,
  getAdminBootstrapStatus,
  hashPassword,
  sha256,
  verifyPassword,
} from './db.ts';
import {
  clearSessionCookie,
  createNotification,
  createSession,
  getClientIp,
  logAudit,
  logLoginAttempt,
  requireAuth,
  requireRole,
  setSessionCookie,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  adminBootstrapSchema,
  adminCreateAccountSchema,
  changePasswordSchema,
  facultyRegistrationSchema,
  forgotPasswordSchema,
  loginSchema,
  registrarInviteAcceptSchema,
  registrarInviteCreateSchema,
  resetPasswordSchema,
  studentRegistrationSchema,
  updateProfileSchema,
  type UserRole,
} from '../src/shared/validation.ts';

export const apiRouter = express.Router();

const ROLE_REDIRECT_MAP: Record<UserRole, string> = {
  administrator: '/admin/dashboard',
  faculty: '/faculty/dashboard',
  registrar: '/registrar/dashboard',
  student: '/student/dashboard',
};

function computeEquivalentPoint(finalGrade: number): { point: number; remarks: string } {
  if (finalGrade >= 97) return { point: 1.0, remarks: 'Passed' };
  if (finalGrade >= 94) return { point: 1.25, remarks: 'Passed' };
  if (finalGrade >= 91) return { point: 1.5, remarks: 'Passed' };
  if (finalGrade >= 88) return { point: 1.75, remarks: 'Passed' };
  if (finalGrade >= 85) return { point: 2.0, remarks: 'Passed' };
  if (finalGrade >= 82) return { point: 2.25, remarks: 'Passed' };
  if (finalGrade >= 79) return { point: 2.5, remarks: 'Passed' };
  if (finalGrade >= 75) return { point: 2.75, remarks: 'Passed' };
  if (finalGrade >= 70) return { point: 3.0, remarks: 'Conditional' };
  return { point: 5.0, remarks: 'Failed' };
}

function getUserProfileDetails(userId: number, role: UserRole) {
  if (role === 'student') {
    return db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(userId);
  }
  if (role === 'faculty') {
    return db.prepare('SELECT * FROM faculty_profiles WHERE user_id = ?').get(userId);
  }
  if (role === 'registrar') {
    return db.prepare('SELECT * FROM registrar_profiles WHERE user_id = ?').get(userId);
  }
  return db.prepare('SELECT * FROM admin_profiles WHERE user_id = ?').get(userId);
}

function provisionStarterStudentAcademicData(studentUserId: number, courseCode: string, yearLevel: string, sectionPref: string) {
  const course = db.prepare('SELECT id, code FROM courses WHERE code = ?').get(courseCode) as
    | { id: number; code: string }
    | undefined;
  const ay = db.prepare('SELECT id FROM academic_years WHERE is_current = 1').get() as { id: number } | undefined;
  const sem = db.prepare('SELECT id FROM semesters WHERE is_current = 1').get() as { id: number } | undefined;
  if (!course || !ay || !sem) return;

  const section =
    (sectionPref
      ? (db.prepare('SELECT id, code FROM sections WHERE code = ?').get(sectionPref) as { id: number; code: string } | undefined)
      : undefined) ||
    (db.prepare('SELECT id, code FROM sections WHERE course_id = ? LIMIT 1').get(course.id) as { id: number; code: string } | undefined);

  if (section) {
    db.prepare('UPDATE student_profiles SET section_id = ?, section_name = ? WHERE user_id = ?').run(
      section.id,
      section.code,
      studentUserId
    );
  }

  let subjects = db
    .prepare('SELECT id FROM subjects WHERE course_id = ? LIMIT 5')
    .all(course.id) as { id: number }[];
  if (subjects.length < 3) {
    const extra = db.prepare('SELECT id FROM subjects LIMIT 5').all() as { id: number }[];
    subjects = extra;
  }

  const insertEnrollment = db.prepare(
    `INSERT OR IGNORE INTO enrollments (student_id, course_id, section_id, academic_year_id, semester_id, subject_id, status)
     VALUES (?, ?, ?, ?, ?, ?, 'enrolled')`
  );
  const insertGrade = db.prepare(
    `INSERT OR IGNORE INTO grades (enrollment_id, student_id, subject_id, class_assignment_id, prelim, midterm, final, final_grade, equivalent_point, remarks, status)
     VALUES (?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, 'Pending', 'draft')`
  );

  for (const subj of subjects) {
    const res = insertEnrollment.run(studentUserId, course.id, section?.id ?? null, ay.id, sem.id, subj.id);
    if (res.changes > 0) {
      const assignment = db
        .prepare(
          'SELECT id FROM class_assignments WHERE subject_id = ? AND academic_year_id = ? AND semester_id = ? LIMIT 1'
        )
        .get(subj.id, ay.id, sem.id) as { id: number } | undefined;
      insertGrade.run(res.lastInsertRowid, studentUserId, subj.id, assignment?.id ?? null);
    }
  }
}

function provisionStarterFacultyAssignment(facultyUserId: number, department: string) {
  const ay = db.prepare('SELECT id FROM academic_years WHERE is_current = 1').get() as { id: number } | undefined;
  const sem = db.prepare('SELECT id FROM semesters WHERE is_current = 1').get() as { id: number } | undefined;
  if (!ay || !sem) return;

  const existing = db.prepare('SELECT COUNT(*) AS count FROM class_assignments WHERE faculty_id = ?').get(facultyUserId) as { count: number };
  if (existing.count > 0) return;

  const matchingSubj = db
    .prepare(
      `SELECT s.id AS subject_id, sec.id AS section_id
       FROM subjects s
       JOIN courses c ON c.id = s.course_id
       JOIN sections sec ON sec.course_id = c.id
       WHERE NOT EXISTS (
         SELECT 1 FROM class_assignments ca
         WHERE ca.subject_id = s.id AND ca.section_id = sec.id AND ca.academic_year_id = ? AND ca.semester_id = ?
       )
       ORDER BY CASE WHEN c.department = ? THEN 0 ELSE 1 END
       LIMIT 2`
    )
    .all(ay.id, sem.id, department) as { subject_id: number; section_id: number }[];

  const insertAssignment = db.prepare(
    `INSERT OR IGNORE INTO class_assignments (faculty_id, subject_id, section_id, academic_year_id, semester_id, schedule, room)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  matchingSubj.forEach((row, idx) => {
    const info = insertAssignment.run(
      facultyUserId,
      row.subject_id,
      row.section_id,
      ay.id,
      sem.id,
      idx === 0 ? 'MWF 09:00-10:00 AM' : 'TTH 01:30-03:00 PM',
      idx === 0 ? 'CCS Lab 1' : 'Room 204'
    );
    if (info.changes > 0) {
      db.prepare(
        `UPDATE grades SET class_assignment_id = ?
         WHERE subject_id = ? AND class_assignment_id IS NULL`
      ).run(info.lastInsertRowid, row.subject_id);
    }
  });
}

// ---------- PUBLIC HEALTH & BOOTSTRAP ----------

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'MDC-CGMS' });
});

apiRouter.get('/auth/admin-bootstrap-status', (_req, res) => {
  res.json(getAdminBootstrapStatus());
});

apiRouter.post('/auth/admin-bootstrap', (req, res) => {
  const status = getAdminBootstrapStatus();
  if (!status.needsInitialAdminSetup) {
    res.status(403).json({
      error: 'Initial administrator setup is already locked.',
      code: 'BOOTSTRAP_LOCKED',
    });
    return;
  }

  const parsed = adminBootstrapSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid input',
      issues: parsed.error.issues,
    });
    return;
  }

  const data = parsed.data;
  const dup = db
    .prepare('SELECT id FROM users WHERE email = ? OR username = ? OR institutional_id = ?')
    .get(data.email.toLowerCase(), data.username.toLowerCase(), data.institutionalId);
  if (dup) {
    res.status(409).json({ error: 'Email, username, or institutional ID already exists.' });
    return;
  }

  const passwordHash = hashPassword(data.password);
  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, middle_name, last_name, avatar_url)
         VALUES (?, ?, ?, ?, 'administrator', 'approved', 1, ?, ?, ?, ?)`
      )
      .run(
        data.institutionalId,
        data.username.toLowerCase(),
        data.email.toLowerCase(),
        passwordHash,
        data.firstName,
        data.middleName || '',
        data.lastName,
        '/src/assets/images/avatar_admin_portrait_1795667062629.jpg'
      );

    db.prepare(
      'INSERT INTO admin_profiles (user_id, admin_code, clearance_level) VALUES (?, ?, ?)'
    ).run(info.lastInsertRowid, data.institutionalId, 'Root Administrator');

    const adminUserId = Number(info.lastInsertRowid);

    if (data.includeDemoAccounts) {
      const facInfo = db
        .prepare(
          `INSERT OR IGNORE INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, last_name, contact_number, avatar_url)
           VALUES ('FAC-2025-001', 'faculty', 'faculty@mdc.edu.ph', ?, 'faculty', 'approved', 1, 'Juan', 'Dela Cruz', '09171112222', ?)`
        )
        .run(passwordHash, '/src/assets/images/avatar_faculty_portrait_1795667063231.jpg');
      if (facInfo.changes > 0) {
        const facId = Number(facInfo.lastInsertRowid);
        db.prepare(
          `INSERT INTO faculty_profiles (user_id, employee_id, department, institutional_email, position_title)
           VALUES (?, 'FAC-2025-001', 'College of Computer Studies', 'faculty@mdc.edu.ph', 'Associate Professor')`
        ).run(facId);
        provisionStarterFacultyAssignment(facId, 'College of Computer Studies');
      }

      const regInfo = db
        .prepare(
          `INSERT OR IGNORE INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, last_name, contact_number, avatar_url)
           VALUES ('REG-2025-001', 'registrar', 'registrar@mdc.edu.ph', ?, 'registrar', 'approved', 1, 'Maria', 'Santos', '09173334444', ?)`
        )
        .run(passwordHash, '/src/assets/images/avatar_registrar_portrait_1795667064391.jpg');
      if (regInfo.changes > 0) {
        const regId = Number(regInfo.lastInsertRowid);
        db.prepare(
          `INSERT INTO registrar_profiles (user_id, employee_id, office_unit, permissions_json, authorized_by)
           VALUES (?, 'REG-2025-001', 'Office of the College Registrar', ?, ?)`
        ).run(
          regId,
          JSON.stringify(['verify_grades', 'monitor_approvals', 'process_corrections', 'generate_transcripts']),
          adminUserId
        );
      }

      const studInfo = db
        .prepare(
          `INSERT OR IGNORE INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, middle_name, last_name, date_of_birth, gender, contact_number)
           VALUES ('2025-0001', 'student', 'juan.student@mdc.edu.ph', ?, 'student', 'approved', 1, 'Juan Paolo', 'Santos', 'Dela Cruz', '2005-06-15', 'Male', '09175556666')`
        )
        .run(passwordHash);
      if (studInfo.changes > 0) {
        const studId = Number(studInfo.lastInsertRowid);
        const bscs = db.prepare("SELECT id FROM courses WHERE code = 'BSCS'").get() as { id: number } | undefined;
        db.prepare(
          `INSERT INTO student_profiles (user_id, student_id, course_id, course_code, year_level, section_name)
           VALUES (?, '2025-0001', ?, 'BSCS', '1st Year', 'BSCS 1A')`
        ).run(studId, bscs?.id ?? null);
        provisionStarterStudentAcademicData(studId, 'BSCS', '1st Year', 'BSCS 1A');
      }
    }

    logAudit({
      actorUserId: adminUserId,
      actorRole: 'administrator',
      action: 'INITIAL_ADMIN_CLAIMED',
      targetType: 'users',
      targetId: adminUserId,
      details: {
        email: data.email.toLowerCase(),
        username: data.username.toLowerCase(),
        includeDemoAccounts: Boolean(data.includeDemoAccounts),
      },
      ipAddress: getClientIp(req),
    });

    return adminUserId;
  });

  const adminId = tx();
  res.status(201).json({
    message: data.includeDemoAccounts
      ? 'Root Administrator and sample Faculty, Registrar, and Student accounts created.'
      : 'Root Administrator account created. You may now sign in.',
    adminId,
  });
});

// ---------- AUTHENTICATION ENDPOINTS ----------

function handleLogin(portalType: 'admin' | 'registrar' | 'faculty' | 'student' | 'shared') {
  return (req: express.Request, res: express.Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please enter your credentials.',
      });
      return;
    }

    const { identifier, password, rememberMe } = parsed.data;
    const normalized = identifier.trim().toLowerCase();
    const ip = getClientIp(req);
    const ua = String(req.headers['user-agent'] || '');

    const user = db
      .prepare(
        `SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? OR LOWER(institutional_id) = ?`
      )
      .get(normalized, normalized, normalized) as
      | {
          id: number;
          institutional_id: string;
          username: string;
          email: string;
          password_hash: string;
          role: UserRole;
          status: string;
          email_verified: number;
          first_name: string;
          middle_name: string;
          last_name: string;
          date_of_birth: string;
          gender: string;
          contact_number: string;
          avatar_url: string;
          failed_login_attempts: number;
          locked_until: string | null;
        }
      | undefined;

    if (!user) {
      logLoginAttempt({
        userId: null,
        identifierAttempted: identifier,
        portalType,
        success: false,
        failureReason: 'Invalid credentials',
        ipAddress: ip,
        userAgent: ua,
      });
      res.status(401).json({
        error: 'Invalid institutional ID, email/username, or password.',
        code: 'INVALID_CREDENTIALS',
      });
      return;
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      logLoginAttempt({
        userId: user.id,
        identifierAttempted: identifier,
        portalType,
        success: false,
        failureReason: 'Account temporarily locked due to failed attempts',
        ipAddress: ip,
        userAgent: ua,
      });
      res.status(423).json({
        error: 'Account temporarily locked due to multiple failed sign-in attempts. Try again later or reset your password.',
        code: 'ACCOUNT_LOCKED',
      });
      return;
    }

    if (!verifyPassword(password, user.password_hash)) {
      const nextAttempts = user.failed_login_attempts + 1;
      const lockUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
      db.prepare(
        "UPDATE users SET failed_login_attempts = ?, locked_until = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(nextAttempts, lockUntil, user.id);

      logLoginAttempt({
        userId: user.id,
        identifierAttempted: identifier,
        portalType,
        success: false,
        failureReason: 'Incorrect password',
        ipAddress: ip,
        userAgent: ua,
      });

      res.status(401).json({
        error:
          nextAttempts >= 5
            ? 'Too many failed attempts. Account temporarily locked for 15 minutes.'
            : 'Invalid institutional ID, email/username, or password.',
        code: nextAttempts >= 5 ? 'ACCOUNT_LOCKED' : 'INVALID_CREDENTIALS',
      });
      return;
    }

    const expectedRoleByPortal: Partial<Record<typeof portalType, { role: UserRole; code: string; message: string }>> = {
      admin: {
        role: 'administrator',
        code: 'ADMIN_ROLE_REQUIRED',
        message: 'Access denied. This login portal is restricted to authorized MDC Administrators only.',
      },
      registrar: {
        role: 'registrar',
        code: 'REGISTRAR_ROLE_REQUIRED',
        message: 'Access denied. This login portal is restricted to authorized MDC Registrars. Please use your assigned role login portal.',
      },
      faculty: {
        role: 'faculty',
        code: 'FACULTY_ROLE_REQUIRED',
        message: 'Access denied. This login portal is restricted to MDC Faculty members. Please use your assigned role login portal.',
      },
      student: {
        role: 'student',
        code: 'STUDENT_ROLE_REQUIRED',
        message: 'Access denied. This login portal is restricted to MDC Students. Please use your assigned role login portal.',
      },
    };

    const portalPolicy = expectedRoleByPortal[portalType];
    if (portalPolicy && user.role !== portalPolicy.role) {
      logLoginAttempt({
        userId: user.id,
        identifierAttempted: identifier,
        portalType,
        success: false,
        failureReason: `Role ${user.role} attempted ${portalType} portal login`,
        ipAddress: ip,
        userAgent: ua,
      });
      res.status(401).json({
        error: portalPolicy.message,
        code: portalPolicy.code,
      });
      return;
    }

    if (user.status !== 'approved') {
      logLoginAttempt({
        userId: user.id,
        identifierAttempted: identifier,
        portalType,
        success: false,
        failureReason: `Account status is ${user.status}`,
        ipAddress: ip,
        userAgent: ua,
      });
      res.status(423).json({
        error:
          user.status === 'pending'
            ? 'Your account registration is currently pending administrator approval.'
            : `Your account is currently ${user.status}. Please contact the MDC System Administrator.`,
        code: 'ACCOUNT_NOT_APPROVED',
        accountStatus: user.status,
      });
      return;
    }

    db.prepare(
      "UPDATE users SET failed_login_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?"
    ).run(user.id);

    const { rawToken, expiresAt } = createSession(user.id, Boolean(rememberMe), ip, ua);
    setSessionCookie(req, res, rawToken, expiresAt);

    logLoginAttempt({
      userId: user.id,
      identifierAttempted: identifier,
      portalType,
      success: true,
      ipAddress: ip,
      userAgent: ua,
    });

    const profile = getUserProfileDetails(user.id, user.role);

    res.json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      redirectTo: ROLE_REDIRECT_MAP[user.role],
      user: {
        id: user.id,
        institutionalId: user.institutional_id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status,
        emailVerified: Boolean(user.email_verified),
        firstName: user.first_name,
        middleName: user.middle_name || '',
        lastName: user.last_name,
        dateOfBirth: user.date_of_birth || '',
        gender: user.gender || 'Prefer not to say',
        contactNumber: user.contact_number || '',
        avatarUrl: user.avatar_url || '',
        profile,
      },
    });
  };
}

apiRouter.post('/auth/admin/login', handleLogin('admin'));
apiRouter.post('/auth/registrar/login', handleLogin('registrar'));
apiRouter.post('/auth/faculty/login', handleLogin('faculty'));
apiRouter.post('/auth/student/login', handleLogin('student'));
apiRouter.post('/auth/login', handleLogin('shared'));

// Public Registration: Student ONLY
apiRouter.post('/auth/register/student', (req, res) => {
  if (req.body?.role && req.body.role !== 'student') {
    res.status(403).json({
      error: 'Unauthorized role selection. Only Student or Faculty accounts can be publicly registered.',
      code: 'FORBIDDEN_ROLE',
    });
    return;
  }

  const parsed = studentRegistrationSchema.safeParse({ ...req.body, role: 'student' });
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Validation failed',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const dupEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(d.email.toLowerCase());
  if (dupEmail) {
    res.status(409).json({ error: 'An account with this email address already exists.', field: 'email' });
    return;
  }
  const dupUsername = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(d.username.toLowerCase());
  if (dupUsername) {
    res.status(409).json({ error: 'This username is already taken.', field: 'username' });
    return;
  }
  const dupInst = db
    .prepare('SELECT id FROM users WHERE institutional_id = ?')
    .get(d.institutionalId);
  const dupStud = db
    .prepare('SELECT id FROM student_profiles WHERE student_id = ?')
    .get(d.institutionalId);
  if (dupInst || dupStud) {
    res.status(409).json({ error: 'This Student ID is already registered.', field: 'institutionalId' });
    return;
  }

  const course = db.prepare('SELECT id FROM courses WHERE code = ?').get(d.courseCode) as
    | { id: number }
    | undefined;
  const passwordHash = hashPassword(d.password);
  const verificationRawToken = crypto.randomBytes(24).toString('hex');
  const verificationHash = sha256(verificationRawToken);
  const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const tx = db.transaction(() => {
    const userInfo = db
      .prepare(
        `INSERT INTO users (institutional_id, username, email, password_hash, role, status, email_verified, email_verification_token, email_verification_expires_at, first_name, middle_name, last_name, date_of_birth, gender, contact_number)
         VALUES (?, ?, ?, ?, 'student', 'pending', 0, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.institutionalId,
        d.username.toLowerCase(),
        d.email.toLowerCase(),
        passwordHash,
        verificationHash,
        verificationExpires,
        d.firstName,
        d.middleName || '',
        d.lastName,
        d.dateOfBirth,
        d.gender,
        d.contactNumber
      );
    const userId = Number(userInfo.lastInsertRowid);

    db.prepare(
      `INSERT INTO student_profiles (user_id, student_id, course_id, course_code, year_level, section_name)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      d.institutionalId,
      course?.id ?? null,
      d.courseCode,
      d.yearLevel,
      d.sectionPreference || 'Pending Assignment'
    );

    const reqInfo = db
      .prepare(
        `INSERT INTO registration_requests (user_id, requested_role, institutional_id, submitted_payload_json, status)
         VALUES (?, 'student', ?, ?, 'pending')`
      )
      .run(
        userId,
        d.institutionalId,
        JSON.stringify({
          courseCode: d.courseCode,
          yearLevel: d.yearLevel,
          sectionPreference: d.sectionPreference || '',
          fullName: `${d.firstName} ${d.lastName}`,
          email: d.email.toLowerCase(),
        })
      );

    const admins = db
      .prepare("SELECT id FROM users WHERE role = 'administrator' AND status = 'approved'")
      .all() as { id: number }[];
    for (const adm of admins) {
      createNotification(
        adm.id,
        'New Student Registration Request',
        `${d.firstName} ${d.lastName} (${d.institutionalId} · ${d.courseCode}) submitted a registration awaiting approval.`,
        'registration',
        '/admin/dashboard?tab=registrations'
      );
    }

    logAudit({
      actorUserId: userId,
      actorRole: 'student',
      action: 'STUDENT_REGISTRATION_SUBMITTED',
      targetType: 'registration_requests',
      targetId: Number(reqInfo.lastInsertRowid),
      details: { studentId: d.institutionalId, courseCode: d.courseCode, yearLevel: d.yearLevel },
      ipAddress: getClientIp(req),
    });

    return { userId, requestId: Number(reqInfo.lastInsertRowid) };
  });

  const created = tx();
  res.status(201).json({
    message: 'Student registration submitted and awaiting Administrator approval.',
    status: 'pending',
    role: 'student',
    requestId: created.requestId,
    institutionalId: d.institutionalId,
    emailVerificationLink: `/account/verified?token=${verificationRawToken}`,
  });
});

// Public Registration: Faculty ONLY
apiRouter.post('/auth/register/faculty', (req, res) => {
  if (req.body?.role && req.body.role !== 'faculty') {
    res.status(403).json({
      error: 'Unauthorized role selection. Only Student or Faculty accounts can be publicly registered.',
      code: 'FORBIDDEN_ROLE',
    });
    return;
  }

  const parsed = facultyRegistrationSchema.safeParse({ ...req.body, role: 'faculty' });
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Validation failed',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const dupEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(d.email.toLowerCase());
  if (dupEmail) {
    res.status(409).json({ error: 'An account with this email address already exists.', field: 'email' });
    return;
  }
  const dupUsername = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(d.username.toLowerCase());
  if (dupUsername) {
    res.status(409).json({ error: 'This username is already taken.', field: 'username' });
    return;
  }

  let resolvedFacultyId = d.institutionalId.trim();
  if (resolvedFacultyId) {
    const dupInst = db
      .prepare('SELECT id FROM users WHERE LOWER(institutional_id) = ?')
      .get(resolvedFacultyId.toLowerCase());
    const dupEmp = db
      .prepare('SELECT id FROM faculty_profiles WHERE LOWER(employee_id) = ?')
      .get(resolvedFacultyId.toLowerCase());
    if (dupInst || dupEmp) {
      res.status(409).json({ error: 'This Faculty ID is already registered.', field: 'institutionalId' });
      return;
    }
  } else {
    do {
      resolvedFacultyId = `FAC-PEND-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    } while (
      db.prepare('SELECT id FROM users WHERE institutional_id = ?').get(resolvedFacultyId) ||
      db.prepare('SELECT id FROM faculty_profiles WHERE employee_id = ?').get(resolvedFacultyId)
    );
  }

  const resolvedInstitutionalEmail = (d.institutionalEmail.trim() || d.email).toLowerCase();
  const passwordHash = hashPassword(d.password);
  const verificationRawToken = crypto.randomBytes(24).toString('hex');
  const verificationHash = sha256(verificationRawToken);
  const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const tx = db.transaction(() => {
    const userInfo = db
      .prepare(
        `INSERT INTO users (institutional_id, username, email, password_hash, role, status, email_verified, email_verification_token, email_verification_expires_at, first_name, middle_name, last_name, date_of_birth, gender, contact_number, avatar_url)
         VALUES (?, ?, ?, ?, 'faculty', 'pending', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        resolvedFacultyId,
        d.username.toLowerCase(),
        d.email.toLowerCase(),
        passwordHash,
        verificationHash,
        verificationExpires,
        d.firstName,
        d.middleName || '',
        d.lastName,
        d.dateOfBirth,
        d.gender,
        d.contactNumber,
        '/src/assets/images/avatar_faculty_portrait_1795667063231.jpg'
      );
    const userId = Number(userInfo.lastInsertRowid);

    db.prepare(
      `INSERT INTO faculty_profiles (user_id, employee_id, department, institutional_email, position_title)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      userId,
      resolvedFacultyId,
      d.department,
      resolvedInstitutionalEmail,
      d.positionTitle || 'Instructor'
    );

    const reqInfo = db
      .prepare(
        `INSERT INTO registration_requests (user_id, requested_role, institutional_id, submitted_payload_json, status)
         VALUES (?, 'faculty', ?, ?, 'pending')`
      )
      .run(
        userId,
        resolvedFacultyId,
        JSON.stringify({
          department: d.department,
          institutionalEmail: resolvedInstitutionalEmail,
          positionTitle: d.positionTitle || 'Instructor',
          fullName: `${d.firstName} ${d.lastName}`,
        })
      );

    const admins = db
      .prepare("SELECT id FROM users WHERE role = 'administrator' AND status = 'approved'")
      .all() as { id: number }[];
    for (const adm of admins) {
      createNotification(
        adm.id,
        'New Faculty Registration Request',
        `${d.firstName} ${d.lastName} (${resolvedFacultyId} · ${d.department}) submitted a faculty registration awaiting approval.`,
        'registration',
        '/admin/dashboard?tab=registrations'
      );
    }

    logAudit({
      actorUserId: userId,
      actorRole: 'faculty',
      action: 'FACULTY_REGISTRATION_SUBMITTED',
      targetType: 'registration_requests',
      targetId: Number(reqInfo.lastInsertRowid),
      details: { employeeId: resolvedFacultyId, department: d.department },
      ipAddress: getClientIp(req),
    });

    return { userId, requestId: Number(reqInfo.lastInsertRowid) };
  });

  const created = tx();
  res.status(201).json({
    message: 'Faculty registration submitted and awaiting Administrator approval.',
    status: 'pending',
    role: 'faculty',
    requestId: created.requestId,
    institutionalId: resolvedFacultyId,
    emailVerificationLink: `/account/verified?token=${verificationRawToken}`,
  });
});

// Reject unauthorized generic registration attempts for admin/registrar
apiRouter.post('/auth/register', (req, res) => {
  const role = String(req.body?.role || '').toLowerCase();
  res.status(403).json({
    error:
      role === 'administrator' || role === 'registrar'
        ? `Public registration for ${role} accounts is strictly prohibited.`
        : 'Use /api/auth/register/student or /api/auth/register/faculty.',
    code: 'FORBIDDEN_ROLE',
  });
});

apiRouter.get('/auth/verify-email', (req, res) => {
  const token = String(req.query.token || '').trim();
  if (!token) {
    res.status(400).json({ verified: false, error: 'Verification token is missing.' });
    return;
  }

  const tokenHash = sha256(token);
  const user = db
    .prepare(
      'SELECT id, email, role, status, email_verification_expires_at FROM users WHERE email_verification_token = ?'
    )
    .get(tokenHash) as
    | {
        id: number;
        email: string;
        role: UserRole;
        status: string;
        email_verification_expires_at: string | null;
      }
    | undefined;

  if (!user) {
    res.status(400).json({ verified: false, error: 'Verification link is invalid or has already been used.' });
    return;
  }

  if (
    user.email_verification_expires_at &&
    new Date(user.email_verification_expires_at).getTime() < Date.now()
  ) {
    res.status(400).json({ verified: false, error: 'Verification link has expired.' });
    return;
  }

  db.prepare(
    "UPDATE users SET email_verified = 1, email_verification_token = NULL, email_verification_expires_at = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(user.id);

  logAudit({
    actorUserId: user.id,
    actorRole: user.role,
    action: 'EMAIL_VERIFIED',
    targetType: 'users',
    targetId: user.id,
    details: { email: user.email },
    ipAddress: getClientIp(req),
  });

  res.json({
    verified: true,
    accountStatus: user.status,
    role: user.role,
  });
});

// Invitation-Based Registrar Access
apiRouter.get('/auth/registrar-invite/validate', (req, res) => {
  const token = String(req.query.token || '').trim();
  if (!token) {
    res.status(400).json({ valid: false, error: 'Invitation token is required.' });
    return;
  }

  const tokenHash = sha256(token);
  const invite = db
    .prepare(
      `SELECT id, email, institutional_id, first_name, middle_name, last_name, office_unit, expires_at, used_at
       FROM registrar_invitations
       WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: number;
        email: string;
        institutional_id: string;
        first_name: string;
        middle_name: string;
        last_name: string;
        office_unit: string;
        expires_at: string;
        used_at: string | null;
      }
    | undefined;

  if (!invite || invite.used_at) {
    res.status(400).json({ valid: false, error: 'This registrar invitation token is invalid or has already been claimed.' });
    return;
  }

  if (new Date(invite.expires_at).getTime() < Date.now()) {
    res.status(400).json({ valid: false, error: 'This registrar invitation token has expired. Ask an Administrator for a new invitation.' });
    return;
  }

  res.json({
    valid: true,
    invite: {
      email: invite.email,
      institutionalId: invite.institutional_id,
      firstName: invite.first_name,
      middleName: invite.middle_name || '',
      lastName: invite.last_name,
      officeUnit: invite.office_unit,
      expiresAt: invite.expires_at,
    },
  });
});

apiRouter.post('/auth/registrar-invite/accept', (req, res) => {
  const parsed = registrarInviteAcceptSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid invitation claim data.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const tokenHash = sha256(d.token);
  const invite = db
    .prepare('SELECT * FROM registrar_invitations WHERE token_hash = ?')
    .get(tokenHash) as
    | {
        id: number;
        email: string;
        institutional_id: string;
        first_name: string;
        middle_name: string;
        last_name: string;
        office_unit: string;
        permissions_json: string;
        invited_by: number | null;
        expires_at: string;
        used_at: string | null;
      }
    | undefined;

  if (!invite || invite.used_at) {
    res.status(400).json({ error: 'This registrar invitation token is invalid or has already been claimed.' });
    return;
  }

  if (new Date(invite.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'This registrar invitation token has expired.' });
    return;
  }

  const dupUsername = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(d.username.toLowerCase());
  if (dupUsername) {
    res.status(409).json({ error: 'This username is already taken.', field: 'username' });
    return;
  }

  const dupEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(invite.email.toLowerCase());
  const dupInst = db.prepare('SELECT id FROM users WHERE LOWER(institutional_id) = ?').get(invite.institutional_id.toLowerCase());
  if (dupEmail || dupInst) {
    res.status(409).json({ error: 'An account for this invited Registrar already exists.' });
    return;
  }

  const passwordHash = hashPassword(d.password);
  const createdId = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, middle_name, last_name, contact_number, avatar_url)
         VALUES (?, ?, ?, ?, 'registrar', 'approved', 1, ?, ?, ?, ?, ?)`
      )
      .run(
        invite.institutional_id,
        d.username.toLowerCase(),
        invite.email.toLowerCase(),
        passwordHash,
        invite.first_name,
        invite.middle_name || '',
        invite.last_name,
        d.contactNumber,
        '/src/assets/images/avatar_registrar_portrait_1795667064391.jpg'
      );
    const userId = Number(info.lastInsertRowid);

    db.prepare(
      `INSERT INTO registrar_profiles (user_id, employee_id, office_unit, permissions_json, authorized_by)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      userId,
      invite.institutional_id,
      invite.office_unit || 'Office of the College Registrar',
      invite.permissions_json || '[]',
      invite.invited_by
    );

    db.prepare("UPDATE registrar_invitations SET used_at = datetime('now') WHERE id = ?").run(invite.id);

    logAudit({
      actorUserId: userId,
      actorRole: 'registrar',
      action: 'REGISTRAR_INVITATION_ACCEPTED',
      targetType: 'users',
      targetId: userId,
      details: { institutionalId: invite.institutional_id, email: invite.email.toLowerCase() },
      ipAddress: getClientIp(req),
    });

    return userId;
  })();

  res.status(201).json({
    message: 'Registrar account activated via Administrator invitation. You may now sign in.',
    userId: createdId,
    institutionalId: invite.institutional_id,
    email: invite.email,
  });
});

// Forgot password: NEVER reveal whether email is registered!
apiRouter.post('/auth/forgot-password', (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a valid email address.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const user = db
    .prepare('SELECT id, role FROM users WHERE LOWER(email) = ?')
    .get(email) as { id: number; role: UserRole } | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO password_reset_requests (user_id, token_hash, expires_at, requested_ip)
       VALUES (?, ?, ?, ?)`
    ).run(user.id, tokenHash, expiresAt, getClientIp(req));

    logAudit({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_REQUESTED',
      targetType: 'password_reset_requests',
      targetId: user.id,
      details: { expiresAt },
      ipAddress: getClientIp(req),
    });

    // Server log only (never sent in HTTP response to avoid email enumeration)
    console.info(`[MDC-CGMS] Password reset requested for user #${user.id}. Token: ${rawToken}`);
  }

  res.json({
    message:
      'If an account is registered with that email address, a password recovery link has been issued. Please check your inbox or contact the MDC Administrator if SMTP delivery is not configured.',
  });
});

apiRouter.get('/auth/reset-password/validate', (req, res) => {
  const token = String(req.query.token || '').trim();
  if (!token) {
    res.status(400).json({ valid: false, error: 'Recovery token is missing.' });
    return;
  }

  const tokenHash = sha256(token);
  const record = db
    .prepare('SELECT id, expires_at, used_at FROM password_reset_requests WHERE token_hash = ?')
    .get(tokenHash) as { id: number; expires_at: string; used_at: string | null } | undefined;

  if (!record || record.used_at) {
    res.status(400).json({ valid: false, error: 'This password recovery link is invalid or has already been used.' });
    return;
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    res.status(400).json({ valid: false, error: 'This password recovery link has expired. Please request a new one.' });
    return;
  }

  res.json({ valid: true });
});

apiRouter.post('/auth/reset-password', (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid password reset submission.',
      issues: parsed.error.issues,
    });
    return;
  }

  const tokenHash = sha256(parsed.data.token);
  const record = db
    .prepare(
      `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at, u.role
       FROM password_reset_requests pr
       JOIN users u ON u.id = pr.user_id
       WHERE pr.token_hash = ?`
    )
    .get(tokenHash) as
    | { id: number; user_id: number; expires_at: string; used_at: string | null; role: UserRole }
    | undefined;

  if (!record || record.used_at) {
    res.status(400).json({ error: 'Recovery token is invalid or has already been used.' });
    return;
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Recovery token has expired. Please submit a new request.' });
    return;
  }

  const newHash = hashPassword(parsed.data.newPassword);
  db.transaction(() => {
    db.prepare(
      "UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?"
    ).run(newHash, record.user_id);

    db.prepare("UPDATE password_reset_requests SET used_at = datetime('now') WHERE id = ?").run(record.id);
    db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL").run(
      record.user_id
    );

    logAudit({
      actorUserId: record.user_id,
      actorRole: record.role,
      action: 'PASSWORD_RESET_COMPLETED',
      targetType: 'users',
      targetId: record.user_id,
      ipAddress: getClientIp(req),
    });
  })();

  res.json({ message: 'Your password has been reset successfully. You may now sign in.' });
});

// ---------- AUTHENTICATED USER ROUTES ----------

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const profile = getUserProfileDetails(user.id, user.role);
  const unreadRow = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(user.id) as { count: number };

  res.json({
    user: {
      ...user,
      profile,
    },
    unreadNotifications: unreadRow.count,
  });
});

apiRouter.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.sessionId) {
    db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE id = ?").run(req.sessionId);
  }
  clearSessionCookie(req, res);
  logAudit({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_LOGOUT',
    targetType: 'sessions',
    targetId: req.sessionId,
    ipAddress: getClientIp(req),
  });
  res.json({ message: 'Signed out securely.' });
});

apiRouter.post('/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    return;
  }

  const row = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(req.user!.id) as { password_hash: string };

  if (!verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  const newHash = hashPassword(parsed.data.newPassword);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    newHash,
    req.user!.id
  );
  if (req.sessionId) {
    db.prepare(
      "UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND id != ? AND revoked_at IS NULL"
    ).run(req.user!.id, req.sessionId);
  }

  logAudit({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PASSWORD_CHANGED',
    targetType: 'users',
    targetId: req.user!.id,
    ipAddress: getClientIp(req),
  });

  res.json({ message: 'Password updated successfully.' });
});

apiRouter.patch('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }

  const d = parsed.data;
  db.prepare(
    `UPDATE users
     SET first_name = ?, middle_name = ?, last_name = ?, contact_number = ?, gender = ?, date_of_birth = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(d.firstName, d.middleName || '', d.lastName, d.contactNumber, d.gender, d.dateOfBirth, req.user!.id);

  logAudit({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PROFILE_UPDATED',
    targetType: 'users',
    targetId: req.user!.id,
    ipAddress: getClientIp(req),
  });

  res.json({ message: 'Profile updated successfully.' });
});

apiRouter.get('/auth/login-history', requireAuth, (req: AuthenticatedRequest, res) => {
  const history = db
    .prepare(
      `SELECT id, identifier_attempted, portal_type, success, failure_reason, ip_address, user_agent, created_at
       FROM login_history
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 25`
    )
    .all(req.user!.id);
  res.json({ history });
});

apiRouter.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ notifications });
});

apiRouter.patch('/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT user_id FROM notifications WHERE id = ?').get(id) as
    | { user_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- ADMINISTRATOR ROUTES ----------

apiRouter.get('/admin/dashboard', requireAuth, requireRole('administrator'), (_req, res) => {
  const studentCount = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student'").get() as { c: number }).c;
  const facultyCount = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'faculty'").get() as { c: number }).c;
  const courseCount = (db.prepare('SELECT COUNT(*) AS c FROM courses').get() as { c: number }).c;
  const pendingRegistrations = (db.prepare("SELECT COUNT(*) AS c FROM registration_requests WHERE status = 'pending'").get() as { c: number }).c;

  const totalSubmissions = (db.prepare('SELECT COUNT(*) AS c FROM grade_submissions').get() as { c: number }).c;
  const approvedSubmissions = (db.prepare("SELECT COUNT(*) AS c FROM grade_submissions WHERE status IN ('verified','approved')").get() as { c: number }).c;
  const submissionRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 92;

  const programStats = db
    .prepare(
      `SELECT
         c.code AS program,
         c.name AS programName,
         COUNT(DISTINCT sp.user_id) AS enrolledStudents
       FROM courses c
       LEFT JOIN student_profiles sp ON sp.course_id = c.id
       GROUP BY c.id`
    )
    .all();

  const announcements = db.prepare('SELECT * FROM announcements ORDER BY id DESC LIMIT 5').all();
  const recentActivities = db
    .prepare(
      `SELECT a.id, a.actor_role, a.action, a.target_type, a.target_id, a.created_at, u.first_name, u.last_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ORDER BY a.id DESC
       LIMIT 8`
    )
    .all();

  res.json({
    kpis: {
      totalStudents: studentCount,
      totalFaculty: facultyCount,
      totalCourses: courseCount,
      pendingRegistrations,
      submissionRate,
    },
    programStats,
    announcements,
    recentActivities,
  });
});

apiRouter.get('/admin/registrations', requireAuth, requireRole('administrator'), (req, res) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const rows = statusFilter
    ? db
        .prepare(
          `SELECT rr.*, u.username, u.email, u.first_name, u.middle_name, u.last_name, u.contact_number, u.email_verified, u.status AS user_status
           FROM registration_requests rr
           JOIN users u ON u.id = rr.user_id
           WHERE rr.status = ?
           ORDER BY rr.id DESC`
        )
        .all(statusFilter)
    : db
        .prepare(
          `SELECT rr.*, u.username, u.email, u.first_name, u.middle_name, u.last_name, u.contact_number, u.email_verified, u.status AS user_status
           FROM registration_requests rr
           JOIN users u ON u.id = rr.user_id
           ORDER BY rr.id DESC`
        )
        .all();

  res.json({ registrations: rows });
});

apiRouter.post('/admin/registrations/:id/review', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.id);
  const schema = z.object({
    decision: z.enum(['approved', 'rejected']),
    notes: z.string().trim().max(500).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review decision' });
    return;
  }

  const reg = db
    .prepare('SELECT * FROM registration_requests WHERE id = ?')
    .get(requestId) as
    | {
        id: number;
        user_id: number;
        requested_role: 'student' | 'faculty';
        institutional_id: string;
        submitted_payload_json: string;
        status: string;
      }
    | undefined;

  if (!reg) {
    res.status(404).json({ error: 'Registration request not found.' });
    return;
  }

  const { decision, notes } = parsed.data;
  db.transaction(() => {
    db.prepare(
      `UPDATE registration_requests
       SET status = ?, reviewed_by = ?, review_notes = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    ).run(decision, req.user!.id, notes, requestId);

    db.prepare(
      `UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(decision, reg.user_id);

    if (decision === 'approved') {
      const payload = JSON.parse(reg.submitted_payload_json || '{}') as Record<string, string>;
      if (reg.requested_role === 'student') {
        provisionStarterStudentAcademicData(
          reg.user_id,
          payload.courseCode || 'BSCS',
          payload.yearLevel || '1st Year',
          payload.sectionPreference || ''
        );
      } else if (reg.requested_role === 'faculty') {
        provisionStarterFacultyAssignment(reg.user_id, payload.department || 'College of Computer Studies');
      }
    }

    createNotification(
      reg.user_id,
      decision === 'approved' ? 'Account Approved' : 'Account Registration Rejected',
      decision === 'approved'
        ? 'Your Metro Dumaguete College CGMS account has been approved. You may now sign in to your portal.'
        : `Your registration request was declined.${notes ? ` Reason: ${notes}` : ''}`,
      decision === 'approved' ? 'success' : 'error'
    );

    logAudit({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: decision === 'approved' ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED',
      targetType: 'registration_requests',
      targetId: requestId,
      details: { userId: reg.user_id, requestedRole: reg.requested_role, notes },
      ipAddress: getClientIp(req),
    });
  })();

  res.json({ message: `Registration ${decision} successfully.` });
});

apiRouter.get('/admin/users', requireAuth, requireRole('administrator'), (_req, res) => {
  const users = db
    .prepare(
      `SELECT id, institutional_id, username, email, role, status, email_verified, first_name, middle_name, last_name, contact_number, failed_login_attempts, locked_until, created_at, updated_at
       FROM users
       ORDER BY id DESC`
    )
    .all();
  res.json({ users });
});

apiRouter.post('/admin/users', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const parsed = adminCreateAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Validation failed',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const dup = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? OR institutional_id = ?')
    .get(d.email.toLowerCase(), d.username.toLowerCase(), d.institutionalId);
  if (dup) {
    res.status(409).json({ error: 'Email, username, or institutional ID already exists.' });
    return;
  }

  const avatarMap: Record<UserRole, string> = {
    administrator: '/src/assets/images/avatar_admin_portrait_1795667062629.jpg',
    faculty: '/src/assets/images/avatar_faculty_portrait_1795667063231.jpg',
    registrar: '/src/assets/images/avatar_registrar_portrait_1795667064391.jpg',
    student: '',
  };

  const passwordHash = hashPassword(d.password);
  const newUserId = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO users (institutional_id, username, email, password_hash, role, status, email_verified, first_name, middle_name, last_name, date_of_birth, gender, contact_number, avatar_url)
         VALUES (?, ?, ?, ?, ?, 'approved', 1, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.institutionalId,
        d.username.toLowerCase(),
        d.email.toLowerCase(),
        passwordHash,
        d.role,
        d.firstName,
        d.middleName || '',
        d.lastName,
        d.dateOfBirth,
        d.gender,
        d.contactNumber,
        avatarMap[d.role]
      );
    const userId = Number(info.lastInsertRowid);

    if (d.role === 'registrar') {
      db.prepare(
        `INSERT INTO registrar_profiles (user_id, employee_id, office_unit, permissions_json, authorized_by)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        userId,
        d.institutionalId,
        'Office of the College Registrar',
        JSON.stringify(d.registrarPermissions),
        req.user!.id
      );
    } else if (d.role === 'administrator') {
      db.prepare(
        `INSERT INTO admin_profiles (user_id, admin_code, clearance_level, designated_by)
         VALUES (?, ?, ?, ?)`
      ).run(userId, d.institutionalId, 'System Administrator', req.user!.id);
    } else if (d.role === 'faculty') {
      db.prepare(
        `INSERT INTO faculty_profiles (user_id, employee_id, department, institutional_email, position_title)
         VALUES (?, ?, ?, ?, ?)`
      ).run(userId, d.institutionalId, d.department, d.email.toLowerCase(), 'Instructor');
      provisionStarterFacultyAssignment(userId, d.department);
    } else if (d.role === 'student') {
      const course = db.prepare('SELECT id FROM courses WHERE code = ?').get(d.courseCode) as
        | { id: number }
        | undefined;
      db.prepare(
        `INSERT INTO student_profiles (user_id, student_id, course_id, course_code, year_level, section_name)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(userId, d.institutionalId, course?.id ?? null, d.courseCode, d.yearLevel, d.sectionCode || 'BSCS 1A');
      provisionStarterStudentAcademicData(userId, d.courseCode, d.yearLevel, d.sectionCode);
    }

    logAudit({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: 'ADMIN_CREATED_ACCOUNT',
      targetType: 'users',
      targetId: userId,
      details: { role: d.role, institutionalId: d.institutionalId, email: d.email.toLowerCase() },
      ipAddress: getClientIp(req),
    });

    return userId;
  })();

  res.status(201).json({
    message: `${d.role} account created and approved.`,
    userId: newUserId,
  });
});

apiRouter.get('/admin/registrar-invitations', requireAuth, requireRole('administrator'), (_req, res) => {
  const invitations = db
    .prepare(
      `SELECT id, email, institutional_id, first_name, middle_name, last_name, office_unit, expires_at, used_at, created_at
       FROM registrar_invitations
       ORDER BY id DESC
       LIMIT 30`
    )
    .all();
  res.json({ invitations });
});

apiRouter.post('/admin/registrar-invitations', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const parsed = registrarInviteCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid invitation fields.',
      issues: parsed.error.issues,
    });
    return;
  }

  const d = parsed.data;
  const dupUser = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(institutional_id) = ?')
    .get(d.email.toLowerCase(), d.institutionalId.toLowerCase());
  if (dupUser) {
    res.status(409).json({ error: 'A user with this email or Registrar ID already exists.' });
    return;
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const info = db
    .prepare(
      `INSERT INTO registrar_invitations (token_hash, email, institutional_id, first_name, middle_name, last_name, office_unit, permissions_json, invited_by, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tokenHash,
      d.email.toLowerCase(),
      d.institutionalId,
      d.firstName,
      d.middleName || '',
      d.lastName,
      d.officeUnit || 'Office of the College Registrar',
      JSON.stringify(d.registrarPermissions),
      req.user!.id,
      expiresAt
    );

  logAudit({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'REGISTRAR_INVITATION_ISSUED',
    targetType: 'registrar_invitations',
    targetId: Number(info.lastInsertRowid),
    details: { email: d.email.toLowerCase(), institutionalId: d.institutionalId, expiresAt },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({
    message: 'Registrar invitation issued.',
    inviteToken: rawToken,
    inviteLink: `/registrar/login?invite=${rawToken}`,
    expiresAt,
  });
});

apiRouter.patch('/admin/users/:id/status', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const targetId = Number(req.params.id);
  const schema = z.object({
    status: z.enum(['approved', 'rejected', 'suspended', 'inactive', 'pending']),
    reason: z.string().trim().max(300).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update' });
    return;
  }

  if (targetId === req.user!.id && parsed.data.status !== 'approved') {
    res.status(400).json({ error: 'You cannot suspend or deactivate your own administrator account.' });
    return;
  }

  const target = db.prepare('SELECT id, role, status FROM users WHERE id = ?').get(targetId) as
    | { id: number; role: UserRole; status: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  db.transaction(() => {
    db.prepare(
      "UPDATE users SET status = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?"
    ).run(parsed.data.status, targetId);

    if (parsed.data.status !== 'approved') {
      db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL").run(
        targetId
      );
    }

    createNotification(
      targetId,
      `Account Status Updated: ${parsed.data.status.toUpperCase()}`,
      parsed.data.reason || `Your account status has been changed to ${parsed.data.status} by an administrator.`,
      parsed.data.status === 'approved' ? 'success' : 'warning'
    );

    logAudit({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: `USER_STATUS_${parsed.data.status.toUpperCase()}`,
      targetType: 'users',
      targetId,
      details: { previousStatus: target.status, newStatus: parsed.data.status, reason: parsed.data.reason },
      ipAddress: getClientIp(req),
    });
  })();

  res.json({ message: `User status updated to ${parsed.data.status}.` });
});

apiRouter.post('/admin/users/:id/recovery-link', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const targetId = Number(req.params.id);
  const target = db.prepare('SELECT id, email, role FROM users WHERE id = ?').get(targetId) as
    | { id: number; email: string; role: UserRole }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare(
    'INSERT INTO password_reset_requests (user_id, token_hash, expires_at, requested_ip) VALUES (?, ?, ?, ?)'
  ).run(target.id, tokenHash, expiresAt, getClientIp(req));

  logAudit({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'ADMIN_ISSUED_RECOVERY_LINK',
    targetType: 'password_reset_requests',
    targetId: target.id,
    details: { email: target.email },
    ipAddress: getClientIp(req),
  });

  res.json({
    recoveryPath: `/reset-password?token=${rawToken}`,
    expiresAt,
  });
});

apiRouter.get('/admin/audit-logs', requireAuth, requireRole('administrator'), (_req, res) => {
  const logs = db
    .prepare(
      `SELECT a.*, u.username, u.first_name, u.last_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ORDER BY a.id DESC
       LIMIT 100`
    )
    .all();
  res.json({ logs });
});

apiRouter.get('/admin/login-history', requireAuth, requireRole('administrator'), (_req, res) => {
  const history = db
    .prepare(
      `SELECT lh.*, u.role, u.first_name, u.last_name
       FROM login_history lh
       LEFT JOIN users u ON u.id = lh.user_id
       ORDER BY lh.id DESC
       LIMIT 100`
    )
    .all();
  res.json({ history });
});

apiRouter.get('/admin/academic', requireAuth, requireRole('administrator'), (_req, res) => {
  const courses = db.prepare('SELECT * FROM courses ORDER BY code').all();
  const subjects = db
    .prepare(
      `SELECT s.*, c.code AS course_code
       FROM subjects s
       JOIN courses c ON c.id = s.course_id
       ORDER BY s.code`
    )
    .all();
  const sections = db
    .prepare(
      `SELECT sec.*, c.code AS course_code
       FROM sections sec
       JOIN courses c ON c.id = sec.course_id
       ORDER BY sec.code`
    )
    .all();
  const gradeSubmissions = db
    .prepare(
      `SELECT gs.*, sub.code AS subject_code, sub.title AS subject_title, sec.code AS section_code,
              u.first_name || ' ' || u.last_name AS faculty_name
       FROM grade_submissions gs
       JOIN class_assignments ca ON ca.id = gs.class_assignment_id
       JOIN subjects sub ON sub.id = ca.subject_id
       JOIN sections sec ON sec.id = ca.section_id
       JOIN users u ON u.id = gs.faculty_id
       ORDER BY gs.id DESC`
    )
    .all();
  const announcements = db.prepare('SELECT * FROM announcements ORDER BY id DESC').all();

  res.json({ courses, subjects, sections, gradeSubmissions, announcements });
});

apiRouter.post('/admin/announcements', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(5).max(2000),
    audience: z.enum(['all', 'student', 'faculty', 'registrar']).default('all'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid announcement' });
    return;
  }

  const info = db
    .prepare('INSERT INTO announcements (title, body, audience, author_id) VALUES (?, ?, ?, ?)')
    .run(parsed.data.title, parsed.data.body, parsed.data.audience, req.user!.id);

  logAudit({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'ANNOUNCEMENT_PUBLISHED',
    targetType: 'announcements',
    targetId: Number(info.lastInsertRowid),
    details: { title: parsed.data.title, audience: parsed.data.audience },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Announcement published.' });
});

apiRouter.post('/admin/grade-approvals/:submissionId', requireAuth, requireRole('administrator'), (req: AuthenticatedRequest, res) => {
  const submissionId = Number(req.params.submissionId);
  const schema = z.object({
    decision: z.enum(['approved', 'rejected']),
    notes: z.string().trim().max(500).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid approval payload' });
    return;
  }

  const sub = db.prepare('SELECT * FROM grade_submissions WHERE id = ?').get(submissionId) as
    | { id: number; class_assignment_id: number; faculty_id: number }
    | undefined;
  if (!sub) {
    res.status(404).json({ error: 'Submission not found' });
    return;
  }

  const nextStatus = parsed.data.decision === 'approved' ? 'approved' : 'returned';
  db.transaction(() => {
    db.prepare(
      "UPDATE grade_submissions SET status = ?, verified_by = ?, verified_at = datetime('now'), remarks = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextStatus, req.user!.id, parsed.data.notes, submissionId);

    db.prepare(
      "UPDATE grades SET status = ?, updated_at = datetime('now') WHERE class_assignment_id = ?"
    ).run(parsed.data.decision === 'approved' ? 'approved' : 'returned', sub.class_assignment_id);

    db.prepare(
      'INSERT INTO grade_approvals (grade_submission_id, reviewer_id, reviewer_role, decision, notes) VALUES (?, ?, ?, ?, ?)'
    ).run(submissionId, req.user!.id, 'administrator', parsed.data.decision, parsed.data.notes);

    logAudit({
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      action: `GRADE_SUBMISSION_${parsed.data.decision.toUpperCase()}`,
      targetType: 'grade_submissions',
      targetId: submissionId,
      ipAddress: getClientIp(req),
    });
  })();

  res.json({ message: `Grade submission ${parsed.data.decision}.` });
});

// ---------- FACULTY ROUTES ----------

apiRouter.get('/faculty/dashboard', requireAuth, requireRole('faculty'), (req: AuthenticatedRequest, res) => {
  const facultyId = req.user!.id;
  const profile = db.prepare('SELECT * FROM faculty_profiles WHERE user_id = ?').get(facultyId);

  const classes = db
    .prepare(
      `SELECT ca.*, sub.code AS subject_code, sub.title AS subject_title, sub.units,
              sec.code AS section_code, c.code AS course_code, ay.label AS academic_year, sem.name AS semester_name,
              (SELECT COUNT(*) FROM grades g WHERE g.class_assignment_id = ca.id) AS student_count
       FROM class_assignments ca
       JOIN subjects sub ON sub.id = ca.subject_id
       JOIN sections sec ON sec.id = ca.section_id
       JOIN courses c ON c.id = sec.course_id
       JOIN academic_years ay ON ay.id = ca.academic_year_id
       JOIN semesters sem ON sem.id = ca.semester_id
       WHERE ca.faculty_id = ?`
    )
    .all(facultyId) as Array<{ id: number; student_count: number; subject_code: string; subject_title: string; section_code: string; course_code: string }>;

  const totalStudents = classes.reduce((acc, c) => acc + c.student_count, 0);
  const encodedRow = db
    .prepare(
      `SELECT COUNT(*) AS c FROM grades g
       JOIN class_assignments ca ON ca.id = g.class_assignment_id
       WHERE ca.faculty_id = ? AND g.final_grade IS NOT NULL`
    )
    .get(facultyId) as { c: number };
  const pendingSubRow = db
    .prepare(
      `SELECT COUNT(*) AS c FROM class_assignments ca
       WHERE ca.faculty_id = ? AND NOT EXISTS (
         SELECT 1 FROM grade_submissions gs WHERE gs.class_assignment_id = ca.id AND gs.status IN ('verified','approved')
       )`
    )
    .get(facultyId) as { c: number };

  const submissions = db
    .prepare(
      `SELECT gs.*, sub.code AS subject_code, sec.code AS section_code
       FROM grade_submissions gs
       JOIN class_assignments ca ON ca.id = gs.class_assignment_id
       JOIN subjects sub ON sub.id = ca.subject_id
       JOIN sections sec ON sec.id = ca.section_id
       WHERE gs.faculty_id = ?
       ORDER BY gs.id DESC`
    )
    .all(facultyId);

  const announcements = db
    .prepare("SELECT * FROM announcements WHERE audience IN ('all', 'faculty') ORDER BY id DESC LIMIT 5")
    .all();

  res.json({
    profile,
    kpis: {
      mySubjects: classes.length,
      totalStudents,
      gradesEncoded: encodedRow.c,
      pendingSubmissions: pendingSubRow.c,
    },
    classes,
    submissions,
    announcements,
  });
});

apiRouter.get('/faculty/classes/:assignmentId/students', requireAuth, requireRole('faculty'), (req: AuthenticatedRequest, res) => {
  const assignmentId = Number(req.params.assignmentId);
  const assignment = db.prepare('SELECT * FROM class_assignments WHERE id = ?').get(assignmentId) as
    | { id: number; faculty_id: number }
    | undefined;

  if (!assignment) {
    res.status(404).json({ error: 'Class assignment not found.' });
    return;
  }
  if (assignment.faculty_id !== req.user!.id) {
    res.status(403).json({
      error: 'Forbidden: You may only access students enrolled in your assigned classes.',
      code: 'FORBIDDEN_CLASS_ACCESS',
    });
    return;
  }

  const students = db
    .prepare(
      `SELECT g.id AS grade_id, g.prelim, g.midterm, g.final, g.final_grade, g.equivalent_point, g.remarks, g.status,
              u.id AS student_user_id, u.institutional_id AS student_id, u.first_name, u.last_name, u.email,
              sp.course_code, sp.year_level, sp.section_name
       FROM grades g
       JOIN users u ON u.id = g.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE g.class_assignment_id = ?
       ORDER BY u.last_name, u.first_name`
    )
    .all(assignmentId);

  res.json({ students });
});

apiRouter.put('/faculty/grades/:gradeId', requireAuth, requireRole('faculty'), (req: AuthenticatedRequest, res) => {
  const gradeId = Number(req.params.gradeId);
  const schema = z.object({
    prelim: z.number().min(50).max(100),
    midterm: z.number().min(50).max(100),
    final: z.number().min(50).max(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Grades must be numeric values between 50 and 100.' });
    return;
  }

  const gradeRow = db
    .prepare(
      `SELECT g.id, g.status, ca.faculty_id
       FROM grades g
       LEFT JOIN class_assignments ca ON ca.id = g.class_assignment_id
       WHERE g.id = ?`
    )
    .get(gradeId) as { id: number; status: string; faculty_id: number | null } | undefined;

  if (!gradeRow) {
    res.status(404).json({ error: 'Grade record not found.' });
    return;
  }
  if (gradeRow.faculty_id !== req.user!.id) {
    res.status(403).json({
      error: 'Forbidden: You are not assigned to modify grades for this class.',
      code: 'FORBIDDEN_GRADE_MODIFICATION',
    });
    return;
  }
  if (gradeRow.status === 'locked' || gradeRow.status === 'approved') {
    res.status(409).json({ error: 'This grade is already approved/locked and requires a formal correction request.' });
    return;
  }

  const { prelim, midterm, final } = parsed.data;
  const finalGrade = Number((prelim * 0.3 + midterm * 0.3 + final * 0.4).toFixed(2));
  const { point, remarks } = computeEquivalentPoint(finalGrade);

  db.prepare(
    `UPDATE grades
     SET prelim = ?, midterm = ?, final = ?, final_grade = ?, equivalent_point = ?, remarks = ?, status = 'encoded', encoded_by = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(prelim, midterm, final, finalGrade, point, remarks, req.user!.id, gradeId);

  logAudit({
    actorUserId: req.user!.id,
    actorRole: 'faculty',
    action: 'GRADE_ENCODED',
    targetType: 'grades',
    targetId: gradeId,
    details: { prelim, midterm, final, finalGrade, remarks },
    ipAddress: getClientIp(req),
  });

  res.json({ finalGrade, equivalentPoint: point, remarks, status: 'encoded' });
});

apiRouter.post('/faculty/classes/:assignmentId/submit', requireAuth, requireRole('faculty'), (req: AuthenticatedRequest, res) => {
  const assignmentId = Number(req.params.assignmentId);
  const assignment = db.prepare('SELECT * FROM class_assignments WHERE id = ?').get(assignmentId) as
    | { id: number; faculty_id: number }
    | undefined;

  if (!assignment) {
    res.status(404).json({ error: 'Class assignment not found.' });
    return;
  }
  if (assignment.faculty_id !== req.user!.id) {
    res.status(403).json({ error: 'Forbidden: You cannot submit grades for an unassigned class.' });
    return;
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS c FROM grades WHERE class_assignment_id = ?')
    .get(assignmentId) as { c: number };

  const submissionId = db.transaction(() => {
    db.prepare(
      "UPDATE grades SET status = 'submitted', updated_at = datetime('now') WHERE class_assignment_id = ? AND final_grade IS NOT NULL"
    ).run(assignmentId);

    const info = db
      .prepare(
        `INSERT INTO grade_submissions (class_assignment_id, faculty_id, total_students, status)
         VALUES (?, ?, ?, 'pending')`
      )
      .run(assignmentId, req.user!.id, countRow.c);

    const reviewers = db
      .prepare("SELECT id FROM users WHERE role IN ('registrar', 'administrator') AND status = 'approved'")
      .all() as { id: number }[];
    for (const r of reviewers) {
      createNotification(
        r.id,
        'Grade Sheet Submitted for Verification',
        `Prof. ${req.user!.firstName} ${req.user!.lastName} submitted grades for verification.`,
        'grade_submission'
      );
    }

    logAudit({
      actorUserId: req.user!.id,
      actorRole: 'faculty',
      action: 'GRADE_SHEET_SUBMITTED',
      targetType: 'grade_submissions',
      targetId: Number(info.lastInsertRowid),
      details: { assignmentId, totalStudents: countRow.c },
      ipAddress: getClientIp(req),
    });

    return Number(info.lastInsertRowid);
  })();

  res.status(201).json({ submissionId, message: 'Grades submitted for Registrar verification.' });
});

// ---------- STUDENT ROUTES ----------

apiRouter.get('/student/dashboard', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const studentId = req.user!.id;
  const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(studentId);
  const grades = db
    .prepare(
      `SELECT g.*, sub.code AS subject_code, sub.title AS subject_title, sub.units,
              ay.label AS academic_year, sem.name AS semester_name
       FROM grades g
       JOIN enrollments e ON e.id = g.enrollment_id
       JOIN subjects sub ON sub.id = g.subject_id
       JOIN academic_years ay ON ay.id = e.academic_year_id
       JOIN semesters sem ON sem.id = e.semester_id
       WHERE g.student_id = ?
       ORDER BY sub.code`
    )
    .all(studentId) as Array<{
    units: number;
    final_grade: number | null;
    equivalent_point: number | null;
  }>;

  const totalUnits = grades.reduce((acc, g) => acc + (g.units || 0), 0);
  const graded = grades.filter((g) => g.equivalent_point !== null && g.final_grade !== null);
  const gwa =
    graded.length > 0
      ? Number(
          (
            graded.reduce((acc, g) => acc + (g.equivalent_point || 0) * g.units, 0) /
            graded.reduce((acc, g) => acc + g.units, 0)
          ).toFixed(2)
        )
      : 0;
  const gpa =
    graded.length > 0
      ? Number((4.0 - Math.max(0, gwa - 1.0)).toFixed(2))
      : 0;

  const announcements = db
    .prepare("SELECT * FROM announcements WHERE audience IN ('all', 'student') ORDER BY id DESC LIMIT 5")
    .all();

  res.json({
    profile,
    kpis: {
      gpa,
      gwa,
      unitsEnrolled: totalUnits,
      semesterLabel: '1st Semester',
      academicYearLabel: 'AY 2025-2026',
    },
    grades,
    announcements,
  });
});

apiRouter.get('/student/records/:studentUserId', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const requestedId = Number(req.params.studentUserId);
  if (requestedId !== req.user!.id) {
    res.status(403).json({
      error: 'Forbidden: Students cannot view another student’s academic or grade records.',
      code: 'FORBIDDEN_STUDENT_RECORD_ACCESS',
    });
    return;
  }
  const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user!.id);
  const grades = db.prepare('SELECT * FROM grades WHERE student_id = ?').all(req.user!.id);
  res.json({ profile, grades });
});

// ---------- REGISTRAR ROUTES ----------

apiRouter.get('/registrar/dashboard', requireAuth, requireRole('registrar'), (req: AuthenticatedRequest, res) => {
  const profile = db.prepare('SELECT * FROM registrar_profiles WHERE user_id = ?').get(req.user!.id);
  const totalStudents = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'student'").get() as { c: number }).c;
  const totalEnrollments = (db.prepare('SELECT COUNT(*) AS c FROM enrollments').get() as { c: number }).c;
  const pendingVerifications = (db.prepare("SELECT COUNT(*) AS c FROM grade_submissions WHERE status = 'pending'").get() as { c: number }).c;
  const approvedGrades = (db.prepare("SELECT COUNT(*) AS c FROM grades WHERE status IN ('verified','approved','locked')").get() as { c: number }).c;
  const incompleteGrades = (db.prepare("SELECT COUNT(*) AS c FROM grades WHERE final_grade IS NULL OR status = 'returned'").get() as { c: number }).c;

  const pendingSubmissions = db
    .prepare(
      `SELECT gs.*, sub.code AS subject_code, sub.title AS subject_title, sec.code AS section_code,
              u.first_name || ' ' || u.last_name AS faculty_name
       FROM grade_submissions gs
       JOIN class_assignments ca ON ca.id = gs.class_assignment_id
       JOIN subjects sub ON sub.id = ca.subject_id
       JOIN sections sec ON sec.id = ca.section_id
       JOIN users u ON u.id = gs.faculty_id
       ORDER BY gs.id DESC`
    )
    .all();

  const programApprovalMonitoring = db
    .prepare(
      `SELECT c.code AS program,
              COUNT(ca.id) AS totalClasses,
              SUM(CASE WHEN gs.status = 'pending' THEN 1 ELSE 0 END) AS pendingApproval,
              SUM(CASE WHEN gs.status IN ('verified','approved') THEN 1 ELSE 0 END) AS approved
       FROM courses c
       LEFT JOIN subjects s ON s.course_id = c.id
       LEFT JOIN class_assignments ca ON ca.subject_id = s.id
       LEFT JOIN grade_submissions gs ON gs.class_assignment_id = ca.id
       GROUP BY c.id`
    )
    .all();

  const studentRecords = db
    .prepare(
      `SELECT u.id, u.institutional_id, u.first_name, u.last_name, u.email, u.status,
              sp.course_code, sp.year_level, sp.section_name, sp.admission_status
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       WHERE u.role = 'student'
       ORDER BY u.last_name, u.first_name`
    )
    .all();

  const announcements = db
    .prepare("SELECT * FROM announcements WHERE audience IN ('all', 'registrar') ORDER BY id DESC LIMIT 5")
    .all();

  res.json({
    profile,
    kpis: {
      totalStudents,
      totalEnrollments,
      pendingVerifications,
      approvedGrades,
      incompleteGrades,
    },
    pendingSubmissions,
    programApprovalMonitoring,
    studentRecords,
    announcements,
  });
});

apiRouter.post('/registrar/submissions/:submissionId/verify', requireAuth, requireRole('registrar'), (req: AuthenticatedRequest, res) => {
  const submissionId = Number(req.params.submissionId);
  const schema = z.object({
    decision: z.enum(['verified', 'correction_requested']),
    notes: z.string().trim().max(500).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification decision' });
    return;
  }

  const sub = db.prepare('SELECT * FROM grade_submissions WHERE id = ?').get(submissionId) as
    | { id: number; class_assignment_id: number; faculty_id: number }
    | undefined;
  if (!sub) {
    res.status(404).json({ error: 'Grade submission not found' });
    return;
  }

  const nextStatus = parsed.data.decision === 'verified' ? 'verified' : 'returned';
  db.transaction(() => {
    db.prepare(
      "UPDATE grade_submissions SET status = ?, verified_by = ?, verified_at = datetime('now'), remarks = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextStatus, req.user!.id, parsed.data.notes, submissionId);

    db.prepare(
      "UPDATE grades SET status = ?, updated_at = datetime('now') WHERE class_assignment_id = ?"
    ).run(nextStatus, sub.class_assignment_id);

    db.prepare(
      'INSERT INTO grade_approvals (grade_submission_id, reviewer_id, reviewer_role, decision, notes) VALUES (?, ?, ?, ?, ?)'
    ).run(submissionId, req.user!.id, 'registrar', parsed.data.decision, parsed.data.notes);

    createNotification(
      sub.faculty_id,
      parsed.data.decision === 'verified' ? 'Grades Verified by Registrar' : 'Grade Correction Requested',
      parsed.data.decision === 'verified'
        ? 'Your submitted grade sheet has been verified by the Registrar.'
        : `The Registrar requested a grade correction.${parsed.data.notes ? ` Notes: ${parsed.data.notes}` : ''}`,
      parsed.data.decision === 'verified' ? 'success' : 'warning'
    );

    logAudit({
      actorUserId: req.user!.id,
      actorRole: 'registrar',
      action: `REGISTRAR_${parsed.data.decision.toUpperCase()}`,
      targetType: 'grade_submissions',
      targetId: submissionId,
      details: { notes: parsed.data.notes },
      ipAddress: getClientIp(req),
    });
  })();

  res.json({ message: `Submission updated to ${nextStatus}.` });
});
