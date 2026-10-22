import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, PrismaClient } from '@prisma/client';
import * as nodemailer from 'nodemailer';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from './prisma.service';

export type VerificationPurpose = 'PUBLIC_REGISTRATION' | 'ADMIN_PROFILE';

type MessageResult = {
  sms: 'sent' | 'failed';
  email: 'sent' | 'failed';
  errors?: string[];
};

@Injectable()
export class PartnerMessagingService {
  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async sendPhoneOtp(phone: string) {
    const query = new URLSearchParams({
      template_id: this.required('MSG91_OTP_TEMPLATE_ID'),
      mobile: phone.replace(/\D/g, ''),
      otp_length: '6',
      otp_expiry: '5',
    });
    await this.msg91(`/api/v5/otp?${query.toString()}`);
  }

  async verifyPhoneOtp(phone: string, otp: string, purpose: VerificationPurpose) {
    const query = new URLSearchParams({
      otp,
      mobile: phone.replace(/\D/g, ''),
    });
    const response = await this.msg91(`/api/v5/otp/verify?${query.toString()}`);
    if (response.type !== 'success') {
      throw new UnauthorizedException('The OTP is invalid or has expired');
    }

    const token = await this.jwt.signAsync(
      { purpose, phone },
      { expiresIn: '10m', jwtid: randomUUID() },
    );
    await this.db.$executeRaw(Prisma.sql`
      DELETE FROM "PhoneVerification"
      WHERE "expiresAt" < NOW() - INTERVAL '1 day'
        OR ("usedAt" IS NOT NULL AND "usedAt" < NOW() - INTERVAL '1 day')
    `);
    await this.db.$executeRaw(Prisma.sql`
      INSERT INTO "PhoneVerification" ("id", "phone", "purpose", "tokenHash", "expiresAt")
      VALUES (${randomUUID()}, ${phone}, ${purpose}, ${createHash('sha256').update(token).digest('hex')}, NOW() + INTERVAL '10 minutes')
    `);
    return token;
  }

  async consumePhoneVerification(
    token: string,
    phone: string,
    purpose: VerificationPurpose,
    db: PrismaClient | Prisma.TransactionClient = this.db,
  ) {
    let claims: { purpose?: string; phone?: string };
    try {
      claims = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Verify this phone number with a new OTP before continuing');
    }
    if (claims.purpose !== purpose || claims.phone !== phone) {
      throw new UnauthorizedException('The phone verification does not match this registration');
    }

    const rows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH consumed AS (
        UPDATE "PhoneVerification"
        SET "usedAt" = NOW()
        WHERE "phone" = ${phone}
          AND "purpose" = ${purpose}
          AND "tokenHash" = ${createHash('sha256').update(token).digest('hex')}
          AND "usedAt" IS NULL
          AND "expiresAt" > NOW()
        RETURNING "id"
      )
      SELECT "id" FROM consumed
    `);
    if (!rows.length) {
      throw new UnauthorizedException('This phone verification has expired or was already used');
    }
  }

  async sendRegistrationApproved(input: {
    name: string;
    role: 'PHARMACY' | 'DELIVERY';
    phone: string;
    email: string;
  }): Promise<MessageResult> {
    const results = await Promise.allSettled([
      this.sendApprovalSms(input),
      this.sendApprovalEmail(input),
    ]);
    const errors: string[] = [];
    if (results[0].status === 'rejected') errors.push('SMS delivery failed; check MSG91 configuration and delivery status.');
    if (results[1].status === 'rejected') errors.push('Email delivery failed; check SMTP configuration and delivery status.');
    return {
      sms: results[0].status === 'fulfilled' ? 'sent' : 'failed',
      email: results[1].status === 'fulfilled' ? 'sent' : 'failed',
      ...(errors.length ? { errors } : {}),
    };
  }

  private async sendApprovalSms(input: { name: string; role: string; phone: string }) {
    await this.msg91('/api/v5/flow/', {
      template_id: this.required('MSG91_FLOW_TEMPLATE_ID'),
      sender: this.required('MSG91_SENDER_ID'),
      recipients: [{
        mobiles: input.phone.replace(/\D/g, ''),
        var1: input.name,
        var2: input.role === 'PHARMACY' ? 'pharmacy' : 'delivery partner',
        var3: process.env.PUBLIC_BASE_URL || '',
      }],
    });
  }

  private async sendApprovalEmail(input: { name: string; role: string; email: string }) {
    const transporter = nodemailer.createTransport({
      host: this.required('SMTP_HOST'),
      port: Number(this.required('SMTP_PORT')),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: this.required('SMTP_USER'),
        pass: this.required('SMTP_PASSWORD'),
      },
    });
    const role = input.role === 'PHARMACY' ? 'pharmacy' : 'delivery partner';
    const portalUrl = process.env.PUBLIC_BASE_URL || '';
    await transporter.sendMail({
      from: this.required('SMTP_FROM'),
      to: input.email,
      subject: 'Your MediGo registration is approved',
      text: `Hello ${input.name},\n\nYour MediGo ${role} registration has been approved. You can now sign in${portalUrl ? ` at ${portalUrl}` : ''}.\n\nMediGo`,
      html: `<p>Hello ${this.escapeHtml(input.name)},</p><p>Your MediGo ${role} registration has been approved. You can now sign in${portalUrl ? ` at <a href="${this.escapeHtml(portalUrl)}">${this.escapeHtml(portalUrl)}</a>` : ''}.</p><p>MediGo</p>`,
    });
  }

  private async msg91(path: string, body?: object): Promise<{ type?: string }> {
    const response = await fetch(`https://control.msg91.com${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authkey: this.required('MSG91_AUTH_KEY'),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    });
    const responseText = await response.text();
    let result: { type?: string; message?: string };
    try {
      result = JSON.parse(responseText) as { type?: string; message?: string };
    } catch {
      throw new ServiceUnavailableException('MSG91 returned an unreadable response');
    }
    if (!response.ok || result.type === 'error') {
      throw new ServiceUnavailableException('MSG91 could not process the message');
    }
    return result;
  }

  private required(name: string) {
    const value = process.env[name];
    if (!value) throw new ServiceUnavailableException(`${name} is not configured`);
    return value;
  }

  private escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character] || character);
  }
}
