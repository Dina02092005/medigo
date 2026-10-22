import { UnauthorizedException } from '@nestjs/common';
import { PartnerMessagingService } from './partner-messaging.service';

describe('partner phone verification', () => {
  const phone = '+919876543210';

  it('consumes a valid one-time verification token', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'verification-1' }]) };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ phone, purpose: 'PUBLIC_REGISTRATION' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumePhoneVerification('signed-token', phone, 'PUBLIC_REGISTRATION')).resolves.toBeUndefined();
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects tokens issued for a different phone or registration path', async () => {
    const db = { $queryRaw: jest.fn() };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ phone: '+919000000000', purpose: 'ADMIN_PROFILE' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumePhoneVerification('signed-token', phone, 'PUBLIC_REGISTRATION')).rejects.toThrow(
      'The phone verification does not match this registration',
    );
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('rejects expired, replayed, or unknown verification tokens', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ phone, purpose: 'PUBLIC_REGISTRATION' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumePhoneVerification('used-token', phone, 'PUBLIC_REGISTRATION')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects invalid or expired signed verification tokens', async () => {
    const db = { $queryRaw: jest.fn() };
    const jwt = { verifyAsync: jest.fn().mockRejectedValue(new Error('expired')) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumePhoneVerification('expired-token', phone, 'PUBLIC_REGISTRATION')).rejects.toThrow(
      'Verify this phone number with a new OTP before continuing',
    );
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
});
