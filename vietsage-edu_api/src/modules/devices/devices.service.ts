import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Device, Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import {
  assertSameSchool,
  getActorSchoolId,
  schoolScopeWhere,
} from '../../common/auth/tenant-scope';
import { ok } from '../../common/http/api-response';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../identity-access/audit/audit.service';
import type {
  CreateDeviceDto,
  DeviceListQueryDto,
  UpdateDeviceDto,
} from './devices.validation';

@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: DeviceListQueryDto, actor?: AuthenticatedUser) {
    const where: Prisma.DeviceWhereInput = { ...schoolScopeWhere(actor) };
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { deviceCode: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const items = await this.prisma.device.findMany({
      where,
      orderBy: { deviceCode: 'asc' },
    });

    return ok({
      items: items.map((d) => this.toDto(d)),
      total: items.length,
    });
  }

  async getById(id: string, actor?: AuthenticatedUser) {
    const device = await this.prisma.device.findFirst({
      where: { OR: [{ id }, { deviceCode: id }] },
    });
    if (!device) {
      throw new NotFoundException('Device not found');
    }
    assertSameSchool(actor, device.schoolId, 'thiết bị');
    return ok(this.toDto(device));
  }

  async create(dto: CreateDeviceDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.device.findUnique({
      where: { deviceCode: dto.device_code },
    });
    if (existing) {
      throw new ConflictException('Device code already exists');
    }

    const actorSchoolId = getActorSchoolId(actor);
    const created = await this.prisma.device.create({
      data: {
        ...(actorSchoolId ? { schoolId: actorSchoolId } : {}),
        deviceCode: dto.device_code,
        name: dto.name,
        location: dto.location ?? null,
        ipAddress: dto.ip_address ?? null,
        status: dto.status,
        isActive: dto.is_active,
      },
    });

    await this.recordAudit(actor?.id, 'devices.create', created.id, {
      device_code: created.deviceCode,
    });
    return ok(this.toDto(created));
  }

  async update(id: string, dto: UpdateDeviceDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.device.findFirst({
      where: { OR: [{ id }, { deviceCode: id }] },
    });
    if (!existing) {
      throw new NotFoundException('Device not found');
    }
    assertSameSchool(actor, existing.schoolId, 'thiết bị');

    const updated = await this.prisma.device.update({
      where: { id: existing.id },
      data: {
        ...(dto.device_code !== undefined
          ? { deviceCode: dto.device_code }
          : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.location !== undefined ? { location: dto.location } : {}),
        ...(dto.ip_address !== undefined ? { ipAddress: dto.ip_address } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.is_active !== undefined ? { isActive: dto.is_active } : {}),
      },
    });

    await this.recordAudit(actor?.id, 'devices.update', updated.id, {
      device_code: updated.deviceCode,
    });
    return ok(this.toDto(updated));
  }

  async remove(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.device.findFirst({
      where: { OR: [{ id }, { deviceCode: id }] },
    });
    if (!existing) {
      throw new NotFoundException('Device not found');
    }
    assertSameSchool(actor, existing.schoolId, 'thiết bị');

    await this.prisma.device.delete({ where: { id: existing.id } });
    await this.recordAudit(actor?.id, 'devices.delete', existing.id, {
      device_code: existing.deviceCode,
    });
    return ok({ deleted: true, id: existing.id });
  }

  async ping(deviceCode: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.device.findUnique({
      where: { deviceCode },
    });
    if (!existing) {
      throw new NotFoundException('Device not found');
    }
    assertSameSchool(actor, existing.schoolId, 'thiết bị');

    const updated = await this.prisma.device.update({
      where: { id: existing.id },
      data: {
        status: 'ONLINE',
        lastSeenAt: new Date(),
      },
    });
    return ok(this.toDto(updated));
  }

  private toDto(d: Device) {
    return {
      id: d.id,
      device_code: d.deviceCode,
      name: d.name,
      location: d.location,
      ip_address: d.ipAddress,
      status: d.status,
      is_active: d.isActive,
      last_seen_at: d.lastSeenAt ? d.lastSeenAt.toISOString() : null,
      total_scans_today: d.totalScansToday,
      created_at: d.createdAt.toISOString(),
      updated_at: d.updatedAt.toISOString(),
    };
  }

  private async recordAudit(
    actorId: string | undefined,
    action: string,
    resourceId: string,
    metadata?: Record<string, unknown>,
  ) {
    if (!actorId) return;
    await this.audit.record({
      actorId,
      action,
      boundedContext: 'Academics',
      resourceType: 'device',
      resourceId,
      metadata: metadata as Prisma.InputJsonValue | undefined,
    });
  }
}
