import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';

const TEST_DB = '/tmp/mdc_qa_test.sqlite';
for (const suffix of ['', '-wal', '-shm']) {
  if (fs.existsSync(TEST_DB + suffix)) {
    fs.unlinkSync(TEST_DB + suffix);
  }
}
process.env.MDC_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'production';

const { createApp } = await import('../server.ts');
const app = await createApp();

const server = http.createServer(app);
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const addr = server.address();
if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
const BASE = `http://127.0.0.1:${addr.port}`;

async function req(
  path: string,
  opts: { method?: string; body?: unknown; token?: string } = {}
) {
  const headers: Record<string, string> = {
    'X-Requested-With': 'MDC-CGMS-Client',
  };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;

  const res = await fetch(`${BASE}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: any = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json };
}

interface TestResult {
  id: string;
  description: string;
  expected: string;
  actual: string;
  passed: boolean;
}

const results: TestResult[] = [];

async function test(id: string, description: string, expected: string, fn: () => Promise<string>) {
  try {
    const actual = await fn();
    results.push({ id, description, expected, actual, passed: true });
  } catch (err: any) {
    results.push({
      id,
      description,
      expected,
      actual: `FAILED: ${err?.message || String(err)}`,
      passed: false,
    });
  }
}

// 1. Bootstrap & Admin Authentication
await test(
  'AUTH-01',
  'Initial Administrator bootstrap & lockout',
  '201 Created then 403 on second bootstrap attempt',
  async () => {
    const status1 = await req('/api/auth/admin-bootstrap-status');
    assert.equal(status1.data.needsInitialAdminSetup, true);

    const createRes = await req('/api/auth/admin-bootstrap', {
      method: 'POST',
      body: {
        firstName: 'System',
        lastName: 'Administrator',
        institutionalId: 'ADM-0001',
        username: 'sysadmin',
        email: 'admin@mdc.edu.ph',
        password: 'Admin@Password123!',
        confirmPassword: 'Admin@Password123!',
      },
    });
    assert.equal(createRes.status, 201);

    const second = await req('/api/auth/admin-bootstrap', {
      method: 'POST',
      body: {
        firstName: 'Hacker',
        lastName: 'User',
        institutionalId: 'ADM-9999',
        username: 'hacker',
        email: 'hacker@mdc.edu.ph',
        password: 'Admin@Password123!',
        confirmPassword: 'Admin@Password123!',
      },
    });
    assert.equal(second.status, 403);
    return `Bootstrap created (201) and locked on repeat (${second.status})`;
  }
);

let adminToken = '';

await test(
  'AUTH-02',
  'Correct administrator credentials login',
  '200 OK with administrator role and redirect /admin/dashboard',
  async () => {
    const res = await req('/api/auth/admin/login', {
      method: 'POST',
      body: { identifier: 'admin@mdc.edu.ph', password: 'Admin@Password123!' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.role, 'administrator');
    assert.equal(res.data.redirectTo, '/admin/dashboard');
    adminToken = res.data.token;
    return `Authenticated as ${res.data.user.email} -> ${res.data.redirectTo}`;
  }
);

await test(
  'AUTH-03',
  'Incorrect administrator credentials & empty fields',
  '401 on wrong password, 400 on empty fields',
  async () => {
    const wrong = await req('/api/auth/admin/login', {
      method: 'POST',
      body: { identifier: 'admin@mdc.edu.ph', password: 'WrongPassword!' },
    });
    assert.equal(wrong.status, 401);

    const empty = await req('/api/auth/admin/login', {
      method: 'POST',
      body: { identifier: '', password: '' },
    });
    assert.equal(empty.status, 400);
    return `Wrong password=${wrong.status}, Empty fields=${empty.status}`;
  }
);

// 2. Registration Tests
let studentReqId = 0;
let facultyReqId = 0;
let studentEmailVerifyPath = '';

await test(
  'REG-01',
  'Valid student registration creates pending account',
  '201 Created with pending status',
  async () => {
    const res = await req('/api/auth/register/student', {
      method: 'POST',
      body: {
        role: 'student',
        firstName: 'Juan',
        middleName: 'Santos',
        lastName: 'Dela Cruz',
        dateOfBirth: '2005-05-12',
        gender: 'Male',
        contactNumber: '09171234567',
        email: 'juan.delacruz@mdc.edu.ph',
        institutionalId: '2025-0001',
        username: 'jdelacruz',
        password: 'Student@Password1!',
        confirmPassword: 'Student@Password1!',
        courseCode: 'BSCS',
        yearLevel: '1st Year',
        sectionPreference: 'BSCS 1A',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.status, 'pending');
    studentEmailVerifyPath = res.data.emailVerificationLink;
    const list = await req('/api/admin/registrations?status=pending', { token: adminToken });
    studentReqId = list.data.registrations.find((r: any) => r.institutional_id === '2025-0001').id;
    return `Created pending student registration #${studentReqId}`;
  }
);

