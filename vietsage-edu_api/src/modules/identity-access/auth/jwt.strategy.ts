import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuthConfigService } from '../config/auth-config.service';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { isPermissionKey } from '../permissions/permission.registry';

type JwtPayload = {
  sub: string;
  username: string;
  role: AuthenticatedUser['role'];
  school_id?: string | null;
  active_student_id?: string | null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    authConfig: AuthConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: authConfig.jwtSecret,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const account = await this.prisma.account.findFirst({
      where: {
        id: payload.sub,
        isActive: true,
      },
      include: {
        permissions: {
          select: {
            permissionKey: true,
          },
        },
        school: {
          select: {
            id: true,
            isActive: true,
          },
        },
      },
    });

    if (!account) {
      throw new UnauthorizedException('Invalid token subject');
    }

    if (account.school && account.school.isActive === false) {
      throw new UnauthorizedException('School account is currently suspended');
    }

    return {
      id: account.id,
      username: account.username,
      role: account.role,
      schoolId: account.schoolId ?? payload.school_id ?? null,
      activeStudentId: payload.active_student_id ?? null,
      permissions: account.permissions
        .map((item) => item.permissionKey)
        .filter(isPermissionKey),
    };
  }
}
