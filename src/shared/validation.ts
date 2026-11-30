import { z } from 'zod';

export const ROLES = ['administrator', 'faculty', 'registrar', 'student'] as const;
export type UserRole = (typeof ROLES)[number];

export const ACCOUNT_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'suspended',
  'inactive',
] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const COURSES_LIST = [
  { code: 'BSCS', name: 'Bachelor of Science in Computer Science' },
  { code: 'BSIT', name: 'Bachelor of Science in Information Technology' },
  { code: 'BSBA', name: 'Bachelor of Science in Business Administration' },
  { code: 'BSTM', name: 'Bachelor of Science in Tourism Management' },
] as const;

export const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year'] as const;

export const DEPARTMENTS = [
  'College of Computer Studies',
  'College of Business Administration',
  'College of Tourism and Hospitality Management',
  'General Education Department',
] as const;

export const ACADEMIC_POSITIONS = [
  'Instructor',
  'Assistant Professor',
  'Associate Professor',
  'Professor',
  'Part-Time Instructor',
  'Visiting Lecturer',
] as const;

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Institutional email or username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

export const adminBootstrapSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    middleName: z.string().trim().max(80).optional().default(''),
    lastName: z.string().trim().min(1, 'Last name is required').max(80),
    institutionalId: z.string().trim().min(3, 'Admin ID is required').max(40),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(40)
      .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'),
    email: z.string().trim().email('Enter a valid institutional email address'),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    includeDemoAccounts: z.boolean().optional().default(false),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const basePersonalFields = {
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  middleName: z.string().trim().max(80).optional().default(''),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  dateOfBirth: z.string().trim().min(1, 'Date of birth is required'),
  gender: z.enum(['Male', 'Female', 'Prefer not to say']),
  contactNumber: z
    .string()
    .trim()
    .min(7, 'Enter a valid contact number')
    .max(25)
    .regex(/^[0-9+\-\s()]+$/, 'Invalid phone number format'),
  email: z.string().trim().email('Enter a valid email address'),
  username: z
    .string()
    .trim()
    .min(4, 'Username must be at least 4 characters')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'),
  password: strongPasswordSchema,
  confirmPassword: z.string(),
};

export const studentRegistrationSchema = z
  .object({
    ...basePersonalFields,
    institutionalId: z.string().trim().min(4, 'Student ID is required').max(40),
    role: z.literal('student'),
    courseCode: z.enum(['BSCS', 'BSIT', 'BSBA', 'BSTM']),
    yearLevel: z.enum(['1st Year', '2nd Year', '3rd Year', '4th Year']),
    sectionPreference: z.string().trim().max(40).optional().default(''),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const facultyRegistrationSchema = z
  .object({
    ...basePersonalFields,
    institutionalId: z
      .string()
      .trim()
      .max(40)
      .refine((v) => v === '' || v.length >= 4, 'Faculty ID must be at least 4 characters if assigned')
      .optional()
      .default(''),
    role: z.literal('faculty'),
    department: z.string().trim().min(2, 'Department is required').max(120),
    institutionalEmail: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        'Enter a valid MDC institutional email'
      )
      .optional()
      .default(''),
    positionTitle: z.string().trim().min(2, 'Academic position is required').max(80).default('Instructor'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const adminCreateAccountSchema = z
  .object({
    role: z.enum(['administrator', 'registrar', 'faculty', 'student']),
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    middleName: z.string().trim().max(80).optional().default(''),
    lastName: z.string().trim().min(1, 'Last name is required').max(80),
    dateOfBirth: z.string().trim().optional().default('1990-01-01'),
    gender: z.enum(['Male', 'Female', 'Prefer not to say']).optional().default('Prefer not to say'),
    contactNumber: z.string().trim().min(7, 'Contact number is required').max(25),
    email: z.string().trim().email('Valid email address is required'),
    institutionalId: z.string().trim().min(3, 'Institutional ID is required').max(40),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(40)
      .regex(/^[a-zA-Z0-9._-]+$/, 'Invalid username characters'),
    password: strongPasswordSchema,
    department: z.string().trim().optional().default('Office of the Registrar'),
    courseCode: z.enum(['BSCS', 'BSIT', 'BSBA', 'BSTM']).optional().default('BSCS'),
    yearLevel: z.enum(['1st Year', '2nd Year', '3rd Year', '4th Year']).optional().default('1st Year'),
    sectionCode: z.string().trim().optional().default(''),
    registrarPermissions: z.array(z.string()).optional().default([
      'verify_grades',
      'monitor_approvals',
      'process_corrections',
      'generate_transcripts',
      'generate_reports',
    ]),
  });

export const registrarInviteCreateSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  middleName: z.string().trim().max(80).optional().default(''),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().email('Valid email address is required'),
  institutionalId: z.string().trim().min(3, 'Registrar ID is required').max(40),
  officeUnit: z.string().trim().max(120).optional().default('Office of the College Registrar'),
  registrarPermissions: z.array(z.string()).optional().default([
    'verify_grades',
    'monitor_approvals',
    'process_corrections',
    'generate_transcripts',
    'generate_reports',
  ]),
});

export const registrarInviteAcceptSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid invitation token'),
    username: z
      .string()
      .trim()
      .min(4, 'Username must be at least 4 characters')
      .max(40)
      .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'),
    contactNumber: z
      .string()
      .trim()
      .min(7, 'Enter a valid contact number')
      .max(25)
      .regex(/^[0-9+\-\s()]+$/, 'Invalid phone number format'),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid recovery token'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  middleName: z.string().trim().max(80).optional().default(''),
  lastName: z.string().trim().min(1).max(80),
  contactNumber: z.string().trim().min(7).max(25),
  gender: z.enum(['Male', 'Female', 'Prefer not to say']),
  dateOfBirth: z.string().trim().min(1),
});

export function getPasswordStrength(password: string): {
  score: number;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    special: boolean;
  };
} {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label = score <= 2 ? 'Weak' : score === 3 ? 'Fair' : score === 4 ? 'Good' : 'Strong';
  return { score, label, checks };
}
