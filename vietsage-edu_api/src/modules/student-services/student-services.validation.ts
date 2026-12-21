import { z } from 'zod';
import { parseZod } from '../../common/validation/zod-validation';

const busStopSchema = z.object({
  name: z.string().trim().min(1),
  time: z.string().trim().min(1),
  address: z.string().trim().optional(),
});

const createBusRouteSchema = z.object({
  route_code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  plate_number: z.string().trim().min(1).max(40),
  driver_name: z.string().trim().min(1).max(120),
  driver_phone: z.string().trim().min(6).max(30),
  capacity: z.coerce.number().int().min(1).max(200).default(30),
  stops: z.array(busStopSchema).default([]),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

const updateBusRouteSchema = createBusRouteSchema.partial();

const registerBusStudentSchema = z.object({
  student_id: z.string().trim().min(1),
  pickup_point: z.string().trim().min(1).max(200),
  pickup_time: z.string().trim().max(40).optional(),
});

const createMealMenuSchema = z.object({
  day_id: z.string().trim().min(1).max(40),
  date: z.string().trim().min(1).max(40),
  day_of_week: z.string().trim().min(1).max(40),
  main_dish: z.string().trim().min(1).max(200),
  side_dish: z.string().trim().min(1).max(200),
  soup: z.string().trim().min(1).max(200),
  dessert: z.string().trim().min(1).max(200),
  nutrition_kcal: z.coerce.number().int().min(0).max(5000).default(700),
  special_note: z.string().trim().max(500).nullable().optional(),
  items: z.any().optional(),
});

const updateMealMenuSchema = createMealMenuSchema.partial();

const createUniformSchema = z.object({
  code: z.string().trim().min(1).max(40).optional(),
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(100),
  grade_group: z.string().trim().max(60).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.coerce.number().int().min(0),
  stock: z.coerce.number().int().min(0).default(0),
  sizes: z.array(z.string().trim().min(1)).default(['S', 'M', 'L', 'XL']),
  image_url: z.string().trim().nullable().optional(),
});

const updateUniformSchema = createUniformSchema.partial();

const updateUniformOrderStatusSchema = z.object({
  status: z.string().trim().min(1).max(80),
});

export type CreateBusRouteDto = z.infer<typeof createBusRouteSchema>;
export type UpdateBusRouteDto = z.infer<typeof updateBusRouteSchema>;
export type RegisterBusStudentDto = z.infer<typeof registerBusStudentSchema>;
export type CreateMealMenuDto = z.infer<typeof createMealMenuSchema>;
export type UpdateMealMenuDto = z.infer<typeof updateMealMenuSchema>;
export type CreateUniformDto = z.infer<typeof createUniformSchema>;
export type UpdateUniformDto = z.infer<typeof updateUniformSchema>;
export type UpdateUniformOrderStatusDto = z.infer<
  typeof updateUniformOrderStatusSchema
>;

export function validateCreateBusRoute(payload: unknown): CreateBusRouteDto {
  return parseZod(createBusRouteSchema, payload);
}
export function validateUpdateBusRoute(payload: unknown): UpdateBusRouteDto {
  return parseZod(updateBusRouteSchema, payload);
}
export function validateRegisterBusStudent(
  payload: unknown,
): RegisterBusStudentDto {
  return parseZod(registerBusStudentSchema, payload);
}
export function validateCreateMealMenu(payload: unknown): CreateMealMenuDto {
  return parseZod(createMealMenuSchema, payload);
}
export function validateUpdateMealMenu(payload: unknown): UpdateMealMenuDto {
  return parseZod(updateMealMenuSchema, payload);
}
export function validateCreateUniform(payload: unknown): CreateUniformDto {
  return parseZod(createUniformSchema, payload);
}
export function validateUpdateUniform(payload: unknown): UpdateUniformDto {
  return parseZod(updateUniformSchema, payload);
}
export function validateUpdateUniformOrderStatus(
  payload: unknown,
): UpdateUniformOrderStatusDto {
  return parseZod(updateUniformOrderStatusSchema, payload);
}
