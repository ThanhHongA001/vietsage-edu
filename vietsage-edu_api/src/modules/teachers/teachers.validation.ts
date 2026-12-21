import { z } from 'zod';
import { parseZod } from '../../common/validation/zod-validation';

const teacherListQuerySchema = z.object({
  department: z.string().trim().optional(),
  status: z.string().trim().optional(),
  school_level: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

const createTeacherSchema = z.object({
  code: z.string().trim().min(1).max(40),
  full_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(30),
  department: z.string().trim().min(1).max(120),
  school_level: z.string().trim().min(1).default('THPT'),
  homeroom_class: z.string().trim().nullable().optional(),
  subjects: z.array(z.string().trim().min(1)).default([]),
  status: z.enum(['ACTIVE', 'ON_LEAVE', 'INACTIVE']).default('ACTIVE'),
  avatar_url: z.string().trim().nullable().optional(),
  join_date: z.string().trim().nullable().optional(),
  account_id: z.string().trim().nullable().optional(),
});

const updateTeacherSchema = createTeacherSchema.partial();

export type TeacherListQueryDto = z.infer<typeof teacherListQuerySchema>;
export type CreateTeacherDto = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherDto = z.infer<typeof updateTeacherSchema>;

export function validateTeacherListQuery(query: unknown): TeacherListQueryDto {
  return parseZod(teacherListQuerySchema, query, 'query');
}

export function validateCreateTeacher(payload: unknown): CreateTeacherDto {
  return parseZod(createTeacherSchema, payload, 'body');
}

export function validateUpdateTeacher(payload: unknown): UpdateTeacherDto {
  return parseZod(updateTeacherSchema, payload, 'body');
}