await test(
  'REG-02',
  'Valid faculty registration creates pending account',
  '201 Created with pending status',
  async () => {
    const res = await req('/api/auth/register/faculty', {
      method: 'POST',
      body: {
        role: 'faculty',
        firstName: 'Maria',
        lastName: 'Reyes',
        dateOfBirth: '1988-09-20',
        gender: 'Female',
        contactNumber: '09179876543',
        email: 'maria.reyes@mdc.edu.ph',
        institutionalEmail: 'maria.reyes@mdc.edu.ph',
        institutionalId: 'FAC-2025-01',
        username: 'mreyes.fac',
        password: 'Faculty@Password1!',
        confirmPassword: 'Faculty@Password1!',
        department: 'College of Computer Studies',
        positionTitle: 'Assistant Professor',
      },
    });
    assert.equal(res.status, 201);
    const list = await req('/api/admin/registrations?status=pending', { token: adminToken });
    facultyReqId = list.data.registrations.find((r: any) => r.institutional_id === 'FAC-2025-01').id;

    // Also verify independent faculty registration when Faculty ID & institutionalEmail are omitted (unassigned)
    const unassignedRes = await req('/api/auth/register/faculty', {
      method: 'POST',
      body: {
        role: 'faculty',
        firstName: 'Roberto',
        lastName: 'Villanueva',
        dateOfBirth: '1985-03-14',
        gender: 'Male',
        contactNumber: '09178884444',
        email: 'roberto.v@mdc.edu.ph',
        institutionalEmail: '',
        institutionalId: '',
        username: 'rvillanueva.fac',
        password: 'Faculty@Password1!',
        confirmPassword: 'Faculty@Password1!',
        department: 'General Education Department',
        positionTitle: 'Instructor',
      },
    });
    assert.equal(unassignedRes.status, 201);
    assert.equal(unassignedRes.data.status, 'pending');
    assert.ok(String(unassignedRes.data.institutionalId).startsWith('FAC-PEND-'));

    return `Created pending faculty #${facultyReqId} & unassigned faculty (${unassignedRes.data.institutionalId})`;
  }
);

