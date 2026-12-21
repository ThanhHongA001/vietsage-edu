import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

const optionalTrimmedString = z
  .string()
  .trim()
  .nullable()
  .transform((v) => v || null)
  .optional();

const inlineAdminSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
    .max(64)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Tên đăng nhập chỉ gồm chữ, số, dấu chấm, gạch ngang, gạch dưới',
    ),
  display_name: z
    .string()
    .trim()
    .min(2, 'Tên hiển thị tối thiểu 2 ký tự')
    .max(120),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(128),
  email: optionalTrimmedString,
  phone: optionalTrimmedString,
});

export const createSchoolSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Mã trường tối thiểu 2 ký tự')
    .max(32)
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2, 'Tên trường tối thiểu 2 ký tự').max(200),
  address: optionalTrimmedString,
  phone: optionalTrimmedString,
  email: optionalTrimmedString,
  website: optionalTrimmedString,
  principal_name: optionalTrimmedString,
  principal_email: optionalTrimmedString,
  principal_phone: optionalTrimmedString,
  description: optionalTrimmedString,
  established_year: z
    .union([z.number().int().min(1900).max(2100), z.null()])
    .optional(),
  admin_account: inlineAdminSchema.optional(),
});

export const updateSchoolSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(32)
    .transform((v) => v.toUpperCase())
    .optional(),
  name: z.string().trim().min(2).max(200).optional(),
  address: optionalTrimmedString,
  phone: optionalTrimmedString,
  email: optionalTrimmedString,
  website: optionalTrimmedString,
  principal_name: optionalTrimmedString,
  principal_email: optionalTrimmedString,
  principal_phone: optionalTrimmedString,
  description: optionalTrimmedString,
  established_year: z
    .union([z.number().int().min(1900).max(2100), z.null()])
    .optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  is_active: z.boolean().optional(),
});

export const createSchoolAdminSchema = z.object({
  school_id: z.string().trim().min(1, 'Vui lòng chọn trường học'),
  username: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập tối thiểu 3 ký tự')
    .max(64)
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Tên đăng nhập chỉ gồm chữ, số, dấu chấm, gạch ngang, gạch dưới',
    ),
  display_name: z
    .string()
    .trim()
    .min(2, 'Tên hiển thị tối thiểu 2 ký tự')
    .max(120),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(128),
  email: optionalTrimmedString,
  phone: optionalTrimmedString,
});

export const updateSchoolAdminSchema = z.object({
  school_id: z.string().trim().min(1).optional(),
  display_name: z.string().trim().min(2).max(120).optional(),
  email: optionalTrimmedString,
  phone: optionalTrimmedString,
  is_active: z.boolean().optional(),
});

export const resetSchoolAdminPasswordSchema = z.object({
  new_password: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự').max(128),
});

export type CreateSchoolDto = z.infer<typeof createSchoolSchema>;
export type UpdateSchoolDto = z.infer<typeof updateSchoolSchema>;
export type CreateSchoolAdminDto = z.infer<typeof createSchoolAdminSchema>;
export type UpdateSchoolAdminDto = z.infer<typeof updateSchoolAdminSchema>;
export type ResetSchoolAdminPasswordDto = z.infer<
  typeof resetSchoolAdminPasswordSchema
>;

function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new BadRequestException(first?.message || 'Dữ liệu không hợp lệ');
  }
  return result.data;
}

export const validateCreateSchool = (input: unknown) =>
  parseOrThrow(createSchoolSchema, input);
export const validateUpdateSchool = (input: unknown) =>
  parseOrThrow(updateSchoolSchema, input);
export const validateCreateSchoolAdmin = (input: unknown) =>
  parseOrThrow(createSchoolAdminSchema, input);
export const validateUpdateSchoolAdmin = (input: unknown) =>
  parseOrThrow(updateSchoolAdminSchema, input);
export const validateResetSchoolAdminPassword = (input: unknown) =>
  parseOrThrow(resetSchoolAdminPasswordSchema, input);
