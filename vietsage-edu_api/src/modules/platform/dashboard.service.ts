import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { schoolScopeWhere } from '../../common/auth/tenant-scope';
import { ok } from '../../common/http/api-response';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(actor?: AuthenticatedUser) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const scope = schoolScopeWhere(actor);

    const [
      totalStudents,
      totalTeachers,
      totalClasses,
      totalDevices,
      onlineDevices,
      todayAttendanceRecords,
      todayDeviceEvents,
      pendingLeaveRequests,
      activeHomeworks,
      uniformOrdersAgg,
      tuitionAgg,
    ] = await Promise.all([
      this.prisma.student.count({ where: { ...scope, isActive: true } }),
      this.prisma.teacher.count({ where: { ...scope, status: 'ACTIVE' } }),
      this.prisma.schoolClass.count({ where: { ...scope, isActive: true } }),
      this.prisma.device.count({ where: scope }),
      this.prisma.device.count({
        where: { ...scope, status: 'ONLINE', isActive: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          createdAt: { gte: startOfToday },
          ...(actor?.schoolId ? { session: { schoolId: actor.schoolId } } : {}),
        },
        select: { status: true },
      }),
      this.prisma.deviceAttendanceEvent.count({
        where: { ...scope, occurredAt: { gte: startOfToday } },
      }),
      this.prisma.leaveRequest.count({
        where: { ...scope, status: 'PENDING' },
      }),
      this.prisma.homeworkAssignment.count({
        where: { ...scope, archivedAt: null },
      }),
      this.prisma.uniformOrder.aggregate({
        where: scope,
        _sum: { totalAmount: true },
      }),
      this.prisma.tuitionCharge.aggregate({
        where: { ...scope, isWaived: false },
        _sum: { amountDue: true, amountPaid: true },
      }),
    ]);

    const present = todayAttendanceRecords.filter(
      (r) => r.status === 'present',
    ).length;
    const late = todayAttendanceRecords.filter(
      (r) => r.status === 'late',
    ).length;
    const excused = todayAttendanceRecords.filter(
      (r) => r.status === 'excused',
    ).length;
    const absent = todayAttendanceRecords.filter(
      (r) => r.status === 'absent',
    ).length;
    const totalMarked = todayAttendanceRecords.length;
    const attendanceRate =
      totalMarked > 0
        ? Math.round(((present + late) / totalMarked) * 1000) / 10
        : 100;

    const amountDue = tuitionAgg._sum.amountDue ?? 0;
    const amountPaid = tuitionAgg._sum.amountPaid ?? 0;

    return ok({
      total_students: totalStudents,
      total_teachers: totalTeachers,
      total_classes: totalClasses,
      total_devices: totalDevices,
      online_devices: onlineDevices,
      attendance_today: {
        total_scans: todayDeviceEvents,
        total_marked: totalMarked,
        present,
        late,
        excused,
        absent,
        attendance_rate: attendanceRate,
      },
      pending_leave_requests: pendingLeaveRequests,
      active_homeworks: activeHomeworks,
      uniform_revenue: uniformOrdersAgg._sum.totalAmount ?? 0,
      tuition_summary: {
        total_amount_due: amountDue,
        total_amount_paid: amountPaid,
        total_outstanding: Math.max(amountDue - amountPaid, 0),
      },
      server_time: new Date().toISOString(),
    });
  }
}
