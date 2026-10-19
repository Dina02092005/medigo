import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaService } from './prisma.service';
import { JwtGuard, RolesGuard } from './auth';
import { JobsService } from './jobs.service';
@Module({imports:[ConfigModule.forRoot({isGlobal:true,envFilePath:['../../.env','.env'],validate:(env)=>{if(env.NODE_ENV==='production'&&(!env.JWT_SECRET||env.JWT_SECRET.length<32))throw new Error('JWT_SECRET must be at least 32 characters in production');if(env.NODE_ENV==='production'&&env.WHATSAPP_ADAPTER!=='meta')throw new Error('Production cannot run with the mock WhatsApp adapter');if(!env.DATABASE_URL)throw new Error('DATABASE_URL is required');return env;}}),JwtModule.register({secret:process.env.JWT_SECRET||'local-development-secret-change-before-production',signOptions:{expiresIn:'8h'}}),ThrottlerModule.forRoot([{ttl:60000,limit:120}])],controllers:[AppController],providers:[PrismaService,JobsService,JwtGuard,RolesGuard,{provide:APP_GUARD,useClass:ThrottlerGuard},{provide:APP_GUARD,useClass:JwtGuard},{provide:APP_GUARD,useClass:RolesGuard}]})
export class AppModule{}
