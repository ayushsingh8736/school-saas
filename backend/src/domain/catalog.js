// SINGLE SOURCE OF TRUTH for roles, feature keys, default plans, add-ons and permissions.
// Pure data, no dependencies. The database seed (Phase 2) and the API middleware (Phase 3)
// both read from here, so the rules cannot drift apart.

export const ROLES = Object.freeze({
  PLATFORM_ADMIN: 'PLATFORM_ADMIN',
  SCHOOL_ADMIN: 'SCHOOL_ADMIN',
  DEPARTMENT_ADMIN: 'DEPARTMENT_ADMIN',
  ACADEMIC_COORDINATOR: 'ACADEMIC_COORDINATOR',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
  PARENT: 'PARENT',
  ACCOUNTANT: 'ACCOUNTANT',
  ATTENDANCE_OPERATOR: 'ATTENDANCE_OPERATOR',
});
export const ALL_ROLES = Object.values(ROLES);
export const TENANT_ROLES = ALL_ROLES.filter((r) => r !== ROLES.PLATFORM_ADMIN); // belong to exactly one school

// Feature keys = what a school can buy (plan or add-on). Used by the entitlement check.
export const FEATURES = Object.freeze([
  'student_management', 'teacher_management', 'class_management', 'attendance', 'basic_reports', 'announcements',
  'examination', 'results', 'timetable', 'leave_management', 'advanced_reports', 'events', 'id_cards',
  'finance', 'parent_portal', 'qr_attendance', 'advanced_analytics', 'notifications',
  'homework', 'assignments', 'study_materials', 'helpdesk',
  'library', 'transport', 'hostel', 'ai_analytics', 'sms_notifications', 'extra_storage', 'biometric_attendance',
]);

const BASIC = ['student_management', 'teacher_management', 'class_management', 'attendance', 'basic_reports', 'announcements'];
const STANDARD = [...BASIC, 'examination', 'results', 'timetable', 'leave_management', 'advanced_reports', 'events', 'id_cards'];
const PREMIUM = [...STANDARD, 'finance', 'parent_portal', 'qr_attendance', 'advanced_analytics', 'notifications',
  'homework', 'assignments', 'study_materials', 'helpdesk'];

// DEFAULTS only: the Platform Admin can edit/create plans later (stored in the database).
export const DEFAULT_PLANS = Object.freeze({
  BASIC: { features: BASIC },
  STANDARD: { features: STANDARD },
  PREMIUM: { features: PREMIUM },
});

// Independently purchasable add-ons -> the feature each one unlocks.
export const ADDONS = Object.freeze({
  FINANCE: 'finance',
  LIBRARY: 'library',
  TRANSPORT: 'transport',
  HOSTEL: 'hostel',
  ADVANCED_ANALYTICS: 'advanced_analytics',
  AI_ANALYTICS: 'ai_analytics',
  SMS_NOTIFICATIONS: 'sms_notifications',
  EXTRA_STORAGE: 'extra_storage',
  BIOMETRIC_ATTENDANCE: 'biometric_attendance',
});

// ---- Permissions: "module:action" strings -------------------------------------------------
const P = (module, ...actions) => actions.map((a) => `${module}:${a}`);
const CRUD = ['read', 'create', 'update', 'delete'];

const SCHOOL_ACADEMIC = [
  ...P('department', ...CRUD), ...P('academic_session', ...CRUD), ...P('class', ...CRUD), ...P('section', ...CRUD),
  ...P('subject', ...CRUD), ...P('allocation', ...CRUD), ...P('timetable', ...CRUD), ...P('calendar', ...CRUD),
  ...P('student', ...CRUD, 'promote', 'transfer', 'suspend'), ...P('teacher', ...CRUD),
  ...P('guardian', ...CRUD), ...P('leave', 'read', 'create', 'approve'),
  ...P('attendance', 'read', 'mark', 'correct', 'report'), ...P('exam', ...CRUD), ...P('datesheet', ...CRUD),
  ...P('marks', 'read', 'enter', 'review'), ...P('result', 'read', 'approve', 'publish', 'correct'),
  ...P('notice', ...CRUD), ...P('event', ...CRUD), ...P('report', 'read', 'export'), ...P('id_card', 'generate'),
];

