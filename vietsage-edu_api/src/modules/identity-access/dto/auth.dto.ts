export type LoginRequestDto = {
  username: string;
  password: string;
  device_id?: string | null;
  fcm_token?: string | null;
};

export type RefreshTokenRequestDto = {
  refresh_token: string;
};

export type LogoutRequestDto = {
  device_id?: string | null;
};

export type AccountRole =
  'super_admin' | 'admin' | 'teacher' | 'parent' | (string & {});

export type AuthAccountDto = {
  id: string;
  username: string;
  email?: string | null;
  phone?: string | null;
  display_name: string;
  full_name?: string;
  role: AccountRole;
  school_id?: string | null;
  school_code?: string | null;
  school_name?: string | null;
  permissions: string[];
  active_student_id?: string | null;
};

export type LoginResponseDto = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  account: AuthAccountDto;
};

export type RefreshTokenResponseDto = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

export type LogoutResponseDto = {
  logged_out: true;
};
