import { z } from 'zod';
import { parseZod } from '../../common/validation/zod-validation';
import type { ChangePasswordRequestDto } from './dto/account.dto';
import type {
  LoginRequestDto,
  LogoutRequestDto,
  RefreshTokenRequestDto,
} from './dto/auth.dto';

const optionalNullableString = z.string().trim().min(1).nullable().optional();

const loginSchema = z
  .object({
    username: z.string().trim().min(1).optional(),
    email: z.string().trim().min(1).optional(),
    phone: z.string().trim().min(1).optional(),
    identifier: z.string().trim().min(1).optional(),
    password: z.string().min(1),
    device_id: optionalNullableString,
    fcm_token: optionalNullableString,
  })
  .superRefine((data, ctx) => {
    const resolved =
      data.username || data.identifier || data.email || data.phone;
    if (!resolved) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['username'],
        message: 'username, email, phone, or identifier is required',
      });
    }
  })
  .transform((data) => ({
    username: (data.username || data.identifier || data.email || data.phone)!,
    password: data.password,
    device_id: data.device_id,
    fcm_token: data.fcm_token,
  }));

const refreshTokenSchema = z.object({
  refresh_token: z.string().min(1),
});

const logoutSchema = z.object({
  device_id: optionalNullableString,
});

const changePasswordSchema = z
  .object({
    old_password: z.string().min(1),
    new_password: z.string().min(8),
    confirm_password: z.string().min(8),
  })
  .refine((payload) => payload.new_password === payload.confirm_password, {
    message: 'Password confirmation does not match',
    path: ['confirm_password'],
  });

export function validateLogin(payload: unknown): LoginRequestDto {
  return parseZod(loginSchema, payload);
}

export function validateRefreshToken(payload: unknown): RefreshTokenRequestDto {
  return parseZod(refreshTokenSchema, payload);
}

export function validateLogout(payload: unknown): LogoutRequestDto {
  return parseZod(logoutSchema, payload);
}

export function validateChangePassword(
  payload: unknown,
): ChangePasswordRequestDto {
  return parseZod(changePasswordSchema, payload);
}
