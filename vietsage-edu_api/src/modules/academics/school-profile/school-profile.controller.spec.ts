import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { SchoolProfileController } from './school-profile.controller';
import { SchoolProfileService } from './school-profile.service';

describe('SchoolProfileController', () => {
  let controller: SchoolProfileController;
  let service: {
    getProfile: jest.Mock;
    updateProfile: jest.Mock;
  };

  const mockActor: AuthenticatedUser = {
    id: 'usr-admin',
    username: 'principal_test',
    role: 'school_principal',
    permissions: ['school.profile.read', 'school.profile.manage'],
  };

  beforeEach(async () => {
    service = {
      getProfile: jest.fn().mockResolvedValue({ success: true, data: {} }),
      updateProfile: jest.fn().mockResolvedValue({ success: true, data: {} }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SchoolProfileController],
      providers: [{ provide: SchoolProfileService, useValue: service }],
    }).compile();

    controller = module.get<SchoolProfileController>(SchoolProfileController);
  });

  it('delegates getProfile to service', async () => {
    await controller.getProfile(mockActor);
    expect(service.getProfile).toHaveBeenCalledWith(mockActor);
  });

  it('delegates updateProfile to service', async () => {
    const dto = { phone: '024 3568 2603' };
    await controller.updateProfile(dto, mockActor);
    expect(service.updateProfile).toHaveBeenCalledWith(dto, mockActor);
  });
});