await test(
  'REG-03',
  'Duplicate email, duplicate ID, invalid email, weak password, mismatched password, unauthorized role',
  '409 on duplicates, 400 on validation errors, 403 on unauthorized role',
  async () => {
    const dupEmail = await req('/api/auth/register/student', {
      method: 'POST',
      body: {
        role: 'student',
        firstName: 'Test',
        lastName: 'User',
        dateOfBirth: '2004-01-01',
        gender: 'Male',
        contactNumber: '09170001111',
        email: 'juan.delacruz@mdc.edu.ph',
        institutionalId: '2025-9999',
        username: 'uniqueuser99',
        password: 'Student@Password1!',
        confirmPassword: 'Student@Password1!',
        courseCode: 'BSCS',
        yearLevel: '1st Year',
      },
    });
    assert.equal(dupEmail.status, 409);

    const dupId = await req('/api/auth/register/student', {
      method: 'POST',
      body: {
        role: 'student',
        firstName: 'Test',
        lastName: 'User',
        dateOfBirth: '2004-01-01',
        gender: 'Male',
        contactNumber: '09170001111',
        email: 'unique99@mdc.edu.ph',
        institutionalId: '2025-0001',
        username: 'uniqueuser98',
        password: 'Student@Password1!',
        confirmPassword: 'Student@Password1!',
        courseCode: 'BSCS',
        yearLevel: '1st Year',
      },
    });
    assert.equal(dupId.status, 409);

    const weak = await req('/api/auth/register/student', {
      method: 'POST',
      body: {
        role: 'student',
        firstName: 'Weak',
        lastName: 'Pass',
        dateOfBirth: '2004-01-01',
        gender: 'Male',
        contactNumber: '09170001111',
        email: 'weak@mdc.edu.ph',
        institutionalId: '2025-8888',
        username: 'weakuser',
        password: '123',
        confirmPassword: '123',
        courseCode: 'BSCS',
        yearLevel: '1st Year',
      },
    });
    assert.equal(weak.status, 400);

    const mismatch = await req('/api/auth/register/student', {
      method: 'POST',
      body: {
        role: 'student',
        firstName: 'Mis',
        lastName: 'Match',
        dateOfBirth: '2004-01-01',
        gender: 'Male',
        contactNumber: '09170001111',
        email: 'mismatch@mdc.edu.ph',
        institutionalId: '2025-7777',
        username: 'mismatchuser',
        password: 'Student@Password1!',
        confirmPassword: 'Different@Password1!',
        courseCode: 'BSCS',
        yearLevel: '1st Year',
      },
    });
    assert.equal(mismatch.status, 400);

    const unauthRole = await req('/api/auth/register', {
      method: 'POST',
      body: { role: 'administrator' },
    });
    assert.equal(unauthRole.status, 403);

    return `dupEmail=${dupEmail.status}, dupId=${dupId.status}, weak=${weak.status}, mismatch=${mismatch.status}, adminRoleBlocked=${unauthRole.status}`;
  }
);

await test(
  'AUTH-04',
  'Pending account blocked from login until approved',
  '423 ACCOUNT_NOT_APPROVED (pending)',
  async () => {
    const res = await req('/api/auth/student/login', {
      method: 'POST',
      body: { identifier: 'jdelacruz', password: 'Student@Password1!' },
    });
    assert.equal(res.status, 423);
    assert.equal(res.data.accountStatus, 'pending');

    const facPending = await req('/api/auth/faculty/login', {
      method: 'POST',
      body: { identifier: 'mreyes.fac', password: 'Faculty@Password1!' },
    });
    assert.equal(facPending.status, 423);
    assert.equal(facPending.data.accountStatus, 'pending');

    return `Blocked pending student (${res.status}) & pending faculty (${facPending.status})`;
  }
);

// 3. Approve Student & Faculty + Admin creates Registrar + Email Verification
await test(
  'ACCT-01',
  'Email verification, Admin registration approval, and Registrar account provisioning',
  'Email verified, Student & Faculty approved, Registrar created',
  async () => {
    const verifyToken = studentEmailVerifyPath.split('token=')[1];
    const ver = await req(`/api/auth/verify-email?token=${encodeURIComponent(verifyToken)}`);
    assert.equal(ver.status, 200);
    assert.equal(ver.data.verified, true);

    const appStud = await req(`/api/admin/registrations/${studentReqId}/review`, {
      method: 'POST',
      token: adminToken,
      body: { decision: 'approved', notes: 'Verified ID' },
    });
    assert.equal(appStud.status, 200);

    const appFac = await req(`/api/admin/registrations/${facultyReqId}/review`, {
      method: 'POST',
      token: adminToken,
      body: { decision: 'approved', notes: 'Verified employee record' },
    });
    assert.equal(appFac.status, 200);

    const regCreate = await req('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        role: 'registrar',
        firstName: 'Elena',
        lastName: 'Santos',
        institutionalId: 'REG-2025-01',
        username: 'esantos.reg',
        email: 'registrar@mdc.edu.ph',
        contactNumber: '09175551234',
        password: 'Registrar@Password1!',
      },
    });
    assert.equal(regCreate.status, 201);
    return 'Email verified, Student & Faculty approved, Registrar provisioned';
  }
);

let studentToken = '';
let studentUserId = 0;
let facultyToken = '';
let registrarToken = '';

