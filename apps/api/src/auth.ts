import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from './prisma.service';
export type Principal = { sub:string; role:'ADMIN'|'PHARMACY'|'DELIVERY'|'CUSTOMER'; pharmacyId?:string; customerId?:string; deliveryPartnerId?:string };
export const Public=()=>SetMetadata('public',true);
export const Roles=(...roles:Principal['role'][])=>SetMetadata('roles',roles);
@Injectable()
export class JwtGuard implements CanActivate {
 constructor(private jwt:JwtService,private reflector:Reflector,private db:PrismaService){}
 async canActivate(ctx:ExecutionContext){
  if(this.reflector.getAllAndOverride('public',[ctx.getHandler(),ctx.getClass()]))return true;
  const req=ctx.switchToHttp().getRequest<Request>();
  const token=req.headers.authorization?.replace(/^Bearer\s+/i,'');
  if(!token)throw new UnauthorizedException();
  try{
   const claims=await this.jwt.verifyAsync(token);
   const user=await this.db.user.findUnique({where:{id:claims.sub},select:{active:true,role:true,deliveryPartnerId:true,deliveryPartner:{select:{active:true}}}});
   if(!user?.active||user.role!==claims.role||(claims.role==='DELIVERY'&&(!user.deliveryPartnerId||user.deliveryPartnerId!==claims.deliveryPartnerId||!user.deliveryPartner?.active)))throw new UnauthorizedException('Invalid or expired session');
   (req as any).user=claims;
  }catch(error){if(error instanceof UnauthorizedException)throw error;throw new UnauthorizedException('Invalid or expired session');}
  return true;
 }
}
@Injectable()
export class RolesGuard implements CanActivate {
 constructor(private reflector:Reflector){}
 canActivate(ctx:ExecutionContext){const roles=this.reflector.getAllAndOverride<Principal['role'][]>('roles',[ctx.getHandler(),ctx.getClass()]);if(!roles?.length)return true;const req=ctx.switchToHttp().getRequest();if(!req.user)throw new UnauthorizedException();if(!roles.includes(req.user.role))throw new ForbiddenException('Role is not allowed');return true}
}
export function principal(req:any):Principal{return req.user}
