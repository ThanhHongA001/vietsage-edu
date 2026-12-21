import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { LeaveRequest, Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { ok } from '../../../common/http/api-response';
import { PrismaService } from '../../../prisma/prisma.service';
import { AccessScopeResolver } from '../../identity-access/access-scope.resolver';
import { AuditService } from '../../identity-access/audit/audit.service';
import type {
  CreateLeaveRequestDto,
  LeaveRequestListQueryDto,
  UpdateLeaveRequestStatusDto,
} from './leave-requests.validation';

@Injectable()
export class LeaveRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accessScopeResolver?: AccessScopeResolver,
  ) {}

  async list(query: LeaveRequestListQueryDto, actor?: AuthenticatedUser) {
    const where: Prisma.LeaveRequestWhereInput = {};
    if (query.class_name && query.class_name !== 'ALL') {
      where.className = query.class_name;
    }
    if (query.student_id) {
      where.studentId = query.student_id;
    }
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }

    if (actor && this.accessScopeResolver) {
      const scope = await this.accessScopeResolver.resolve(actor.id);
      if (scope.type === 'student' || scope.type === 'self') {
        if (query.student_id && !scope.studentIds.includes(query.student_id)) {
          throw new ForbiddenException('Insufficient permissions');
        }
        where.studentId = { in: scope.studentIds };
      }
    }

    const items = await this.prisma.leaveRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return ok({
      items: items.map((item) => this.toDto(item)),
      total: items.length,
    });
  }

  async getById(id: string) {
    const item = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException('Leave request not found');
    }
    return ok(this.toDto(item));
  }

  async create(dto: CreateLeaveRequestDto, actor?: AuthenticatedUser) {
    let resolvedStudentId = dto.student_id ?? actor?.activeStudentId ?? null;
    if (actor && this.accessScopeResolver) {
      const scope = await this.accessScopeResolver.resolve(actor.id);
      if (scope.type === 'student' || scope.type === 'self') {
        if (
          resolvedStudentId &&
          !scope.studentIds.includes(resolvedStudentId)
        ) {
          throw new ForbiddenException('Insufficient permissions');
        }
        resolvedStudentId = resolvedStudentId ?? scope.studentIds[0] ?? null;
      }
    }

    const created = await this.prisma.leaveRequest.create({
      data: {
        studentId: resolvedStudentId,
        studentName: dto.student_name,
        className: dto.class_name,
        startDate: new Date(dto.start_date),
        endDate: new Date(dto.end_date),
        reason: dto.reason,
        phone: dto.phone,
        status: 'PENDING',
      },
    });

    if (actor?.id) {
      await this.audit.record({
        actorId: actor.id,
        action: 'academics.leave_request.create',
        boundedContext: 'Academics',
        resourceType: 'leave_request',
        resourceId: created.id,
        metadata: {
          student_name: created.studentName,
          class_name: created.className,
        },
      });
    }

    return ok(this.toDto(created));
  }

  async updateStatus(
    id: string,
    dto: UpdateLeaveRequestStatusDto,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.prisma.leaveRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Leave request not found');
    }

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: {
        status: dto.status,
        reviewNote: dto.review_note ?? existing.reviewNote,
        reviewedById: actor?.id ?? existing.reviewedById,
      },
    });

    if (actor?.id) {
      await this.audit.record({
        actorId: actor.id,
        action: 'academics.leave_request.update_status',
        boundedContext: 'Academics',
        resourceType: 'leave_request',
        resourceId: updated.id,
        metadata: { status: updated.status },
      });
    }

    return ok(this.toDto(updated));
  }

  private toDto(item: LeaveRequest) {
    return {
      id: item.id,
      student_id: item.studentId,
      student_name: item.studentName,
      class_name: item.className,
      start_date: item.startDate.toISOString().split('T')[0],
      end_date: item.endDate.toISOString().split('T')[0],
      reason: item.reason,
      phone: item.phone,
      status: item.status,
      review_note: item.reviewNote,
      reviewed_by_id: item.reviewedById,
      created_at: item.createdAt.toISOString(),
      updated_at: item.updatedAt.toISOString(),
    };
  }
}
