import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { ROLES } from '../domain/catalog.js';
import { nextSequence } from '../lib/sequence.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission, requireAnyPermission } from '../middleware/rbac.js';
import { requireSchool } from '../middleware/tenant.js';
import { ApiError, asyncHandler } from '../middleware/error.js';

const router = Router();
const BCRYPT_COST = 12;

router.use(requireAuth, requireSchool);

const emptyToNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);
const toDateOnly = (value) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};
const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const addDays = (d, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n));
const dayName = (dayOfWeek) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek] || String(dayOfWeek);

const departmentSchema = z.object({
  name: z.string().trim().min(2),
  code: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  description: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const classSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  departmentId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  sortOrder: z.coerce.number().int().optional(),
});

const teacherSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.string().email(),
  phone: z.preprocess(emptyToNull, z.string().optional().nullable()),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  employeeCode: z.preprocess(emptyToNull, z.string().optional().nullable()),
  departmentId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  qualification: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const studentSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  admissionNumber: z.preprocess(emptyToNull, z.string().optional().nullable()),
  rollNumber: z.preprocess(emptyToNull, z.string().optional().nullable()),
  email: z.preprocess(emptyToNull, z.string().email().optional().nullable()),
  phone: z.preprocess(emptyToNull, z.string().optional().nullable()),
  gender: z.preprocess(emptyToNull, z.string().optional().nullable()),
  dateOfBirth: z.preprocess(emptyToNull, z.coerce.date().optional().nullable()),
  classId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  sectionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  guardianName: z.preprocess(emptyToNull, z.string().optional().nullable()),
  guardianPhone: z.preprocess(emptyToNull, z.string().optional().nullable()),
  address: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const sectionSchema = z.object({
  name: z.string().trim().min(1).max(30),
  capacity: z.preprocess(emptyToNull, z.coerce.number().int().positive().optional().nullable()),
  classTeacherId: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const subjectSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  isElective: z.coerce.boolean().optional(),
  departmentId: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const allocationSchema = z.object({
  teacherId: z.string().min(1),
  subjectId: z.string().min(1),
  sectionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  academicSessionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const timetableSchema = z.object({
  classId: z.string().min(1),
  sectionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  subjectId: z.string().min(1),
  teacherId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'startTime must be HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'endTime must be HH:MM'),
  room: z.preprocess(emptyToNull, z.string().optional().nullable()),
  academicSessionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const calendarSchema = z.object({
  title: z.string().trim().min(2),
  description: z.preprocess(emptyToNull, z.string().optional().nullable()),
  type: z.enum(['GENERAL', 'EXAM', 'HOLIDAY', 'EVENT']).default('GENERAL'),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  allDay: z.coerce.boolean().optional(),
  location: z.preprocess(emptyToNull, z.string().optional().nullable()),
  academicSessionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const leaveSchema = z.object({
  type: z.string().trim().min(2).default('LEAVE'),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  reason: z.preprocess(emptyToNull, z.string().trim().min(3).max(1000).optional().nullable()),
});

const decisionSchema = z.object({
  decisionReason: z.preprocess(emptyToNull, z.string().trim().min(3).max(1000).optional().nullable()),
});

const attendanceItemSchema = z.object({
  studentId: z.string().min(1),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
  remarks: z.preprocess(emptyToNull, z.string().optional().nullable()),
});

const attendanceSchema = z.object({
  classId: z.string().min(1),
  sectionId: z.preprocess(emptyToNull, z.string().optional().nullable()),
  date: z.coerce.date(),
  records: z.array(attendanceItemSchema).min(1),
});

async function countBySchool(schoolId, model, where = {}) {
  return prisma[model].count({ where: { schoolId, ...where } });
}

function ownOrAdmin(req) {
  return req.user.roleKey === ROLES.SCHOOL_ADMIN;
}

async function getCurrentSessionId(schoolId, requested) {
  if (requested) {
    const s = await prisma.academicSession.findFirst({ where: { id: requested, schoolId }, select: { id: true } });
    if (!s) throw new ApiError(422, 'VALIDATION_ERROR', 'Academic session does not belong to this school');
    return s.id;
  }
  const current = await prisma.academicSession.findFirst({ where: { schoolId, isCurrent: true }, select: { id: true } });
  if (current) return current.id;
  const latest = await prisma.academicSession.findFirst({ where: { schoolId }, orderBy: { startDate: 'desc' }, select: { id: true } });
  if (latest) return latest.id;
  const year = new Date().getUTCFullYear();
  const created = await prisma.academicSession.create({
    data: {
      schoolId,
      name: `${year}-${year + 1}`,
      startDate: new Date(Date.UTC(year, 3, 1)),
      endDate: new Date(Date.UTC(year + 1, 2, 31)),
      isCurrent: true,
      status: 'ACTIVE',
    },
    select: { id: true },
  });
  return created.id;
}

async function assertClass(schoolId, classId) {
  const cls = await prisma.class.findFirst({ where: { id: classId, schoolId }, select: { id: true, name: true } });
  if (!cls) throw new ApiError(422, 'VALIDATION_ERROR', 'Class does not belong to this school');
  return cls;
}

async function assertSection(schoolId, sectionId, classId = null) {
  const section = await prisma.section.findFirst({ where: { id: sectionId, schoolId }, select: { id: true, classId: true, name: true, classTeacherId: true } });
  if (!section) throw new ApiError(422, 'VALIDATION_ERROR', 'Section does not belong to this school');
  if (classId && section.classId !== classId) throw new ApiError(422, 'VALIDATION_ERROR', 'Section does not belong to the selected class');
  return section;
}

async function assertTeacher(schoolId, teacherId) {
  const t = await prisma.teacher.findFirst({ where: { id: teacherId, schoolId }, select: { id: true, firstName: true, lastName: true } });
  if (!t) throw new ApiError(422, 'VALIDATION_ERROR', 'Teacher does not belong to this school');
  return t;
}

async function assertSubject(schoolId, subjectId) {
  const s = await prisma.subject.findFirst({ where: { id: subjectId, schoolId }, select: { id: true, name: true, code: true } });
  if (!s) throw new ApiError(422, 'VALIDATION_ERROR', 'Subject does not belong to this school');
  return s;
}

async function assertStudent(schoolId, studentId) {
  const s = await prisma.student.findFirst({ where: { id: studentId, schoolId }, select: { id: true, classId: true, sectionId: true, userId: true } });
  if (!s) throw new ApiError(422, 'VALIDATION_ERROR', 'Student does not belong to this school');
  return s;
}

async function teacherScope(req) {
  if (req.user.roleKey !== ROLES.TEACHER) return null;
  if (!req.user.teacherId) throw new ApiError(403, 'FORBIDDEN', 'Teacher profile is not linked to this account');
  const [allocations, classTeacherSections] = await Promise.all([
    prisma.teacherAllocation.findMany({ where: { schoolId: req.schoolId, teacherId: req.user.teacherId }, select: { classId: true, sectionId: true, subjectId: true } }),
    prisma.section.findMany({ where: { schoolId: req.schoolId, classTeacherId: req.user.teacherId }, select: { id: true, classId: true } }),
  ]);
  const classIds = new Set();
  const sectionIds = new Set();
  for (const a of allocations) { classIds.add(a.classId); if (a.sectionId) sectionIds.add(a.sectionId); }
  for (const s of classTeacherSections) { classIds.add(s.classId); sectionIds.add(s.id); }
  return { teacherId: req.user.teacherId, classIds: [...classIds], sectionIds: [...sectionIds], allocations, classTeacherSections };
}

async function ensureTeacherCanAccessClass(req, classId, sectionId = null) {
  if (req.user.roleKey !== ROLES.TEACHER) return;
  const scope = await teacherScope(req);
  if (!scope.classIds.includes(classId)) throw new ApiError(403, 'FORBIDDEN', 'You are not assigned to this class');
  if (sectionId && scope.sectionIds.length && !scope.sectionIds.includes(sectionId)) {
    // allow if teacher assigned to whole class (allocation without section) or is class teacher for class
    const wholeClass = scope.allocations.some((a) => a.classId === classId && !a.sectionId) || scope.classTeacherSections.some((s) => s.classId === classId && !s.id);
    const sectionInClass = scope.classTeacherSections.some((s) => s.classId === classId);
    if (!wholeClass && !sectionInClass) throw new ApiError(403, 'FORBIDDEN', 'You are not assigned to this section');
  }
}

async function getStudentSelf(req) {
  if (!req.user.studentId) throw new ApiError(403, 'FORBIDDEN', 'Student profile is not linked to this account');
  const student = await prisma.student.findFirst({
    where: { id: req.user.studentId, schoolId: req.schoolId },
    include: {
      classRoom: { select: { id: true, name: true, code: true } },
      section: { select: { id: true, name: true, classTeacherId: true } },
      user: { select: { loginId: true, email: true } },
    },
  });
  if (!student) throw new ApiError(404, 'NOT_FOUND', 'Student profile not found');
  return student;
}

function withDisplayName(person) {
  if (!person) return null;
  return { ...person, displayName: `${person.firstName} ${person.lastName}`.trim() };
}

// ---------------------------------------------------------------------------
// Overview / dashboard
// ---------------------------------------------------------------------------
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const [school, departments, classes, teachers, students, activeStudents, upcomingEvents, recentStudents, recentTeachers, recentClasses] = await Promise.all([
      prisma.school.findUnique({ where: { id: req.schoolId }, select: { id: true, code: true, name: true, status: true } }),
      countBySchool(req.schoolId, 'department'),
      countBySchool(req.schoolId, 'class'),
      countBySchool(req.schoolId, 'teacher'),
      countBySchool(req.schoolId, 'student'),
      countBySchool(req.schoolId, 'student', { status: 'ACTIVE' }),
      prisma.calendarEvent.findMany({ where: { schoolId: req.schoolId, startAt: { gte: now } }, orderBy: { startAt: 'asc' }, take: 6 }),
      prisma.student.findMany({ where: { schoolId: req.schoolId }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, firstName: true, lastName: true, admissionNumber: true, createdAt: true, classRoom: { select: { name: true } } } }),
      prisma.teacher.findMany({ where: { schoolId: req.schoolId }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, firstName: true, lastName: true, employeeCode: true, createdAt: true } }),
      prisma.class.findMany({ where: { schoolId: req.schoolId }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, name: true, code: true, createdAt: true } }),
    ]);

    const recentActivity = [
      ...recentStudents.map((s) => ({ type: 'STUDENT', at: s.createdAt, label: `Student admitted: ${s.firstName} ${s.lastName} (${s.admissionNumber})`, meta: s.classRoom?.name || null })),
      ...recentTeachers.map((t) => ({ type: 'TEACHER', at: t.createdAt, label: `Teacher added: ${t.firstName} ${t.lastName} (${t.employeeCode})`, meta: null })),
      ...recentClasses.map((c) => ({ type: 'CLASS', at: c.createdAt, label: `Class created: ${c.name} (${c.code})`, meta: null })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 10);

    res.json({ school, counts: { departments, classes, teachers, students, activeStudents }, upcomingEvents, recentActivity });
  }),
);

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------
router.get('/departments', requirePermission('department:read'), asyncHandler(async (req, res) => {
  const data = await prisma.department.findMany({
    where: { schoolId: req.schoolId },
    orderBy: { name: 'asc' },
    include: { _count: { select: { classes: true, teachers: true, subjects: true } } },
  });
  res.json({ data });
}));

router.post('/departments', requirePermission('department:create'), asyncHandler(async (req, res) => {
  const input = departmentSchema.parse(req.body);
  const department = await prisma.department.create({
    data: { schoolId: req.schoolId, name: input.name, code: input.code, description: input.description },
  });
  res.status(201).json({ data: department });
}));

// ---------------------------------------------------------------------------
// Classes + class actions
// ---------------------------------------------------------------------------
router.get('/classes', requireAnyPermission('class:read','timetable:read','attendance:read'), asyncHandler(async (req, res) => {
  const data = await prisma.class.findMany({
    where: { schoolId: req.schoolId },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      department: { select: { id: true, name: true } },
      _count: { select: { sections: true, students: true } },
    },
  });
  res.json({ data });
}));

router.post('/classes', requirePermission('class:create'), asyncHandler(async (req, res) => {
  const input = classSchema.parse(req.body);
  if (input.departmentId) {
    const dept = await prisma.department.findFirst({ where: { id: input.departmentId, schoolId: req.schoolId }, select: { id: true } });
    if (!dept) throw new ApiError(422, 'VALIDATION_ERROR', 'Department does not belong to this school');
  }
  const created = await prisma.class.create({
    data: { schoolId: req.schoolId, name: input.name, code: input.code, departmentId: input.departmentId ?? null, sortOrder: input.sortOrder ?? 0 },
  });
  res.status(201).json({ data: created });
}));

router.get('/classes/:classId', requireAnyPermission('class:read','timetable:read','attendance:read'), asyncHandler(async (req, res) => {
  const { classId } = req.params;
  await assertClass(req.schoolId, classId);
  const [classRoom, sections, subjects, teachers, allocations] = await Promise.all([
    prisma.class.findFirst({ where: { id: classId, schoolId: req.schoolId }, include: { department: { select: { id: true, name: true } } } }),
    prisma.section.findMany({ where: { schoolId: req.schoolId, classId }, orderBy: { name: 'asc' } }),
    prisma.subject.findMany({ where: { schoolId: req.schoolId }, orderBy: { name: 'asc' } }),
    prisma.teacher.findMany({ where: { schoolId: req.schoolId, status: 'ACTIVE' }, orderBy: { firstName: 'asc' }, select: { id: true, firstName: true, lastName: true, employeeCode: true } }),
    prisma.teacherAllocation.findMany({
      where: { schoolId: req.schoolId, classId },
      include: {
        teacher: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
        subject: { select: { id: true, name: true, code: true } },
        section: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const classTeacherIds = new Set(sections.map((s) => s.classTeacherId).filter(Boolean));
  const classTeachers = teachers.filter((t) => classTeacherIds.has(t.id)).map(withDisplayName);
  res.json({
    data: {
      ...classRoom,
      sections: sections.map((s) => ({ ...s, classTeacher: withDisplayName(teachers.find((t) => t.id === s.classTeacherId) || null) })),
      subjects,
      teachers: teachers.map(withDisplayName),
      classTeachers,
      allocations: allocations.map((a) => ({ ...a, teacher: withDisplayName(a.teacher), subject: a.subject, section: a.section })),
    },
  });
}));

router.post('/classes/:classId/sections', requirePermission('section:create'), asyncHandler(async (req, res) => {
  const { classId } = req.params;
  await assertClass(req.schoolId, classId);
  const input = sectionSchema.parse(req.body);
  if (input.classTeacherId) await assertTeacher(req.schoolId, input.classTeacherId);
  const section = await prisma.section.create({
    data: { schoolId: req.schoolId, classId, name: input.name, capacity: input.capacity ?? null, classTeacherId: input.classTeacherId ?? null },
  });
  res.status(201).json({ data: section });
}));

router.patch('/classes/:classId/sections/:sectionId', requirePermission('section:update'), asyncHandler(async (req, res) => {
  const { classId, sectionId } = req.params;
  await assertClass(req.schoolId, classId);
  const existing = await assertSection(req.schoolId, sectionId, classId);
  const input = sectionSchema.partial().parse(req.body);
  if (input.classTeacherId) await assertTeacher(req.schoolId, input.classTeacherId);
  const section = await prisma.section.update({
    where: { id: existing.id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.classTeacherId !== undefined ? { classTeacherId: input.classTeacherId } : {}),
    },
  });
  res.json({ data: section });
}));

router.delete('/classes/:classId/sections/:sectionId', requirePermission('section:delete'), asyncHandler(async (req, res) => {
  const { classId, sectionId } = req.params;
  await assertClass(req.schoolId, classId);
  const existing = await assertSection(req.schoolId, sectionId, classId);
  await prisma.section.delete({ where: { id: existing.id } });
  res.json({ ok: true });
}));

router.get('/subjects', requireAnyPermission('subject:read','timetable:read','class:read'), asyncHandler(async (req, res) => {
  const data = await prisma.subject.findMany({ where: { schoolId: req.schoolId }, orderBy: { name: 'asc' }, include: { department: { select: { id: true, name: true } } } });
  res.json({ data });
}));

router.post('/classes/:classId/subjects', requirePermission('subject:create'), asyncHandler(async (req, res) => {
  const { classId } = req.params;
  const cls = await assertClass(req.schoolId, classId);
  const input = subjectSchema.parse(req.body);
  const departmentId = input.departmentId ?? null;
  if (departmentId) {
    const dept = await prisma.department.findFirst({ where: { id: departmentId, schoolId: req.schoolId }, select: { id: true } });
    if (!dept) throw new ApiError(422, 'VALIDATION_ERROR', 'Department does not belong to this school');
  }
  const existing = await prisma.subject.findFirst({ where: { schoolId: req.schoolId, code: input.code } });
  const subject = existing
    ? await prisma.subject.update({ where: { id: existing.id }, data: { name: input.name, isElective: !!input.isElective, ...(departmentId ? { departmentId } : {}) } })
    : await prisma.subject.create({ data: { schoolId: req.schoolId, name: input.name, code: input.code, isElective: !!input.isElective, departmentId } });
  res.status(201).json({ data: subject, classId: cls.id });
}));

router.post('/classes/:classId/allocations', requirePermission('allocation:create'), asyncHandler(async (req, res) => {
  const { classId } = req.params;
  await assertClass(req.schoolId, classId);
  const input = allocationSchema.parse(req.body);
  await assertTeacher(req.schoolId, input.teacherId);
  await assertSubject(req.schoolId, input.subjectId);
  if (input.sectionId) await assertSection(req.schoolId, input.sectionId, classId);
  const academicSessionId = await getCurrentSessionId(req.schoolId, input.academicSessionId);
  if (!academicSessionId) throw new ApiError(422, 'VALIDATION_ERROR', 'No academic session found. Create a session first.');

  const existing = await prisma.teacherAllocation.findFirst({
    where: { schoolId: req.schoolId, teacherId: input.teacherId, subjectId: input.subjectId, classId, sectionId: input.sectionId ?? null, academicSessionId },
  });
  if (existing) return res.json({ data: existing, existed: true });

  const created = await prisma.teacherAllocation.create({
    data: { schoolId: req.schoolId, teacherId: input.teacherId, subjectId: input.subjectId, classId, sectionId: input.sectionId ?? null, academicSessionId },
    include: {
      teacher: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
      subject: { select: { id: true, name: true, code: true } },
      section: { select: { id: true, name: true } },
    },
  });
  res.status(201).json({ data: { ...created, teacher: withDisplayName(created.teacher) } });
}));

router.delete('/classes/:classId/allocations/:allocationId', requirePermission('allocation:delete'), asyncHandler(async (req, res) => {
  const { classId, allocationId } = req.params;
  await assertClass(req.schoolId, classId);
  const row = await prisma.teacherAllocation.findFirst({ where: { id: allocationId, schoolId: req.schoolId, classId }, select: { id: true } });
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Allocation not found');
  await prisma.teacherAllocation.delete({ where: { id: row.id } });
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Teachers
// ---------------------------------------------------------------------------
router.get('/teachers', requirePermission('teacher:read'), asyncHandler(async (req, res) => {
  if (req.user.roleKey === ROLES.TEACHER) {
    // teacher can see self + colleagues names for display; keep minimal
    const self = await prisma.teacher.findFirst({
      where: { schoolId: req.schoolId, id: req.user.teacherId || '__none__' },
      include: { department: { select: { id: true, name: true } }, user: { select: { loginId: true, email: true, status: true } } },
    });
    return res.json({ data: self ? [self] : [] });
  }
  const data = await prisma.teacher.findMany({
    where: { schoolId: req.schoolId },
    orderBy: { createdAt: 'desc' },
    include: { department: { select: { id: true, name: true } }, user: { select: { loginId: true, email: true, status: true } } },
  });
  res.json({ data });
}));

router.post('/teachers', requirePermission('teacher:create'), asyncHandler(async (req, res) => {
  const input = teacherSchema.parse(req.body);
  const [school, role] = await Promise.all([
    prisma.school.findUnique({ where: { id: req.schoolId }, select: { code: true } }),
    prisma.role.findUnique({ where: { key: ROLES.TEACHER } }),
  ]);
  if (!school) throw new ApiError(404, 'NOT_FOUND', 'School not found');
  if (!role) throw new ApiError(500, 'SEED_MISSING', 'TEACHER role is not seeded');

  if (input.departmentId) {
    const dept = await prisma.department.findFirst({ where: { id: input.departmentId, schoolId: req.schoolId }, select: { id: true } });
    if (!dept) throw new ApiError(422, 'VALIDATION_ERROR', 'Department does not belong to this school');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  const teacher = await prisma.$transaction(async (tx) => {
    const seq = await nextSequence(tx, req.schoolId, 'TEA', 'TEA');
    const loginId = `${school.code}-TEA-${seq.number}`;
    const employeeCode = input.employeeCode || seq.code;

    const user = await tx.user.create({
      data: {
        schoolId: req.schoolId,
        roleId: role.id,
        loginId,
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone || null,
        status: 'ACTIVE',
        mustChangePassword: false,
      },
    });

    const created = await tx.teacher.create({
      data: {
        schoolId: req.schoolId,
        userId: user.id,
        employeeCode,
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone || null,
        departmentId: input.departmentId ?? null,
        qualification: input.qualification ?? null,
      },
    });

    return { teacher: created, loginId };
  });

  res.status(201).json({ data: teacher.teacher, loginId: teacher.loginId });
}));

// ---------------------------------------------------------------------------
// Students
// ---------------------------------------------------------------------------
router.get('/students', requirePermission('student:read'), asyncHandler(async (req, res) => {
  const q = (req.query.q || '').toString().trim();
  const classId = (req.query.classId || '').toString().trim();
  const sectionId = (req.query.sectionId || '').toString().trim();

  const where = {
    schoolId: req.schoolId,
    ...(classId ? { classId } : {}),
    ...(sectionId ? { sectionId } : {}),
    ...(q ? { OR: [{ firstName: { contains: q, mode: 'insensitive' } }, { lastName: { contains: q, mode: 'insensitive' } }, { admissionNumber: { contains: q, mode: 'insensitive' } }] } : {}),
  };

  if (req.user.roleKey === ROLES.TEACHER) {
    const scope = await teacherScope(req);
    if (!scope.classIds.length) return res.json({ data: [] });
    where.classId = classId && scope.classIds.includes(classId) ? classId : { in: scope.classIds };
    if (sectionId) where.sectionId = sectionId;
  }

  const data = await prisma.student.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: {
      classRoom: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
      user: { select: { loginId: true, email: true, status: true } },
    },
  });
  res.json({ data });
}));

router.post('/students', requirePermission('student:create'), asyncHandler(async (req, res) => {
  const input = studentSchema.parse(req.body);

  if (input.classId) await assertClass(req.schoolId, input.classId);
  if (input.sectionId) await assertSection(req.schoolId, input.sectionId, input.classId || null);

  const [school, role] = await Promise.all([
    prisma.school.findUnique({ where: { id: req.schoolId }, select: { code: true } }),
    prisma.role.findUnique({ where: { key: ROLES.STUDENT } }),
  ]);
  if (!school) throw new ApiError(404, 'NOT_FOUND', 'School not found');
  if (!role) throw new ApiError(500, 'SEED_MISSING', 'STUDENT role is not seeded');

  const result = await prisma.$transaction(async (tx) => {
    const seq = await nextSequence(tx, req.schoolId, 'STUDENT', 'STU');
    const admSeq = await nextSequence(tx, req.schoolId, 'ADMISSION', 'ADM');
    const admissionNumber = input.admissionNumber || admSeq.code;
    const loginId = `${school.code}-STU-${seq.number}`;
    const tempPassword = `Stu@${seq.number}${Math.floor(10 + Math.random() * 89)}`;
    const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_COST);

    const user = await tx.user.create({
      data: {
        schoolId: req.schoolId,
        roleId: role.id,
        loginId,
        email: input.email ?? null,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone ?? null,
        status: 'ACTIVE',
        mustChangePassword: true,
      },
    });

    const student = await tx.student.create({
      data: {
        schoolId: req.schoolId,
        userId: user.id,
        admissionNumber,
        rollNumber: input.rollNumber ?? null,
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth ?? null,
        gender: input.gender ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        classId: input.classId ?? null,
        sectionId: input.sectionId ?? null,
        guardianName: input.guardianName ?? null,
        guardianPhone: input.guardianPhone ?? null,
        address: input.address ?? null,
      },
    });

    return { student, loginId, tempPassword };
  });

  res.status(201).json({ data: result.student, loginId: result.loginId, tempPassword: result.tempPassword });
}));

// ---------------------------------------------------------------------------
// Timetable
// ---------------------------------------------------------------------------
router.get('/timetable', requireAnyPermission('timetable:read','own_timetable:read'), asyncHandler(async (req, res) => {
  const classId = (req.query.classId || '').toString().trim() || null;
  const sectionId = (req.query.sectionId || '').toString().trim() || null;
  const where = { schoolId: req.schoolId };
  if (classId) where.classId = classId;
  if (sectionId) where.sectionId = sectionId;

  if (req.user.roleKey === ROLES.TEACHER) {
    const scope = await teacherScope(req);
    if (classId) await ensureTeacherCanAccessClass(req, classId, sectionId);
    else where.OR = [{ teacherId: scope.teacherId }, { classId: { in: scope.classIds.length ? scope.classIds : ['__none__'] } }];
  }
  if (req.user.roleKey === ROLES.STUDENT) {
    const student = await getStudentSelf(req);
    if (!student.classId) return res.json({ data: [] });
    where.classId = student.classId;
    if (student.sectionId) where.sectionId = student.sectionId;
  }

  const data = await prisma.timetableSlot.findMany({
    where,
    include: {
      classRoom: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true, code: true } },
      teacher: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
  res.json({ data: data.map((r) => ({ ...r, dayName: dayName(r.dayOfWeek), teacher: withDisplayName(r.teacher) })) });
}));

router.post('/timetable', requirePermission('timetable:create'), asyncHandler(async (req, res) => {
  const input = timetableSchema.parse(req.body);
  await assertClass(req.schoolId, input.classId);
  await assertSubject(req.schoolId, input.subjectId);
  if (input.sectionId) await assertSection(req.schoolId, input.sectionId, input.classId);
  if (input.teacherId) await assertTeacher(req.schoolId, input.teacherId);
  if (input.startTime >= input.endTime) throw new ApiError(422, 'VALIDATION_ERROR', 'endTime must be after startTime');
  const academicSessionId = await getCurrentSessionId(req.schoolId, input.academicSessionId);
  if (!academicSessionId) throw new ApiError(422, 'VALIDATION_ERROR', 'No academic session found. Create a session first.');

  const created = await prisma.timetableSlot.create({
    data: {
      schoolId: req.schoolId,
      academicSessionId,
      classId: input.classId,
      sectionId: input.sectionId ?? null,
      subjectId: input.subjectId,
      teacherId: input.teacherId ?? null,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      room: input.room ?? null,
    },
    include: {
      classRoom: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true, code: true } },
      teacher: { select: { id: true, firstName: true, lastName: true } },
    },
  });
  res.status(201).json({ data: { ...created, dayName: dayName(created.dayOfWeek), teacher: withDisplayName(created.teacher) } });
}));

router.delete('/timetable/:id', requirePermission('timetable:delete'), asyncHandler(async (req, res) => {
  const row = await prisma.timetableSlot.findFirst({ where: { id: req.params.id, schoolId: req.schoolId }, select: { id: true } });
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Timetable slot not found');
  await prisma.timetableSlot.delete({ where: { id: row.id } });
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------
router.get('/calendar', requireAnyPermission('calendar:read','notice:read'), asyncHandler(async (req, res) => {
  const from = req.query.from ? new Date(String(req.query.from)) : null;
  const to = req.query.to ? new Date(String(req.query.to)) : null;
  const data = await prisma.calendarEvent.findMany({
    where: { schoolId: req.schoolId, ...(from || to ? { startAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) },
    orderBy: { startAt: 'asc' },
    take: 200,
  });
  res.json({ data });
}));

router.post('/calendar', requirePermission('calendar:create'), asyncHandler(async (req, res) => {
  const input = calendarSchema.parse(req.body);
  if (input.endAt < input.startAt) throw new ApiError(422, 'VALIDATION_ERROR', 'endAt must be after startAt');
  const academicSessionId = input.academicSessionId ? await getCurrentSessionId(req.schoolId, input.academicSessionId) : null;
  const created = await prisma.calendarEvent.create({
    data: {
      schoolId: req.schoolId,
      academicSessionId,
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      startAt: input.startAt,
      endAt: input.endAt,
      allDay: !!input.allDay,
      location: input.location ?? null,
      createdById: req.user.id,
    },
  });
  res.status(201).json({ data: created });
}));

router.delete('/calendar/:id', requirePermission('calendar:delete'), asyncHandler(async (req, res) => {
  const row = await prisma.calendarEvent.findFirst({ where: { id: req.params.id, schoolId: req.schoolId }, select: { id: true } });
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Calendar event not found');
  await prisma.calendarEvent.delete({ where: { id: row.id } });
  res.json({ ok: true });
}));

// ---------------------------------------------------------------------------
// Leaves
// ---------------------------------------------------------------------------
router.get('/leaves', requireAnyPermission('leave:read','own_leave:read'), asyncHandler(async (req, res) => {
  const where = { schoolId: req.schoolId };
  if (req.user.roleKey !== ROLES.SCHOOL_ADMIN) where.userId = req.user.id;
  const data = await prisma.leaveRequest.findMany({
    where,
    include: {
      user: { select: { id: true, firstName: true, lastName: true, loginId: true, role: { select: { key: true } } } },
      student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({ data: data.map((r) => ({ ...r, user: { ...r.user, displayName: `${r.user.firstName} ${r.user.lastName}`.trim(), role: r.user.role?.key } })) });
}));

router.post('/leaves', requireAnyPermission('leave:create','own_leave:create'), asyncHandler(async (req, res) => {
  const input = leaveSchema.parse(req.body);
  if (input.endDate < input.startDate) throw new ApiError(422, 'VALIDATION_ERROR', 'endDate must be after startDate');
  const created = await prisma.leaveRequest.create({
    data: {
      schoolId: req.schoolId,
      userId: req.user.id,
      studentId: req.user.roleKey === ROLES.STUDENT ? (req.user.studentId || null) : null,
      type: input.type,
      startDate: toDateOnly(input.startDate),
      endDate: toDateOnly(input.endDate),
      reason: input.reason ?? null,
      status: 'PENDING',
    },
  });
  res.status(201).json({ data: created });
}));

router.post('/leaves/:id/approve', requirePermission('leave:approve'), asyncHandler(async (req, res) => {
  const input = decisionSchema.parse(req.body || {});
  const row = await prisma.leaveRequest.findFirst({ where: { id: req.params.id, schoolId: req.schoolId } });
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Leave request not found');
  if (row.status !== 'PENDING') throw new ApiError(422, 'INVALID_STATE', 'Only pending requests can be approved');
  const updated = await prisma.leaveRequest.update({
    where: { id: row.id },
    data: { status: 'APPROVED', approvedById: req.user.id, decidedAt: new Date(), decisionReason: input.decisionReason ?? null },
  });
  res.json({ data: updated });
}));

router.post('/leaves/:id/reject', requirePermission('leave:approve'), asyncHandler(async (req, res) => {
  const input = decisionSchema.parse(req.body || {});
  if (!input.decisionReason) throw new ApiError(422, 'VALIDATION_ERROR', 'Rejection reason is required');
  const row = await prisma.leaveRequest.findFirst({ where: { id: req.params.id, schoolId: req.schoolId } });
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Leave request not found');
  if (row.status !== 'PENDING') throw new ApiError(422, 'INVALID_STATE', 'Only pending requests can be rejected');
  const updated = await prisma.leaveRequest.update({
    where: { id: row.id },
    data: { status: 'REJECTED', approvedById: req.user.id, decidedAt: new Date(), decisionReason: input.decisionReason },
  });
  res.json({ data: updated });
}));

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------
router.get('/attendance', requireAnyPermission('attendance:read','own_attendance:read'), asyncHandler(async (req, res) => {
  const classId = (req.query.classId || '').toString().trim() || null;
  const sectionId = (req.query.sectionId || '').toString().trim() || null;
  const dateStr = (req.query.date || '').toString().trim() || null;
  const where = { schoolId: req.schoolId };
  if (classId) where.classId = classId;
  if (sectionId) where.sectionId = sectionId;
  if (dateStr) where.date = toDateOnly(dateStr);

  if (req.user.roleKey === ROLES.TEACHER) {
    if (!classId) {
      const scope = await teacherScope(req);
      where.classId = { in: scope.classIds.length ? scope.classIds : ['__none__'] };
    } else {
      await ensureTeacherCanAccessClass(req, classId, sectionId);
    }
  }
  if (req.user.roleKey === ROLES.STUDENT) {
    where.studentId = req.user.studentId || '__none__';
  }

  const data = await prisma.attendanceRecord.findMany({
    where,
    include: {
      student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true, rollNumber: true } },
      classRoom: { select: { id: true, name: true } },
      section: { select: { id: true, name: true } },
    },
    orderBy: [{ date: 'desc' }, { student: { firstName: 'asc' } }],
    take: 500,
  });
  res.json({ data: data.map((r) => ({ ...r, student: withDisplayName(r.student) })) });
}));

router.post('/attendance', requirePermission('attendance:mark'), asyncHandler(async (req, res) => {
  const input = attendanceSchema.parse(req.body);
  await assertClass(req.schoolId, input.classId);
  if (input.sectionId) await assertSection(req.schoolId, input.sectionId, input.classId);
  await ensureTeacherCanAccessClass(req, input.classId, input.sectionId);
  const date = toDateOnly(input.date);
  if (!date) throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid date');

  const studentIds = [...new Set(input.records.map((r) => r.studentId))];
  const students = await prisma.student.findMany({
    where: { schoolId: req.schoolId, id: { in: studentIds }, classId: input.classId, ...(input.sectionId ? { sectionId: input.sectionId } : {}) },
    select: { id: true },
  });
  const allowed = new Set(students.map((s) => s.id));
  for (const rec of input.records) {
    if (!allowed.has(rec.studentId)) throw new ApiError(422, 'VALIDATION_ERROR', 'One or more students do not belong to the selected class/section');
  }

  await prisma.$transaction(async (tx) => {
    for (const rec of input.records) {
      await tx.attendanceRecord.upsert({
        where: { schoolId_studentId_date: { schoolId: req.schoolId, studentId: rec.studentId, date } },
        update: { status: rec.status, remarks: rec.remarks ?? null, classId: input.classId, sectionId: input.sectionId ?? null, markedById: req.user.id },
        create: { schoolId: req.schoolId, studentId: rec.studentId, classId: input.classId, sectionId: input.sectionId ?? null, date, status: rec.status, remarks: rec.remarks ?? null, markedById: req.user.id },
      });
    }
  });

  res.json({ ok: true, count: input.records.length, date });
}));

// ---------------------------------------------------------------------------
// Teacher dashboard
// ---------------------------------------------------------------------------
router.get('/teacher/dashboard', asyncHandler(async (req, res) => {
  if (req.user.roleKey !== ROLES.TEACHER) throw new ApiError(403, 'FORBIDDEN', 'Teacher access only');
  const scope = await teacherScope(req);
  const today = new Date();
  const dayOfWeek = today.getUTCDay();
  const [teacher, todaySlots, classes, students, recentLeaves] = await Promise.all([
    prisma.teacher.findFirst({ where: { id: scope.teacherId, schoolId: req.schoolId }, include: { department: { select: { id: true, name: true } }, user: { select: { loginId: true } } } }),
    prisma.timetableSlot.findMany({
      where: { schoolId: req.schoolId, dayOfWeek, OR: [{ teacherId: scope.teacherId }, { classId: { in: scope.classIds.length ? scope.classIds : ['__none__'] } }] },
      include: { classRoom: { select: { id: true, name: true } }, section: { select: { id: true, name: true } }, subject: { select: { id: true, name: true } } },
      orderBy: { startTime: 'asc' },
    }),
    prisma.class.findMany({ where: { schoolId: req.schoolId, id: { in: scope.classIds.length ? scope.classIds : ['__none__'] } }, select: { id: true, name: true, code: true } }),
    prisma.student.findMany({ where: { schoolId: req.schoolId, classId: { in: scope.classIds.length ? scope.classIds : ['__none__'] } }, take: 100, orderBy: { firstName: 'asc' }, select: { id: true, firstName: true, lastName: true, admissionNumber: true, classRoom: { select: { name: true } }, section: { select: { name: true } } } }),
    prisma.leaveRequest.findMany({ where: { schoolId: req.schoolId, userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  res.json({
    teacher: teacher ? { ...teacher, displayName: `${teacher.firstName} ${teacher.lastName}`.trim() } : null,
    today: { dayOfWeek, dayName: dayName(dayOfWeek), date: startOfDay(today) },
    classesToday: todaySlots.map((s) => ({ ...s, dayName: dayName(s.dayOfWeek) })),
    myClasses: classes,
    myStudents: students.map((s) => ({ ...s, displayName: `${s.firstName} ${s.lastName}`.trim() })),
    leaves: recentLeaves,
  });
}));

// ---------------------------------------------------------------------------
// Student dashboard
// ---------------------------------------------------------------------------
router.get('/student/dashboard', asyncHandler(async (req, res) => {
  if (req.user.roleKey !== ROLES.STUDENT) throw new ApiError(403, 'FORBIDDEN', 'Student access only');
  const student = await getStudentSelf(req);
  let classTeacher = null;
  if (student.section?.classTeacherId) {
    classTeacher = await prisma.teacher.findFirst({ where: { id: student.section.classTeacherId, schoolId: req.schoolId }, select: { id: true, firstName: true, lastName: true, email: true, phone: true } });
  }
  if (!classTeacher && student.classId) {
    // fallback: any class teacher from a section in same class
    const sec = await prisma.section.findFirst({ where: { schoolId: req.schoolId, classId: student.classId, classTeacherId: { not: null } }, select: { classTeacherId: true } });
    if (sec?.classTeacherId) classTeacher = await prisma.teacher.findFirst({ where: { id: sec.classTeacherId, schoolId: req.schoolId }, select: { id: true, firstName: true, lastName: true, email: true, phone: true } });
  }

  const [allocations, timetable, attendance, leaves] = await Promise.all([
    student.classId
      ? prisma.teacherAllocation.findMany({ where: { schoolId: req.schoolId, classId: student.classId, ...(student.sectionId ? { OR: [{ sectionId: student.sectionId }, { sectionId: null }] } : {}) }, include: { subject: { select: { id: true, name: true, code: true } }, teacher: { select: { id: true, firstName: true, lastName: true } } } })
      : [],
    student.classId
      ? prisma.timetableSlot.findMany({ where: { schoolId: req.schoolId, classId: student.classId, ...(student.sectionId ? { OR: [{ sectionId: student.sectionId }, { sectionId: null }] } : {}) }, include: { subject: { select: { id: true, name: true, code: true } }, teacher: { select: { id: true, firstName: true, lastName: true } }, section: { select: { id: true, name: true } } }, orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] })
      : [],
    prisma.attendanceRecord.findMany({ where: { schoolId: req.schoolId, studentId: student.id }, orderBy: { date: 'desc' }, take: 60 }),
    prisma.leaveRequest.findMany({ where: { schoolId: req.schoolId, userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
  ]);

  const subjects = [];
  const seen = new Set();
  for (const a of allocations) {
    const key = `${a.subjectId}:${a.teacherId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    subjects.push({ subject: a.subject, teacher: withDisplayName(a.teacher) });
  }

  res.json({
    student: { ...student, displayName: `${student.firstName} ${student.lastName}`.trim() },
    classRoom: student.classRoom,
    section: student.section ? { id: student.section.id, name: student.section.name } : null,
    classTeacher: withDisplayName(classTeacher),
    subjects,
    timetable: timetable.map((t) => ({ ...t, dayName: dayName(t.dayOfWeek), teacher: withDisplayName(t.teacher) })),
    attendance,
    leaves,
  });
}));

// helper for role-aware "me"
router.get('/me/profile', asyncHandler(async (req, res) => {
  if (req.user.roleKey === ROLES.TEACHER) {
    const teacher = await prisma.teacher.findFirst({ where: { id: req.user.teacherId || '__none__', schoolId: req.schoolId }, include: { department: { select: { id: true, name: true } } } });
    return res.json({ role: req.user.roleKey, teacher: teacher ? withDisplayName(teacher) : null });
  }
  if (req.user.roleKey === ROLES.STUDENT) {
    const student = await getStudentSelf(req);
    return res.json({ role: req.user.roleKey, student: { ...student, displayName: `${student.firstName} ${student.lastName}`.trim() } });
  }
  res.json({ role: req.user.roleKey });
}));

export default router;





