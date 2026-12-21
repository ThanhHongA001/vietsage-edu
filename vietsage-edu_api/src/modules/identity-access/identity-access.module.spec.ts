import { Test, TestingModule } from '@nestjs/testing';
import { IdentityAccessModule } from './identity-access.module';
import { AuthController } from './auth.controller';
import { AccountController } from './account.controller';

process.env.JWT_SECRET =
  process.env.JWT_SECRET ?? 'test-jwt-secret-at-least-32-characters';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://vietsage:vietsage_dev_password@localhost:5432/vietsage_edu?schema=public';

describe('IdentityAccessModule', () => {
  it('registers auth and account controllers', async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [IdentityAccessModule],
    }).compile();

    expect(module.get(AuthController)).toBeInstanceOf(AuthController);
    expect(module.get(AccountController)).toBeInstanceOf(AccountController);
  });
});
