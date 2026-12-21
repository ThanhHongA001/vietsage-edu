import { z } from 'zod';
import { parseZod } from '../../common/validation/zod-validation';

const deviceListQuerySchema = z.object({
  status: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

const createDeviceSchema = z.object({
  device_code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  location: z.string().trim().nullable().optional(),
  ip_address: z.string().trim().nullable().optional(),
  status: z.enum(['ONLINE', 'OFFLINE', 'WARNING']).default('ONLINE'),
  is_active: z.boolean().default(true),
});

const updateDeviceSchema = createDeviceSchema.partial();

const hn212EventSchema = z
  .object({
    event_id: z.string().trim().min(1).optional(),
    eventId: z.string().trim().min(1).optional(),
    recordId: z.string().trim().min(1).optional(),
    id: z.string().trim().min(1).optional(),
    device_code: z.string().trim().min(1).optional(),
    deviceCode: z.string().trim().min(1).optional(),
    serialNumber: z.string().trim().min(1).optional(),
    occurred_at: z.string().trim().min(1).optional(),
    occurredAt: z.string().trim().min(1).optional(),
    timestamp: z.string().trim().min(1).optional(),
    time: z.string().trim().min(1).optional(),
    student_code: z.string().trim().min(1).optional(),
    studentCode: z.string().trim().min(1).optional(),
    user_code: z.string().trim().min(1).optional(),
    userCode: z.string().trim().min(1).optional(),
    user_id: z.string().trim().min(1).optional(),
    userId: z.string().trim().min(1).optional(),
    method: z.string().trim().optional(),
    direction: z.string().trim().optional(),
  })
  .passthrough();

const deviceEventQuerySchema = z.object({
  class_name: z.string().trim().optional(),
  device_code: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export type DeviceListQueryDto = z.infer<typeof deviceListQuerySchema>;
export type CreateDeviceDto = z.infer<typeof createDeviceSchema>;
export type UpdateDeviceDto = z.infer<typeof updateDeviceSchema>;
export type Hn212EventPayloadDto = z.infer<typeof hn212EventSchema>;
export type DeviceEventQueryDto = z.infer<typeof deviceEventQuerySchema>;

export function validateDeviceListQuery(query: unknown): DeviceListQueryDto {
  return parseZod(deviceListQuerySchema, query, 'query');
}

export function validateCreateDevice(payload: unknown): CreateDeviceDto {
  return parseZod(createDeviceSchema, payload, 'body');
}

export function validateUpdateDevice(payload: unknown): UpdateDeviceDto {
  return parseZod(updateDeviceSchema, payload, 'body');
}

export function validateHn212Event(payload: unknown): Hn212EventPayloadDto {
  return parseZod(hn212EventSchema, payload, 'body');
}

export function validateDeviceEventQuery(query: unknown): DeviceEventQueryDto {
  return parseZod(deviceEventQuerySchema, query, 'query');
}
