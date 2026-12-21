import { z } from 'zod';
import { parseZod } from '../../../common/validation/zod-validation';

const leaveRequestListQuerySchema = z.object({
  class_name: z.string().trim().optional(),
  student_id: z.string().trim().optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'ALL']).optional(),
});

const createLeaveRequestSchema = z.object({
  student_id: z.string().trim().optional(),
  student_name: z.string().trim().min(1).max(120),
  class_name: z.string().trim().min(1).max(60),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
  reason: z.string().trim().min(1).max(1000),
  phone: z.string().trim().min(6).max(30),
});

const updateLeaveRequestStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  review_note: z.string().trim().max(500).nullable().optional(),
});

export type LeaveRequestListQueryDto = z.infer<
  typeof leaveRequestListQuerySchema
>;
export type CreateLeaveRequestDto = z.infer<typeof createLeaveRequestSchema>;
export type UpdateLeaveRequestStatusDto = z.infer<
  typeof updateLeaveRequestStatusSchema
>;

export function validateLeaveRequestListQuery(
  query: unknown,
): LeaveRequestListQueryDto {
  return parseZod(leaveRequestListQuerySchema, query, 'query');
}

export function validateCreateLeaveRequest(
  payload: unknown,
): CreateLeaveRequestDto {
  return parseZod(createLeaveRequestSchema, payload, 'body');
}

export function validateUpdateLeaveRequestStatus(
  payload: unknown,
): UpdateLeaveRequestStatusDto {
  return parseZod(updateLeaveRequestStatusSchema, payload, 'body');
}
