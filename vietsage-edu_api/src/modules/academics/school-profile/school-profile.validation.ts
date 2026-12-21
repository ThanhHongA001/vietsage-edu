import { BadRequestException } from '@nestjs/common';
import { z, ZodError } from 'zod';

export const updateSchoolProfileSchema = z.object({
  name: z.string().trim().min(1).optional(),
  address: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional(),
  website: z.string().trim().optional(),
  principal_name: z.string().trim().min(1).optional(),
  principal_email: z.string().trim().email().optional(),
  principal_phone: z.string().trim().min(1).optional(),
  logo_url: z.string().trim().optional(),
  description: z.string().trim().optional(),
  established_year: z.coerce.number().int().min(1800).max(2100).optional(),
});

export type UpdateSchoolProfileDto = z.infer<typeof updateSchoolProfileSchema>;

export function validateUpdateSchoolProfile(
  body: unknown,
): UpdateSchoolProfileDto {
  try {
    return updateSchoolProfileSchema.parse(body ?? {});
  } catch (error) {
    if (error instanceof ZodError) {
      throw new BadRequestException(
        error.issues.map((e) => e.message).join(', '),
      );
    }
    throw error;
  }
}
