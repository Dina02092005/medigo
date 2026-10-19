import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
export type Principal = { sub:string; role:'ADMIN'|'PHARMACY'|'DELIVERY'|'CUSTOMER'; pharmacyId?:string; customerId?:string; deliveryPartnerId?:string };
export const Public=()=>SetMetadata('public',true);
export const Roles=(...roles:Principal['role'][])=>SetMetadata('roles',roles);
@Injectable()
export class JwtGuard implements CanActivate {
 constructor(private jwt:JwtService,private reflector:Reflector){}
 async canActivate(ctx:ExecutionContext){if(this.reflector.getAllAndOverride('public',[ctx.getHandler(),ctx.getClass()]))return true;const req=ctx.switchToHttp().getRequest<Request>();const token=req.headers.authorization?.replace(/^Bearer\s+/i,'');if(!token)throw new UnauthorizedException();try{(req as any).user=await this.jwt.verifyAsync(token)}catch{throw new UnauthorizedException('Invalid or expired session')}return true}
}
@Injectable()
export class RolesGuard implements CanActivate {
 constructor(private reflector:Reflector){}
 canActivate(ctx:ExecutionContext){const roles=this.reflector.getAllAndOverride<Principal['role'][]>('roles',[ctx.getHandler(),ctx.getClass()]);if(!roles?.length)return true;const req=ctx.switchToHttp().getRequest();if(!req.user)throw new UnauthorizedException();if(!roles.includes(req.user.role))throw new ForbiddenException('Role is not allowed');return true}
}
export function principal(req:any):Principal{return req.user}
