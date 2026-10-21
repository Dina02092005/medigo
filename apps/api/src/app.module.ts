import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaService } from './prisma.service';
import { JwtGuard, RolesGuard } from './auth';
import { JobsService } from './jobs.service';
import { PrescriptionStorageService } from './prescription-storage.service';
@Module({imports:[ConfigModule.forRoot({isGlobal:true,envFilePath:['../../.env','.env'],validate:(env)=>{if(env.NODE_ENV==='production'&&(!env.JWT_SECRET||env.JWT_SECRET.length<32))throw new Error('JWT_SECRET must be at least 32 characters in production');if(env.NODE_ENV==='production'&&env.WHATSAPP_ADAPTER!=='meta')throw new Error('Production cannot run with the mock WhatsApp adapter');if(env.NODE_ENV==='production'&&env.JOB_ADAPTER!=='bullmq')throw new Error('Production requires JOB_ADAPTER=bullmq');if(env.JOB_ADAPTER&& !['memory','bullmq'].includes(env.JOB_ADAPTER))throw new Error('JOB_ADAPTER must be memory or bullmq');if(env.JOB_ADAPTER==='bullmq'&&!env.REDIS_URL)throw new Error('REDIS_URL is required when JOB_ADAPTER=bullmq');if(!env.DATABASE_URL)throw new Error('DATABASE_URL is required');return env;}}),JwtModule.registerAsync({useFactory:(config:ConfigService)=>({secret:config.get('JWT_SECRET')||'local-development-secret-change-before-production',signOptions:{expiresIn:'8h'}}),inject:[ConfigService]}),ThrottlerModule.forRoot([{ttl:60000,limit:120}])],controllers:[AppController],providers:[PrismaService,JobsService,PrescriptionStorageService,JwtGuard,RolesGuard,{provide:APP_GUARD,useClass:ThrottlerGuard},{provide:APP_GUARD,useClass:JwtGuard},{provide:APP_GUARD,useClass:RolesGuard}]})
export class AppModule{}
