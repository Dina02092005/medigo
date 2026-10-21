import { UnauthorizedException } from '@nestjs/common';
import { JwtGuard } from './auth';

const context = () => ({
  getHandler: () => ({}),
  getClass: () => ({}),
  switchToHttp: () => ({ getRequest: () => ({ headers: { authorization: 'Bearer token' } }) }),
}) as any;

describe('JWT session authorization', () => {
  const reflector = { getAllAndOverride: () => false } as any;

  it('rejects accounts that have been deactivated after login', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { user: { findUnique: async () => ({ active: false, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: true } }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a delivery token after its partner is deactivated or unlinked', async () => {
    const jwt = { verifyAsync: async () => ({ sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' }) } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: false } }) } } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('accepts an active delivery account and attaches verified claims', async () => {
    const claims = { sub: 'user-1', role: 'DELIVERY', deliveryPartnerId: 'partner-1' };
    const jwt = { verifyAsync: async () => claims } as any;
    const db = { user: { findUnique: async () => ({ active: true, role: 'DELIVERY', deliveryPartnerId: 'partner-1', deliveryPartner: { active: true } }) } } as any;
    const req = { headers: { authorization: 'Bearer token' } };
    const ctx = { ...context(), switchToHttp: () => ({ getRequest: () => req }) } as any;
    const guard = new JwtGuard(jwt, reflector, db);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req).toHaveProperty('user', claims);
  });
});