export const ROLE_PERMISSIONS = Object.freeze({
  // Platform Admin: runs the SaaS. Deliberately has NO student/teacher/attendance/marks access.
  PLATFORM_ADMIN: [
    ...P('school', ...CRUD, 'activate', 'deactivate', 'suspend'), ...P('school_user', 'read'), ...P('school_usage', 'read'),
    ...P('plan', ...CRUD), ...P('addon', ...CRUD), ...P('subscription', 'read', 'create', 'update'),
    ...P('platform_finance', 'read', 'refund', 'invoice'), ...P('audit', 'read'),
  ],
  SCHOOL_ADMIN: [
    ...SCHOOL_ACADEMIC, ...P('user', 'read', 'create', 'update', 'reset_password'),
    ...P('school_finance', 'read', 'report'), ...P('billing', 'read', 'pay'), ...P('school_settings', 'read', 'update'), ...P('audit', 'read'),
  ],
  DEPARTMENT_ADMIN: [ // department-scoped (the backend adds the department filter)
    ...P('department', 'read', 'update'), ...P('teacher', 'read', 'update'), ...P('subject', 'read'), ...P('class', 'read'),
    ...P('section', 'read'), ...P('student', 'read'), ...P('attendance', 'read', 'report'), ...P('marks', 'read', 'review'),
    ...P('timetable', 'read'), ...P('leave', 'read', 'approve'), ...P('report', 'read', 'export'), ...P('notice', 'read'),
  ],
  ACADEMIC_COORDINATOR: [
    ...P('class', 'read'), ...P('section', 'read'), ...P('subject', 'read'), ...P('allocation', 'read', 'create', 'update'),
    ...P('timetable', ...CRUD), ...P('calendar', ...CRUD), ...P('exam', ...CRUD), ...P('datesheet', ...CRUD),
    ...P('marks', 'read', 'review'), ...P('student', 'read'), ...P('teacher', 'read'), ...P('attendance', 'read', 'report'),
    ...P('report', 'read', 'export'), ...P('notice', 'read', 'create'), // cannot publish results
  ],
  TEACHER: [ // assigned classes only (the backend adds the assignment filter)
    ...P('student', 'read'), ...P('attendance', 'read', 'mark', 'report'), ...P('marks', 'read', 'enter'),
    ...P('timetable', 'read'), ...P('leave', 'read', 'create'), ...P('notice', 'read'), ...P('report', 'read'),
  ],
  STUDENT: [ // own data only
    ...P('own_profile', 'read', 'update'), ...P('own_attendance', 'read'), ...P('own_result', 'read'),
    ...P('own_datesheet', 'read'), ...P('own_timetable', 'read'), ...P('own_leave', 'read', 'create'), ...P('notice', 'read'),
  ],
  PARENT: [ // linked children only
    ...P('child_profile', 'read'), ...P('child_attendance', 'read'), ...P('child_result', 'read'), ...P('child_datesheet', 'read'),
    ...P('child_fee', 'read'), ...P('child_receipt', 'read'), ...P('child_leave', 'read', 'create'), ...P('notice', 'read'),
  ],
  ACCOUNTANT: [ // school finance only; no academic or attendance access
    ...P('fee_structure', ...CRUD), ...P('student_fee', 'read', 'create', 'update'), ...P('fee_payment', 'read', 'create'),
    ...P('discount', 'read', 'create'), ...P('scholarship', 'read', 'create'), ...P('expense', ...CRUD),
    ...P('school_finance', 'read', 'report'), ...P('student', 'read'), ...P('notice', 'read'),
  ],
  ATTENDANCE_OPERATOR: [ // marks attendance / runs QR sessions; cannot edit marks or finance
    ...P('student', 'read'), ...P('attendance', 'read', 'mark', 'report'), ...P('qr_session', 'create', 'read'), ...P('notice', 'read'),
  ],
});

// Which feature must be bought before a permission module is usable (null = always available).
export const MODULE_FEATURE = Object.freeze({
  student: 'student_management', teacher: 'teacher_management', class: 'class_management', section: 'class_management',
  subject: 'class_management', allocation: 'class_management', department: 'class_management',
  attendance: 'attendance', qr_session: 'qr_attendance', report: 'basic_reports',
  exam: 'examination', datesheet: 'examination', marks: 'results', result: 'results', timetable: 'timetable',
  leave: 'leave_management', fee_structure: 'finance', student_fee: 'finance', fee_payment: 'finance',
  discount: 'finance', scholarship: 'finance', expense: 'finance', school_finance: 'finance',
  child_profile: 'parent_portal', child_attendance: 'parent_portal', child_result: 'parent_portal',
  child_datesheet: 'parent_portal', child_fee: 'parent_portal', child_receipt: 'parent_portal', child_leave: 'parent_portal',
  notice: 'announcements', event: 'events', id_card: 'id_cards',
});

export const can = (role, permission) => (ROLE_PERMISSIONS[role] ?? []).includes(permission);