await test(
  'AUTH-05',
  'Approved Student, Faculty, and Registrar login with role-based destinations',
  '200 OK with correct redirectTo per role',
  async () => {
    const s = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'jdelacruz', password: 'Student@Password1!' },
    });
    assert.equal(s.status, 200);
    assert.equal(s.data.redirectTo, '/student/dashboard');
    studentToken = s.data.token;
    studentUserId = s.data.user.id;

    const f = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'mreyes.fac', password: 'Faculty@Password1!' },
    });
    assert.equal(f.status, 200);
    assert.equal(f.data.redirectTo, '/faculty/dashboard');
    facultyToken = f.data.token;

    const r = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'registrar@mdc.edu.ph', password: 'Registrar@Password1!' },
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.redirectTo, '/registrar/dashboard');
    registrarToken = r.data.token;

    return 'All 3 non-admin roles authenticated and routed accurately';
  }
);

await test(
  'ROLE-AUTH-01',
  'Dedicated role-based login endpoints accept institutional IDs and enforce strict portal separation',
  '200 OK for matching role + institutional ID; 401 on cross-portal login attempts',
  async () => {
    // Student portal accepts Student ID and rejects faculty/registrar/admin
    const studById = await req('/api/auth/student/login', {
      method: 'POST',
      body: { identifier: '2025-0001', password: 'Student@Password1!' },
    });
    assert.equal(studById.status, 200);
    assert.equal(studById.data.redirectTo, '/student/dashboard');

    const facOnStud = await req('/api/auth/student/login', {
      method: 'POST',
      body: { identifier: 'FAC-2025-01', password: 'Faculty@Password1!' },
    });
    assert.equal(facOnStud.status, 401);
    assert.equal(facOnStud.data.code, 'STUDENT_ROLE_REQUIRED');

    // Faculty portal accepts Employee ID and rejects student/registrar/admin
    const facById = await req('/api/auth/faculty/login', {
      method: 'POST',
      body: { identifier: 'FAC-2025-01', password: 'Faculty@Password1!' },
    });
    assert.equal(facById.status, 200);
    assert.equal(facById.data.redirectTo, '/faculty/dashboard');

    const studOnFac = await req('/api/auth/faculty/login', {
      method: 'POST',
      body: { identifier: '2025-0001', password: 'Student@Password1!' },
    });
    assert.equal(studOnFac.status, 401);
    assert.equal(studOnFac.data.code, 'FACULTY_ROLE_REQUIRED');

    // Registrar portal accepts registrar and rejects student/faculty/admin
    const regPortal = await req('/api/auth/registrar/login', {
      method: 'POST',
      body: { identifier: 'esantos.reg', password: 'Registrar@Password1!' },
    });
    assert.equal(regPortal.status, 200);
    assert.equal(regPortal.data.redirectTo, '/registrar/dashboard');

    const admOnReg = await req('/api/auth/registrar/login', {
      method: 'POST',
      body: { identifier: 'admin@mdc.edu.ph', password: 'Admin@Password123!' },
    });
    assert.equal(admOnReg.status, 401);
    assert.equal(admOnReg.data.code, 'REGISTRAR_ROLE_REQUIRED');

    // Admin portal rejects registrar/faculty/student
    const regOnAdm = await req('/api/auth/admin/login', {
      method: 'POST',
      body: { identifier: 'registrar@mdc.edu.ph', password: 'Registrar@Password1!' },
    });
    assert.equal(regOnAdm.status, 401);
    assert.equal(regOnAdm.data.code, 'ADMIN_ROLE_REQUIRED');

    return 'All 4 dedicated role login endpoints verified with institutional IDs and cross-role rejection';
  }
);

// 4. Authorization & RBAC Tests
await test(
  'RBAC-01',
  'Cross-role and unauthenticated access blocked with 401/403',
  '401 unauthenticated, 403 cross-role, 403 student record ID tampering',
  async () => {
    const unauth = await req('/api/admin/users');
    assert.equal(unauth.status, 401);

    const studAdmin = await req('/api/admin/users', { token: studentToken });
    assert.equal(studAdmin.status, 403);

    const facReg = await req('/api/registrar/dashboard', { token: facultyToken });
    assert.equal(facReg.status, 403);

    const regAdmin = await req('/api/admin/audit-logs', { token: registrarToken });
    assert.equal(regAdmin.status, 403);

    const studOther = await req(`/api/student/records/${studentUserId + 99}`, { token: studentToken });
    assert.equal(studOther.status, 403);

    const studAdminPortal = await req('/api/auth/admin/login', {
      method: 'POST',
      body: { identifier: 'jdelacruz', password: 'Student@Password1!' },
    });
    assert.equal(studAdminPortal.status, 401);

    return `unauth=${unauth.status}, studAdmin=${studAdmin.status}, facReg=${facReg.status}, regAdmin=${regAdmin.status}, studTamper=${studOther.status}, studAdminLogin=${studAdminPortal.status}`;
  }
);

