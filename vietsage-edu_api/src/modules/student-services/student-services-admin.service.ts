import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  BusRoute,
  CanteenMenu,
  Prisma,
  UniformProduct,
} from '@prisma/client';
import { ok } from '../../common/http/api-response';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CreateBusRouteDto,
  CreateMealMenuDto,
  CreateUniformDto,
  RegisterBusStudentDto,
  UpdateBusRouteDto,
  UpdateMealMenuDto,
  UpdateUniformDto,
  UpdateUniformOrderStatusDto,
} from './student-services.validation';

@Injectable()
export class StudentServicesAdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ==================== BUS ROUTES ====================
  async listBusRoutes(status?: string) {
    const where: Prisma.BusRouteWhereInput = {};
    if (status && status !== 'ALL') where.status = status;

    const [routes, assignments] = await Promise.all([
      this.prisma.busRoute.findMany({ where, orderBy: { routeCode: 'asc' } }),
      this.prisma.busRouteInfo.findMany(),
    ]);

    const items = routes.map((route) => {
      const count = assignments.filter(
        (a) => a.routeId === route.id || a.routeId === route.routeCode,
      ).length;
      return this.toBusRouteDto(route, count);
    });

    return ok({ items, total: items.length });
  }

  async getBusRouteDetail(id: string) {
    const route = await this.prisma.busRoute.findFirst({
      where: { OR: [{ id }, { routeCode: id }] },
    });
    if (!route) throw new NotFoundException('Bus route not found');

    const registrations = await this.prisma.busRouteInfo.findMany({
      where: { OR: [{ routeId: route.id }, { routeId: route.routeCode }] },
    });

    const studentIds = registrations.map((r) => r.studentId);
    const students = studentIds.length
      ? await this.prisma.student.findMany({
          where: { id: { in: studentIds } },
          select: { id: true, code: true, fullName: true, className: true },
        })
      : [];
    const studentMap = new Map(students.map((s) => [s.id, s]));

    return ok({
      ...this.toBusRouteDto(route, registrations.length),
      students: registrations.map((r) => {
        const s = studentMap.get(r.studentId);
        return {
          id: r.id,
          student_id: r.studentId,
          student_code: s?.code ?? null,
          student_name: s?.fullName ?? null,
          class_name: s?.className ?? null,
          pickup_point: r.pickupPoint,
          pickup_time: r.pickupTime,
        };
      }),
    });
  }

  async createBusRoute(dto: CreateBusRouteDto) {
    const existing = await this.prisma.busRoute.findUnique({
      where: { routeCode: dto.route_code },
    });
    if (existing) throw new ConflictException('Route code already exists');

    const created = await this.prisma.busRoute.create({
      data: {
        routeCode: dto.route_code,
        name: dto.name,
        plateNumber: dto.plate_number,
        driverName: dto.driver_name,
        driverPhone: dto.driver_phone,
        capacity: dto.capacity,
        stopsJson: dto.stops,
        status: dto.status,
      },
    });
    return ok(this.toBusRouteDto(created, 0));
  }

  async updateBusRoute(id: string, dto: UpdateBusRouteDto) {
    const existing = await this.prisma.busRoute.findFirst({
      where: { OR: [{ id }, { routeCode: id }] },
    });
    if (!existing) throw new NotFoundException('Bus route not found');

    const updated = await this.prisma.busRoute.update({
      where: { id: existing.id },
      data: {
        ...(dto.route_code !== undefined ? { routeCode: dto.route_code } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.plate_number !== undefined
          ? { plateNumber: dto.plate_number }
          : {}),
        ...(dto.driver_name !== undefined
          ? { driverName: dto.driver_name }
          : {}),
        ...(dto.driver_phone !== undefined
          ? { driverPhone: dto.driver_phone }
          : {}),
        ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        ...(dto.stops !== undefined ? { stopsJson: dto.stops } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
    const count = await this.prisma.busRouteInfo.count({
      where: { OR: [{ routeId: updated.id }, { routeId: updated.routeCode }] },
    });
    return ok(this.toBusRouteDto(updated, count));
  }

  async deleteBusRoute(id: string) {
    const existing = await this.prisma.busRoute.findFirst({
      where: { OR: [{ id }, { routeCode: id }] },
    });
    if (!existing) throw new NotFoundException('Bus route not found');

    await this.prisma.busRoute.delete({ where: { id: existing.id } });
    return ok({ deleted: true, id: existing.id });
  }

  async registerBusStudent(routeId: string, dto: RegisterBusStudentDto) {
    const route = await this.prisma.busRoute.findFirst({
      where: { OR: [{ id: routeId }, { routeCode: routeId }] },
    });
    if (!route) throw new NotFoundException('Bus route not found');

    const student = await this.prisma.student.findFirst({
      where: { OR: [{ id: dto.student_id }, { code: dto.student_id }] },
    });
    if (!student) throw new NotFoundException('Student not found');

    const currentCount = await this.prisma.busRouteInfo.count({
      where: { OR: [{ routeId: route.id }, { routeId: route.routeCode }] },
    });
    if (currentCount >= route.capacity) {
      throw new BadRequestException('Bus route has reached capacity');
    }

    const saved = await this.prisma.busRouteInfo.upsert({
      where: {
        studentId_routeId: { studentId: student.id, routeId: route.id },
      },
      create: {
        studentId: student.id,
        routeId: route.id,
        routeName: route.name,
        pickupPoint: dto.pickup_point,
        pickupTime: dto.pickup_time ?? '06:45',
        driverName: route.driverName,
        driverPhone: route.driverPhone,
        busPlate: route.plateNumber,
      },
      update: {
        routeName: route.name,
        pickupPoint: dto.pickup_point,
        pickupTime: dto.pickup_time ?? '06:45',
        driverName: route.driverName,
        driverPhone: route.driverPhone,
        busPlate: route.plateNumber,
      },
    });

    return ok({
      id: saved.id,
      student_id: saved.studentId,
      route_id: saved.routeId,
      route_name: saved.routeName,
      pickup_point: saved.pickupPoint,
      pickup_time: saved.pickupTime,
    });
  }

  async cancelBusRegistration(routeId: string, studentId: string) {
    const route = await this.prisma.busRoute.findFirst({
      where: { OR: [{ id: routeId }, { routeCode: routeId }] },
    });
    const targetRouteIds = route ? [route.id, route.routeCode] : [routeId];
    await this.prisma.busRouteInfo.deleteMany({
      where: { studentId, routeId: { in: targetRouteIds } },
    });
    return ok({ cancelled: true });
  }

  // ==================== CANTEEN MENUS ====================
  async listCanteenMenus() {
    const menus = await this.prisma.canteenMenu.findMany({
      orderBy: { dayId: 'asc' },
    });
    return ok({
      items: menus.map((m) => this.toMealMenuDto(m)),
      total: menus.length,
    });
  }

  async getTodayMenu() {
    const menus = await this.prisma.canteenMenu.findMany({
      orderBy: { dayId: 'asc' },
    });
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayMenu =
      menus.find((m) => m.date === todayStr) ?? menus[0] ?? null;
    return ok(todayMenu ? this.toMealMenuDto(todayMenu) : null);
  }

  async createCanteenMenu(dto: CreateMealMenuDto) {
    const existing = await this.prisma.canteenMenu.findUnique({
      where: { dayId: dto.day_id },
    });
    if (existing) throw new ConflictException('Meal day_id already exists');

    const created = await this.prisma.canteenMenu.create({
      data: {
        dayId: dto.day_id,
        date: dto.date,
        dayOfWeek: dto.day_of_week,
        mainDish: dto.main_dish,
        sideDish: dto.side_dish,
        soup: dto.soup,
        dessert: dto.dessert,
        nutritionKcal: dto.nutrition_kcal,
        specialNote: dto.special_note ?? null,
        itemsJson: dto.items as Prisma.InputJsonValue | undefined,
      },
    });
    return ok(this.toMealMenuDto(created));
  }

  async updateCanteenMenu(id: string, dto: UpdateMealMenuDto) {
    const existing = await this.prisma.canteenMenu.findFirst({
      where: { OR: [{ id }, { dayId: id }] },
    });
    if (!existing) throw new NotFoundException('Meal menu not found');

    const updated = await this.prisma.canteenMenu.update({
      where: { id: existing.id },
      data: {
        ...(dto.date !== undefined ? { date: dto.date } : {}),
        ...(dto.day_of_week !== undefined
          ? { dayOfWeek: dto.day_of_week }
          : {}),
        ...(dto.main_dish !== undefined ? { mainDish: dto.main_dish } : {}),
        ...(dto.side_dish !== undefined ? { sideDish: dto.side_dish } : {}),
        ...(dto.soup !== undefined ? { soup: dto.soup } : {}),
        ...(dto.dessert !== undefined ? { dessert: dto.dessert } : {}),
        ...(dto.nutrition_kcal !== undefined
          ? { nutritionKcal: dto.nutrition_kcal }
          : {}),
        ...(dto.special_note !== undefined
          ? { specialNote: dto.special_note }
          : {}),
        ...(dto.items !== undefined
          ? { itemsJson: dto.items as Prisma.InputJsonValue }
          : {}),
      },
    });
    return ok(this.toMealMenuDto(updated));
  }

  async listMealRegistrations() {
    const regs = await this.prisma.mealRegistration.findMany({
      orderBy: { date: 'desc' },
      take: 100,
    });
    return ok({
      items: regs.map((r) => ({
        id: r.id,
        student_id: r.studentId,
        date: r.date.toISOString().slice(0, 10),
        breakfast: r.breakfast,
        lunch: r.lunch,
        snack: r.snack,
        status: r.status,
      })),
      total: regs.length,
    });
  }

  // ==================== UNIFORMS ====================
  async listUniformProducts() {
    const items = await this.prisma.uniformProduct.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return ok({
      items: items.map((u) => this.toUniformDto(u)),
      total: items.length,
    });
  }

  async getUniformProduct(id: string) {
    const item = await this.prisma.uniformProduct.findFirst({
      where: { OR: [{ id }, { code: id }] },
    });
    if (!item) throw new NotFoundException('Uniform product not found');
    return ok(this.toUniformDto(item));
  }

  async createUniformProduct(dto: CreateUniformDto) {
    const created = await this.prisma.uniformProduct.create({
      data: {
        code: dto.code ?? `UNI-${Date.now().toString().slice(-5)}`,
        name: dto.name,
        category: dto.category,
        gradeGroup: dto.grade_group ?? null,
        description: dto.description ?? null,
        price: dto.price,
        stock: dto.stock,
        sizesJson: dto.sizes,
        imageUrl: dto.image_url ?? null,
      },
    });
    return ok(this.toUniformDto(created));
  }

  async updateUniformProduct(id: string, dto: UpdateUniformDto) {
    const existing = await this.prisma.uniformProduct.findFirst({
      where: { OR: [{ id }, { code: id }] },
    });
    if (!existing) throw new NotFoundException('Uniform product not found');

    const updated = await this.prisma.uniformProduct.update({
      where: { id: existing.id },
      data: {
        ...(dto.code !== undefined ? { code: dto.code } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.grade_group !== undefined
          ? { gradeGroup: dto.grade_group }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.price !== undefined ? { price: dto.price } : {}),
        ...(dto.stock !== undefined ? { stock: dto.stock } : {}),
        ...(dto.sizes !== undefined ? { sizesJson: dto.sizes } : {}),
        ...(dto.image_url !== undefined ? { imageUrl: dto.image_url } : {}),
      },
    });
    return ok(this.toUniformDto(updated));
  }

  async deleteUniformProduct(id: string) {
    const existing = await this.prisma.uniformProduct.findFirst({
      where: { OR: [{ id }, { code: id }] },
    });
    if (!existing) throw new NotFoundException('Uniform product not found');
    await this.prisma.uniformProduct.delete({ where: { id: existing.id } });
    return ok({ deleted: true, id: existing.id });
  }

  async listUniformOrders() {
    const orders = await this.prisma.uniformOrder.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return ok({
      items: orders.map((o) => ({
        id: o.id,
        order_code: o.orderCode ?? o.id.slice(0, 8).toUpperCase(),
        student_id: o.studentId,
        student_name: o.studentName,
        student_class: o.studentClass,
        items: o.itemsJson,
        total_amount: o.totalAmount,
        status: o.status,
        note: o.note,
        created_at: o.createdAt.toISOString(),
      })),
      total: orders.length,
    });
  }

  async updateUniformOrderStatus(
    orderCodeOrId: string,
    dto: UpdateUniformOrderStatusDto,
  ) {
    const existing = await this.prisma.uniformOrder.findFirst({
      where: { OR: [{ id: orderCodeOrId }, { orderCode: orderCodeOrId }] },
    });
    if (!existing) throw new NotFoundException('Uniform order not found');

    const updated = await this.prisma.uniformOrder.update({
      where: { id: existing.id },
      data: { status: dto.status },
    });
    return ok({
      id: updated.id,
      order_code: updated.orderCode,
      status: updated.status,
    });
  }

  private toBusRouteDto(r: BusRoute, registeredCount: number) {
    return {
      id: r.id,
      route_code: r.routeCode,
      name: r.name,
      plate_number: r.plateNumber,
      driver_name: r.driverName,
      driver_phone: r.driverPhone,
      capacity: r.capacity,
      registered_count: registeredCount,
      available_seats: Math.max(r.capacity - registeredCount, 0),
      stops: Array.isArray(r.stopsJson) ? r.stopsJson : [],
      status: r.status,
      created_at: r.createdAt.toISOString(),
      updated_at: r.updatedAt.toISOString(),
    };
  }

  private toMealMenuDto(m: CanteenMenu) {
    return {
      id: m.id,
      day_id: m.dayId,
      date: m.date,
      day_of_week: m.dayOfWeek,
      main_dish: m.mainDish,
      side_dish: m.sideDish,
      soup: m.soup,
      dessert: m.dessert,
      nutrition_kcal: m.nutritionKcal,
      special_note: m.specialNote,
      items: m.itemsJson,
    };
  }

  private toUniformDto(u: UniformProduct) {
    return {
      id: u.id,
      code: u.code,
      name: u.name,
      category: u.category,
      grade_group: u.gradeGroup,
      description: u.description,
      price: u.price,
      stock: u.stock,
      in_stock: u.stock,
      sizes: Array.isArray(u.sizesJson) ? u.sizesJson : [],
      image_url: u.imageUrl,
      created_at: u.createdAt.toISOString(),
    };
  }
}
