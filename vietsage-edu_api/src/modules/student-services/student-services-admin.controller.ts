import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { StudentServicesAdminService } from './student-services-admin.service';
import {
  validateCreateBusRoute,
  validateCreateMealMenu,
  validateCreateUniform,
  validateRegisterBusStudent,
  validateUpdateBusRoute,
  validateUpdateMealMenu,
  validateUpdateUniform,
  validateUpdateUniformOrderStatus,
} from './student-services.validation';

@Controller('api/v1/admin/bus')
export class AdminBusController {
  constructor(private readonly adminService: StudentServicesAdminService) {}

  @Get()
  @RequirePermission('student_services.bus.read')
  list(@Query('status') status?: string) {
    return this.adminService.listBusRoutes(status);
  }

  @Get(':id')
  @RequirePermission('student_services.bus.read')
  detail(@Param('id') id: string) {
    return this.adminService.getBusRouteDetail(id);
  }

  @Post()
  @RequirePermission('student_services.bus.manage')
  create(@Body() body: unknown) {
    return this.adminService.createBusRoute(validateCreateBusRoute(body));
  }

  @Patch(':id')
  @RequirePermission('student_services.bus.manage')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.adminService.updateBusRoute(id, validateUpdateBusRoute(body));
  }

  @Delete(':id')
  @RequirePermission('student_services.bus.manage')
  remove(@Param('id') id: string) {
    return this.adminService.deleteBusRoute(id);
  }

  @Post(':id/register')
  @RequirePermission('student_services.bus.manage')
  registerStudent(@Param('id') id: string, @Body() body: unknown) {
    return this.adminService.registerBusStudent(
      id,
      validateRegisterBusStudent(body),
    );
  }

  @Delete(':id/students/:student_id')
  @RequirePermission('student_services.bus.manage')
  cancelRegistration(
    @Param('id') id: string,
    @Param('student_id') studentId: string,
  ) {
    return this.adminService.cancelBusRegistration(id, studentId);
  }
}

@Controller('api/v1/admin/meals')
export class AdminMealsController {
  constructor(private readonly adminService: StudentServicesAdminService) {}

  @Get('menu')
  @RequirePermission('student_services.meals.read')
  listMenus() {
    return this.adminService.listCanteenMenus();
  }

  @Get('today')
  @RequirePermission('student_services.meals.read')
  todayMenu() {
    return this.adminService.getTodayMenu();
  }

  @Post('menu')
  @RequirePermission('student_services.meals.manage')
  createMenu(@Body() body: unknown) {
    return this.adminService.createCanteenMenu(validateCreateMealMenu(body));
  }

  @Patch('menu/:id')
  @RequirePermission('student_services.meals.manage')
  updateMenu(@Param('id') id: string, @Body() body: unknown) {
    return this.adminService.updateCanteenMenu(
      id,
      validateUpdateMealMenu(body),
    );
  }

  @Get('registrations')
  @RequirePermission('student_services.meals.read')
  registrations() {
    return this.adminService.listMealRegistrations();
  }
}

@Controller('api/v1/admin/uniforms')
export class AdminUniformsController {
  constructor(private readonly adminService: StudentServicesAdminService) {}

  @Get()
  @RequirePermission('student_services.uniforms.read')
  list() {
    return this.adminService.listUniformProducts();
  }

  @Get('orders')
  @RequirePermission('student_services.uniforms.read')
  listOrders() {
    return this.adminService.listUniformOrders();
  }

  @Get(':id')
  @RequirePermission('student_services.uniforms.read')
  detail(@Param('id') id: string) {
    return this.adminService.getUniformProduct(id);
  }

  @Post()
  @RequirePermission('student_services.uniforms.manage')
  create(@Body() body: unknown) {
    return this.adminService.createUniformProduct(validateCreateUniform(body));
  }

  @Patch(':id')
  @RequirePermission('student_services.uniforms.manage')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.adminService.updateUniformProduct(
      id,
      validateUpdateUniform(body),
    );
  }

  @Delete(':id')
  @RequirePermission('student_services.uniforms.manage')
  remove(@Param('id') id: string) {
    return this.adminService.deleteUniformProduct(id);
  }

  @Patch('orders/:order_code/status')
  @RequirePermission('student_services.uniforms.manage')
  updateOrderStatus(
    @Param('order_code') orderCode: string,
    @Body() body: unknown,
  ) {
    return this.adminService.updateUniformOrderStatus(
      orderCode,
      validateUpdateUniformOrderStatus(body),
    );
  }
}