// 5. Faculty Grade Encoding Ownership & Registrar Verification Workflow
await test(
  'PORTAL-01',
  'Faculty encodes & submits class grades; Registrar verifies; unauthorized faculty blocked',
  'Grade computed (89.80), submitted, verified, and unassigned faculty blocked (403)',
  async () => {
    const facDash = await req('/api/faculty/dashboard', { token: facultyToken });
    assert.equal(facDash.status, 200);
    const assignmentId = facDash.data.classes[0].id;

    const roster = await req(`/api/faculty/classes/${assignmentId}/students`, { token: facultyToken });
    assert.equal(roster.status, 200);
    const gradeId = roster.data.students[0].grade_id;

    const enc = await req(`/api/faculty/grades/${gradeId}`, {
      method: 'PUT',
      token: facultyToken,
      body: { prelim: 87, midterm: 90, final: 92 },
    });
    assert.equal(enc.status, 200);
    assert.equal(enc.data.finalGrade, 89.9);

    const sub = await req(`/api/faculty/classes/${assignmentId}/submit`, {
      method: 'POST',
      token: facultyToken,
    });
    assert.equal(sub.status, 201);

    const ver = await req(`/api/registrar/submissions/${sub.data.submissionId}/verify`, {
      method: 'POST',
      token: registrarToken,
      body: { decision: 'verified', notes: 'Verified in QA' },
    });
    assert.equal(ver.status, 200);

    // Create second faculty and verify they CANNOT modify first faculty's grade
    const fac2Create = await req('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        role: 'faculty',
        firstName: 'Second',
        lastName: 'Instructor',
        institutionalId: 'FAC-2025-02',
        username: 'fac2',
        email: 'fac2@mdc.edu.ph',
        contactNumber: '09172223333',
        password: 'Faculty@Password2!',
        department: 'General Education Department',
      },
    });
    assert.equal(fac2Create.status, 201);
    const fac2Login = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'fac2', password: 'Faculty@Password2!' },
    });
    const unauthGradeEdit = await req(`/api/faculty/grades/${gradeId}`, {
      method: 'PUT',
      token: fac2Login.data.token,
      body: { prelim: 60, midterm: 60, final: 60 },
    });
    assert.equal(unauthGradeEdit.status, 403);

    return `Encoded finalGrade=${enc.data.finalGrade}, submitted, verified, unassignedFacultyEdit=${unauthGradeEdit.status}`;
  }
);

// 6. Suspend, Reactivate, Forgot/Reset Password, Change Password, Logout
await test(
  'ACCT-02',
  'Suspend & reactivate account; forgot password non-enumeration; reset password; logout',
  'Suspended blocks login & revokes session; recovery token resets password; logout invalidates session',
  async () => {
    const susp = await req(`/api/admin/users/${studentUserId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'suspended', reason: 'QA suspension test' },
    });
    assert.equal(susp.status, 200);

    const oldTokenCheck = await req('/api/auth/me', { token: studentToken });
    assert.equal(oldTokenCheck.status, 401);

    const suspLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'jdelacruz', password: 'Student@Password1!' },
    });
    assert.equal(suspLogin.status, 423);
    assert.equal(suspLogin.data.accountStatus, 'suspended');

    const react = await req(`/api/admin/users/${studentUserId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    });
    assert.equal(react.status, 200);

    // Non-enumerating forgot password check
    const fpKnown = await req('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'juan.delacruz@mdc.edu.ph' },
    });
    const fpUnknown = await req('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'nonexistent@mdc.edu.ph' },
    });
    assert.equal(fpKnown.status, 200);
    assert.equal(fpUnknown.status, 200);
    assert.equal(fpKnown.data.message, fpUnknown.data.message);

    // Admin issues recovery link & user resets password
    const rec = await req(`/api/admin/users/${studentUserId}/recovery-link`, {
      method: 'POST',
      token: adminToken,
    });
    const resetToken = rec.data.recoveryPath.split('token=')[1];
    const val = await req(`/api/auth/reset-password/validate?token=${encodeURIComponent(resetToken)}`);
    assert.equal(val.status, 200);

    const rst = await req('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: resetToken,
        newPassword: 'Student@NewPass9!',
        confirmPassword: 'Student@NewPass9!',
      },
    });
    assert.equal(rst.status, 200);

    const newLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { identifier: 'jdelacruz', password: 'Student@NewPass9!' },
    });
    assert.equal(newLogin.status, 200);

    const logoutRes = await req('/api/auth/logout', {
      method: 'POST',
      token: newLogin.data.token,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await req('/api/auth/me', { token: newLogin.data.token });
    assert.equal(afterLogout.status, 401);

    return 'Suspend/reactivate, non-enumerating recovery, password reset, and logout verified';
  }
);

await test(
  'INVITE-01',
  'Admin issues Registrar invitation token, Registrar claims with Gmail, token locks on reuse, and Gmail student registration succeeds',
  '201 Created, 200 Valid, 201 Claimed, 400 Reuse blocked, 200 Login with Gmail, 201 Gmail student registration',
  async () => {
    const inviteRes = await req('/api/admin/registrar-invitations', {
      method: 'POST',
      token: adminToken,
      body: {
        firstName: 'Clara',
        lastName: 'Mendoza',
        institutionalId: 'REG-2025-99',
        email: 'clara.mendoza@gmail.com',
        officeUnit: 'Office of the College Registrar',
      },
    });
    assert.equal(inviteRes.status, 201);
    const inviteToken = String(inviteRes.data.inviteToken || '');
    assert.ok(inviteToken.length >= 16);

    const validateRes = await req(`/api/auth/registrar-invite/validate?token=${encodeURIComponent(inviteToken)}`);
    assert.equal(validateRes.status, 200);
    assert.equal(validateRes.data.valid, true);

    const acceptRes = await req('/api/auth/registrar-invite/accept', {
      method: 'POST',
      body: {
        token: inviteToken,
        username: 'cmendoza.reg',
        contactNumber: '09178889999',
        password: 'Registrar@Password1!',
        confirmPassword: 'Registrar@Password1!',
      },
    });
    assert.equal(acceptRes.status, 201);

    const reuseRes = await req(`/api/auth/registrar-invite/validate?token=${encodeURIComponent(inviteToken)}`);
    assert.equal(reuseRes.status, 400);

    const regLoginRes = await req('/api/auth/registrar/login', {
      method: 'POST',
      body: { identifier: 'clara.mendoza@gmail.com', password: 'Registrar@Password1!' },
    });
    assert.equal(regLoginRes.status, 200);
    assert.equal(regLoginRes.data.redirectTo, '/registrar/dashboard');

    const gmailStudRes = await req('/api/auth/register/student', {
      method: 'POST',
      body: {
        role: 'student',
        firstName: 'Pedro',
        lastName: 'Ramos',
        dateOfBirth: '2005-03-12',
        gender: 'Male',
        contactNumber: '09174445555',
        email: 'pedro.ramos@gmail.com',
        institutionalId: '2025-0099',
        username: 'pramos2025',
        password: 'Student@Password1!',
        confirmPassword: 'Student@Password1!',
        courseCode: 'BSIT',
        yearLevel: '1st Year',
      },
    });
    assert.equal(gmailStudRes.status, 201);

    return 'Registrar invite issued/claimed/locked, Gmail login verified, and Gmail student registration accepted';
  }
);

console.log('\n=== MDC CGMS FUNCTIONAL & SECURITY QA RESULTS ===');
let failures = 0;
for (const r of results) {
  console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.id}: ${r.description}`);
  console.log(`       Expected: ${r.expected}`);
  console.log(`       Actual:   ${r.actual}`);
  if (!r.passed) failures++;
}

server.close();
for (const suffix of ['', '-wal', '-shm']) {
  if (fs.existsSync(TEST_DB + suffix)) {
    fs.unlinkSync(TEST_DB + suffix);
  }
}

if (failures > 0) {
  process.exit(1);
}
