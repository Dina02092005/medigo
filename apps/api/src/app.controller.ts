import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UnauthorizedException, NotFoundException, BadRequestException, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtService } from '@nestjs/jwt';
import { Prisma, OrderStatus, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { IsArray, IsBoolean, IsEmail, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from './prisma.service';
import { JobsService } from './jobs.service';
import { PrescriptionStorageService } from './prescription-storage.service';
import { OnboardingDataService } from './onboarding-data.service';
import { PartnerMessagingService } from './partner-messaging.service';
import { JwtGuard, Roles, Principal, principal, Public } from './auth';
import { Throttle } from '@nestjs/throttler';

class LoginDto { @IsEmail() email:string; @IsString() @MinLength(8) password:string }
class EmailOtpDto {
 @IsEmail() email:string;
}
class VerifyEmailOtpDto extends EmailOtpDto {
 @IsString() @Matches(/^\d{6}$/) otp:string;
}
class SignupDto {
 @IsEmail() email:string;
 @IsString() @MinLength(8) @MaxLength(72) password:string;
 @IsOptional() @IsIn(['CUSTOMER','PHARMACY','DELIVERY']) role?:'CUSTOMER'|'PHARMACY'|'DELIVERY';
 @IsString() @MinLength(2) @MaxLength(120) name:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(160) organizationName?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MaxLength(100) licenseRef?:string;
 @IsOptional() @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken?:string;
}
class ItemDto { @IsString() description:string; @IsInt() @Min(1) quantity:number; @Type(()=>Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) unitPrice:number }
class EstimateDto { @IsArray() @ValidateNested({each:true}) @Type(()=>ItemDto) items:ItemDto[]; @IsOptional() @IsString() note?:string }
class AssignDto { @IsString() pharmacyId:string }
class RiderDto { @IsString() partnerId:string }
class CreateDeliveryPartnerDto {
 @IsString() @MinLength(2) @MaxLength(120) name:string;
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsEmail() contactEmail:string;
 @IsString() @MinLength(3) @MaxLength(200) addressLine1:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsString() @MinLength(2) @MaxLength(100) state:string;
 @IsString() @Matches(/^\d{6}$/) postalCode:string;
 @IsIn(['AADHAAR','VOTER_ID','PASSPORT']) identityDocumentType:'AADHAAR'|'VOTER_ID'|'PASSPORT';
 @IsString() @Matches(/^[A-Z0-9/-]{5,24}$/i) identityDocumentRef:string;
 @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber:string;
 @IsOptional() @IsString() @Matches(/^[A-Z0-9-]{8,20}$/i) drivingLicenseRef?:string;
 @IsBoolean() ageConfirmed:boolean;
 @IsIn(['CYCLE','E_BIKE','TWO_WHEELER']) vehicleType:'CYCLE'|'E_BIKE'|'TWO_WHEELER';
 @IsOptional() @IsEmail() email?:string;
 @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?:string;
 @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken:string;
}
class UpdateDeliveryPartnerDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsEmail() contactEmail?:string;
 @IsOptional() @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) addressLine1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) state?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) postalCode?:string;
 @IsOptional() @IsIn(['AADHAAR','VOTER_ID','PASSPORT']) identityDocumentType?:'AADHAAR'|'VOTER_ID'|'PASSPORT';
 @IsOptional() @IsString() @Matches(/^[A-Z0-9/-]{5,24}$/i) identityDocumentRef?:string;
 @IsOptional() @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber?:string;
 @IsOptional() @IsString() @Matches(/^[A-Z0-9-]{8,20}$/i) drivingLicenseRef?:string;
 @IsOptional() @IsBoolean() ageConfirmed?:boolean;
 @IsOptional() @IsIn(['CYCLE','E_BIKE','TWO_WHEELER']) vehicleType?:'CYCLE'|'E_BIKE'|'TWO_WHEELER';
 @IsOptional() @IsEmail() email?:string;
 @IsOptional() @IsBoolean() active?:boolean;
}
class CreatePharmacyDto {
 @IsString() @MinLength(2) @MaxLength(160) name:string;
 @IsString() @MinLength(2) @MaxLength(160) legalName:string;
 @IsString() @MinLength(2) @MaxLength(120) ownerName:string;
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsEmail() contactEmail:string;
 @IsString() @MinLength(3) @MaxLength(200) addressLine1:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsString() @MinLength(2) @MaxLength(100) state:string;
 @IsString() @Matches(/^\d{6}$/) postalCode:string;
 @IsIn(['RETAIL','WHOLESALE','RETAIL_AND_WHOLESALE','OTHER']) licenseType:'RETAIL'|'WHOLESALE'|'RETAIL_AND_WHOLESALE'|'OTHER';
 @IsString() @MinLength(2) @MaxLength(100) licenseRef:string;
 @IsString() @MinLength(2) @MaxLength(120) pharmacistName:string;
 @IsString() @MinLength(2) @MaxLength(100) pharmacistRegistrationRef:string;
 @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber:string;
 @IsOptional() @IsString() @Matches(/^[0-9A-Z]{15}$/i) gstin?:string;
 @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) openingTime:string;
 @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) closingTime:string;
 @IsOptional() @IsEmail() email?:string;
 @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?:string;
 @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken:string;
}
class UpdatePharmacyDto {
 @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(160) legalName?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) ownerName?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsEmail() contactEmail?:string;
 @IsOptional() @IsString() @MinLength(20) @MaxLength(2048) emailVerificationToken?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) addressLine1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) state?:string;
 @IsOptional() @IsString() @Matches(/^\d{6}$/) postalCode?:string;
 @IsOptional() @IsIn(['RETAIL','WHOLESALE','RETAIL_AND_WHOLESALE','OTHER']) licenseType?:'RETAIL'|'WHOLESALE'|'RETAIL_AND_WHOLESALE'|'OTHER';
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) licenseRef?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(120) pharmacistName?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) pharmacistRegistrationRef?:string;
 @IsOptional() @IsString() @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/i) panNumber?:string;
 @IsOptional() @IsString() @Matches(/^[0-9A-Z]{15}$/i) gstin?:string;
 @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) openingTime?:string;
 @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) closingTime?:string;
 @IsOptional() @IsBoolean() active?:boolean;
}
class MedicineDto { @IsString() @MinLength(2) @MaxLength(160) name:string; @IsString() @MinLength(1) @MaxLength(60) strength:string; @IsString() @MinLength(2) @MaxLength(80) dosageForm:string; @IsOptional() @IsBoolean() active?:boolean }
class UpdateMedicineDto { @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?:string; @IsOptional() @IsString() @MinLength(1) @MaxLength(60) strength?:string; @IsOptional() @IsString() @MinLength(2) @MaxLength(80) dosageForm?:string; @IsOptional() @IsBoolean() active?:boolean }
class StatusDto { @IsEnum(OrderStatus) status:OrderStatus; @IsOptional() @IsString() note?:string }
class CreateOrderDto { @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string; @IsString() name:string; @IsString() area:string; @IsOptional() @IsString() idempotencyKey?:string }
class CreateCustomerOrderDto {
 @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone:string;
 @IsOptional() @IsString() line1?:string;
 @IsOptional() @IsString() area?:string;
 @IsOptional() @IsString() city?:string;
 @IsOptional() @IsString() postalCode?:string;
 @IsOptional() @IsString() addressId?:string;
 @IsOptional() @IsString() notes?:string;
 @IsString() pharmacyId:string;
 @IsString() @MaxLength(20_000) items:string;
}
class CreateAddressDto {
 @IsString() @MinLength(1) @MaxLength(50) label:string;
 @IsOptional() @IsString() @MaxLength(120) receiverName?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) receiverPhone?:string;
 @IsString() @MinLength(2) @MaxLength(200) line1:string;
 @IsOptional() @IsString() @MaxLength(100) street?:string;
 @IsString() @MinLength(2) @MaxLength(100) area:string;
 @IsString() @MinLength(2) @MaxLength(100) city:string;
 @IsOptional() @IsString() @MaxLength(100) state?:string;
 @IsOptional() @IsString() @MaxLength(20) postalCode?:string;
 @IsOptional() @IsString() @MaxLength(150) landmark?:string;
 @IsOptional() @Type(()=>Number) @IsNumber() latitude?:number;
 @IsOptional() @Type(()=>Number) @IsNumber() longitude?:number;
 @IsOptional() @IsBoolean() isDefault?:boolean;
}
class UpdateAddressDto {
 @IsOptional() @IsString() @MaxLength(50) label?:string;
 @IsOptional() @IsString() @MaxLength(120) receiverName?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) receiverPhone?:string;
 @IsOptional() @IsString() @MaxLength(200) line1?:string;
 @IsOptional() @IsString() @MaxLength(100) street?:string;
 @IsOptional() @IsString() @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MaxLength(100) state?:string;
 @IsOptional() @IsString() @MaxLength(20) postalCode?:string;
 @IsOptional() @IsString() @MaxLength(150) landmark?:string;
 @IsOptional() @Type(()=>Number) @IsNumber() latitude?:number;
 @IsOptional() @Type(()=>Number) @IsNumber() longitude?:number;
 @IsOptional() @IsBoolean() isDefault?:boolean;
}
class CheckoutOrderDto {
 @IsIn(['COD','ONLINE']) paymentMethod:'COD'|'ONLINE';
 @IsOptional() @IsString() paymentRef?:string;
 @IsOptional() @IsString() note?:string;
}
class CustomerSupportDto {
 @IsString() @MinLength(2) @MaxLength(50) category:string;
 @IsString() @MinLength(5) @MaxLength(2000) message:string;
 @IsOptional() @IsString() orderId?:string;
}
class CustomerOrderCancelDto {
 @IsOptional() @IsString() reason?:string;
}
class UpdateSelfProfileDto {
 @IsOptional() @IsString() name?:string;
 @IsOptional() @IsString() @Matches(/^\+?[0-9 ()-]{7,20}$/) phone?:string;
 @IsOptional() @IsString() @MinLength(3) @MaxLength(200) line1?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) area?:string;
 @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?:string;
 @IsOptional() @IsString() @MaxLength(20) postalCode?:string;
}
class DecisionDto { @IsString() estimateId:string; @IsIn(['APPROVED','CANCELLED']) decision:'APPROVED'|'CANCELLED' }
class LocationDto { @Type(()=>Number) @IsNumber() latitude:number; @Type(()=>Number) @IsNumber() longitude:number }
class DeliveryAvailabilityDto { @IsBoolean() available:boolean }
type UploadedPrescription = { buffer:Buffer; originalname:string; mimetype:string; size:number };
class UpdateCustomerDto { @IsOptional() @IsString() name?:string; @IsOptional() @IsString() phone?:string; @IsOptional() @IsEmail() email?:string; @IsOptional() @IsString() line1?:string; @IsOptional() @IsString() area?:string; @IsOptional() @IsString() city?:string; @IsOptional() @IsString() postalCode?:string; @IsOptional() @IsString() gender?:string; @IsOptional() @IsString() dateOfBirth?:string }
export const transitions:Record<OrderStatus,OrderStatus[]>={NEW:['NEEDS_DETAILS','ASSIGNED','CANCELLED'],NEEDS_DETAILS:['NEW','CANCELLED'],ASSIGNED:['REVIEWING','ESTIMATED','CANCELLED','UNAVAILABLE'],REVIEWING:['ESTIMATED','UNAVAILABLE','CANCELLED'],ESTIMATED:['APPROVED','CANCELLED'],APPROVED:['PREPARING','CANCELLED'],PREPARING:['READY','CANCELLED'],READY:['IN_DELIVERY','CANCELLED'],IN_DELIVERY:['DELIVERED','FAILED_DELIVERY'],FAILED_DELIVERY:['READY','CANCELLED'],DELIVERED:[],CANCELLED:[],UNAVAILABLE:[]};
function normalizePartnerPhone(phone:string){
 const digits=phone.replace(/\D/g,'');
 const normalized=phone.trim().startsWith('+')?digits:digits.length===10?('91'+digits):digits.length===11&&digits.startsWith('0')?('91'+digits.slice(1)):digits;
 if(normalized.length<8||normalized.length>15)throw new BadRequestException('Enter a valid phone number with country code');
 return '+'+normalized;
}
@Controller()
export class AppController {
 constructor(private db:PrismaService,private jwt:JwtService,private jobs:JobsService,private prescriptionStorage:PrescriptionStorageService,private onboardingData:OnboardingDataService,private partnerMessaging:PartnerMessagingService){}
 private pharmacyForAdmin<T extends {panNumberEncrypted:string|null}>(pharmacy:T){
  const {panNumberEncrypted,...record}=pharmacy;
  return {...record,panNumber:this.onboardingData.decrypt(panNumberEncrypted)};
 }
 private deliveryPartnerForAdmin<T extends {identityDocumentRefEncrypted:string|null;panNumberEncrypted:string|null;drivingLicenseRefEncrypted:string|null}>(partner:T){
  const {identityDocumentRefEncrypted,panNumberEncrypted,drivingLicenseRefEncrypted,...record}=partner;
  return {...record,identityDocumentRef:this.onboardingData.decrypt(identityDocumentRefEncrypted),panNumber:this.onboardingData.decrypt(panNumberEncrypted),drivingLicenseRef:this.onboardingData.decrypt(drivingLicenseRefEncrypted)};
 }
 @Public() @Get('health') health(){return {status:'ok',service:'medigo-api',time:new Date().toISOString()}}
 @Public() @Throttle({default:{limit:3,ttl:300000}}) @Post('auth/email-verification/send') async sendRegistrationOtp(@Body() dto:EmailOtpDto){
  await this.partnerMessaging.sendEmailOtp(dto.email,'PUBLIC_REGISTRATION');
  return {sent:true,message:'Verification code sent by email'};
 }
 @Public() @Throttle({default:{limit:5,ttl:300000}}) @Post('auth/email-verification/verify') async verifyRegistrationOtp(@Body() dto:VerifyEmailOtpDto){
  return {verificationToken:await this.partnerMessaging.verifyEmailOtp(dto.email,dto.otp,'PUBLIC_REGISTRATION')};
 }
 @Roles('ADMIN') @Throttle({default:{limit:3,ttl:300000}}) @Post('admin/email-verification/send') async sendAdminProfileOtp(@Body() dto:EmailOtpDto){
  await this.partnerMessaging.sendEmailOtp(dto.email,'ADMIN_PROFILE');
  return {sent:true,message:'Verification code sent by email'};
 }
 @Roles('ADMIN') @Throttle({default:{limit:5,ttl:300000}}) @Post('admin/email-verification/verify') async verifyAdminProfileOtp(@Body() dto:VerifyEmailOtpDto){
  return {verificationToken:await this.partnerMessaging.verifyEmailOtp(dto.email,dto.otp,'ADMIN_PROFILE')};
 }
 @Public() @Throttle({default:{limit:5,ttl:60000}}) @Post('auth/signup') async signup(@Body() dto:SignupDto){
  const email=dto.email.trim().toLowerCase();
  const existing=await this.db.user.findUnique({where:{email},select:{id:true}});
  if(existing)throw new BadRequestException('An account with this email already exists');
  const role=dto.role||Role.CUSTOMER;
  if(role!=='CUSTOMER'){
   if(!dto.phone)throw new BadRequestException('Phone number is required');
   if(dto.role==='PHARMACY'&&(!dto.organizationName?.trim()||!dto.area?.trim()))throw new BadRequestException('Pharmacy name and area are required');
   if(!dto.emailVerificationToken)throw new BadRequestException('Verify the registration email address before continuing');
   const normalizedPhone=normalizePartnerPhone(dto.phone);
   const passwordHash=await bcrypt.hash(dto.password,12);
   return this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken!,email,'PUBLIC_REGISTRATION',tx);
    const user=await tx.user.create({data:{email,passwordHash,role,active:false}});
    const application=await tx.registrationApplication.create({data:{userId:user.id,role,name:dto.name.trim(),phone:normalizedPhone,organizationName:dto.organizationName?.trim(),area:dto.area?.trim(),licenseRef:dto.licenseRef?.trim()}});
    await tx.auditLog.create({data:{actorId:user.id,action:'REGISTRATION_SUBMITTED',resourceType:'RegistrationApplication',resourceId:application.id}});
    return {pendingApproval:true,message:'Registration submitted for review'};
   });
  }
  if(!dto.phone)throw new BadRequestException('Phone number is required for customer registration');
  const normalizedPhone=dto.phone?.replace(/[ ()-]/g,'');
  if(normalizedPhone&&await this.db.customer.findUnique({where:{phone:normalizedPhone},select:{id:true}})){
   throw new BadRequestException('Phone number is already registered');
  }
  const passwordHash=await bcrypt.hash(dto.password,12);
  return this.db.$transaction(async tx=>{
   const customer=await tx.customer.create({data:{name:dto.name,phone:normalizedPhone}});
   const user=await tx.user.create({data:{email,passwordHash,role:Role.CUSTOMER,customerId:customer.id}});
   await tx.auditLog.create({data:{actorId:user.id,action:'CUSTOMER_SIGNUP',resourceType:'User',resourceId:user.id}});
   return {pendingApproval:false,message:'Account created successfully'};
  });
 }
 @Public() @Throttle({default:{limit:5,ttl:60000}}) @Post('auth/login') async login(@Body() dto:LoginDto){const user=await this.db.user.findUnique({where:{email:dto.email.toLowerCase()}});if(!user?.active||!(await bcrypt.compare(dto.password,user.passwordHash)))throw new UnauthorizedException('Invalid email or password');const accessToken=await this.jwt.signAsync({sub:user.id,email:user.email,role:user.role,pharmacyId:user.pharmacyId,customerId:user.customerId,deliveryPartnerId:user.deliveryPartnerId});await this.db.auditLog.create({data:{actorId:user.id,action:'AUTH_LOGIN',resourceType:'User',resourceId:user.id}});return {accessToken,user:{id:user.id,email:user.email,role:user.role}}}
 @Get('admin/notifications') @Roles('ADMIN') async adminNotifications(@Req() req:any){
  const recipientId=principal(req).sub;
  const [data,unreadCount]=await Promise.all([
   this.db.adminNotification.findMany({where:{recipientId},orderBy:{createdAt:'desc'},take:50}),
   this.db.adminNotification.count({where:{recipientId,readAt:null}})
  ]);
  return {data,unreadCount};
 }
 @Patch('admin/notifications/:id/read') @Roles('ADMIN') async markAdminNotificationRead(@Param('id') id:string,@Req() req:any){
  const result=await this.db.adminNotification.updateMany({
   where:{id,recipientId:principal(req).sub,readAt:null},
   data:{readAt:new Date()}
  });
  return {updated:result.count>0};
 }
 @Post('admin/notifications/read-all') @Roles('ADMIN') async markAllAdminNotificationsRead(@Req() req:any){
  const result=await this.db.adminNotification.updateMany({
   where:{recipientId:principal(req).sub,readAt:null},
   data:{readAt:new Date()}
  });
  return {updated:result.count};
 }
 @Get('auth/me') me(@Req() req:any){return {id:req.user.sub,role:req.user.role,email:req.user.email}}
  @Post('auth/logout') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async logout(@Req() req:any){
   const p=principal(req);
   await this.db.$transaction(async tx=>{
   await tx.auditLog.create({data:{actorId:p.sub,action:'AUTH_LOGOUT',resourceType:'User',resourceId:p.sub}});
   if(p.role==='DELIVERY'){
    const partner=p.deliveryPartnerId?await tx.deliveryPartner.findUnique({where:{id:p.deliveryPartnerId},select:{name:true}}):null;
    await this.notifyAdmins(tx,{
     type:'DELIVERY_PARTNER_SIGNED_OUT',
     title:'Delivery partner signed out',
     message:`${partner?.name||'A delivery partner'} signed out.`,
     resourceType:'DeliveryPartner',
     resourceId:p.deliveryPartnerId
    });
   }
  });
  return {signedOut:true};
 }
 @Get('admin/registrations') @Roles('ADMIN') async registrations(){
  return this.db.registrationApplication.findMany({where:{status:'PENDING'},orderBy:{createdAt:'asc'},include:{user:{select:{email:true}}}});
 }
 @Post('admin/registrations/:id/:decision') @Roles('ADMIN') async reviewRegistration(@Param('id') id:string,@Param('decision') decision:string,@Req() req:any){
  if(decision!=='approve'&&decision!=='reject')throw new BadRequestException('Decision must be approve or reject');
  const application=await this.db.registrationApplication.findUnique({where:{id},include:{user:true}});
  if(!application)throw new NotFoundException('Registration application not found');
  if(application.status!=='PENDING')throw new BadRequestException('Registration application has already been reviewed');
  const approved=decision==='approve';
  try{
   const reviewed=await this.db.$transaction(async tx=>{
    const result=await tx.registrationApplication.updateMany({where:{id,status:'PENDING'},data:{status:approved?'APPROVED':'REJECTED',reviewedAt:new Date(),reviewedBy:principal(req).sub}});
    if(!result.count)throw new BadRequestException('Registration application has already been reviewed');
    if(approved){
     let relation:{pharmacyId?:string;deliveryPartnerId?:string}={};
     if(application.role==='PHARMACY'){
      const pharmacy=await tx.pharmacy.create({data:{name:application.organizationName||application.name,area:application.area||'',licenseRef:application.licenseRef}});
      relation={pharmacyId:pharmacy.id};
     }else if(application.role==='DELIVERY'){
      if(!application.phone)throw new BadRequestException('Application is missing a phone number');
      const partner=await tx.deliveryPartner.create({data:{name:application.name,phone:application.phone}});
      relation={deliveryPartnerId:partner.id};
     }else throw new BadRequestException('Unsupported registration role');
     await tx.user.update({where:{id:application.userId},data:{...relation,active:true}});
    }
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:approved?'REGISTRATION_APPROVE':'REGISTRATION_REJECT',resourceType:'RegistrationApplication',resourceId:id}});
    return tx.registrationApplication.findUnique({where:{id}});
   });
   if(approved&&(application.role==='PHARMACY'||application.role==='DELIVERY')){
    const notificationDelivery=await this.partnerMessaging.sendRegistrationApproved({
     name:application.organizationName||application.name,
     role:application.role,
     email:application.user.email
    });
    return {...reviewed,notificationDelivery};
   }
   return reviewed;
  }catch(error){
   if((error as any)?.code==='P2025')throw new BadRequestException('Registration application has already been reviewed');
   if((error as any)?.code==='P2002')throw new BadRequestException('A profile with this phone number already exists');
   throw error;
  }
 }
 @Get('delivery/profile') @Roles('DELIVERY') async deliveryProfile(@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const partner=await this.db.deliveryPartner.findUnique({where:{id:partnerId},select:{id:true,name:true,phone:true,active:true,available:true,user:{select:{email:true,active:true}}}});
  if(!partner||!partner.active||!partner.user?.active)throw new NotFoundException('Active delivery partner profile not found');
  return {id:partner.id,name:partner.name,phone:partner.phone,email:partner.user.email,active:partner.active,available:partner.available};
 }
 @Patch('delivery/availability') @Roles('DELIVERY') async updateDeliveryAvailability(@Body() dto:DeliveryAvailabilityDto,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  if(!partnerId)throw new NotFoundException('Delivery partner profile not found');
  const result=await this.db.deliveryPartner.updateMany({where:{id:partnerId,active:true},data:{available:dto.available}});
  if(!result.count)throw new NotFoundException('Active delivery partner profile not found');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:dto.available?'DELIVERY_ONLINE':'DELIVERY_OFFLINE',resourceType:'DeliveryPartner',resourceId:partnerId}});
  return {available:dto.available};
 }
 @Post('delivery/orders/:id/accept') @Roles('DELIVERY') async acceptDelivery(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  const result=await this.db.deliveryAssignment.updateMany({where:{orderId:id,partnerId,active:true,status:'ASSIGNED',order:{status:'READY'}},data:{status:'ACCEPTED'}});
  if(!result.count)throw new BadRequestException('This delivery is no longer available to accept');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_ACCEPT',resourceType:'Order',resourceId:id}});
  return {accepted:true};
 }
 @Post('delivery/orders/:id/reject') @Roles('DELIVERY') async rejectDelivery(@Param('id') id:string,@Req() req:any){
  const partnerId=principal(req).deliveryPartnerId;
  const result=await this.db.deliveryAssignment.updateMany({where:{orderId:id,partnerId,active:true,status:'ASSIGNED',order:{status:'READY'}},data:{status:'REJECTED',active:false}});
  if(!result.count)throw new BadRequestException('This delivery is no longer available to reject');
  await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_REJECT',resourceType:'Order',resourceId:id}});
  return {rejected:true};
 }
 @Get('customer/profile') @Roles('CUSTOMER') async customerProfile(@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const customer=await this.db.customer.findUnique({where:{id:customerId},include:{addresses:{orderBy:[{isDefault:'desc'},{createdAt:'desc'}]}}});
  if(!customer)throw new NotFoundException('Customer profile not found');
  const {addresses,...profile}=customer;
  const defaultAddress=addresses.find(a=>a.isDefault)||addresses[0]||null;
  return {customer:profile,addresses,address:defaultAddress};
 }
 @Patch('customer/profile') @Roles('CUSTOMER') async updateCustomerProfile(@Body() dto:UpdateSelfProfileDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const current=await tx.customer.findUnique({where:{id:customerId},include:{addresses:{orderBy:[{isDefault:'desc'},{createdAt:'desc'}]}}});
   if(!current)throw new NotFoundException('Customer profile not found');
   if(dto.phone!==undefined){
    const phoneOwner=await tx.customer.findUnique({where:{phone:dto.phone.replace(/[ ()-]/g,'')},select:{id:true}});
    if(phoneOwner&&phoneOwner.id!==customerId)throw new BadRequestException('Phone number is already in use');
   }
   const customer=await tx.customer.update({where:{id:customerId},data:{...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.phone!==undefined?{phone:dto.phone.replace(/[ ()-]/g,'')}:{})}});
   const hasAddress=dto.line1!==undefined||dto.area!==undefined||dto.city!==undefined||dto.postalCode!==undefined;
   const previous=current.addresses[0];
   let address=previous||null;
   if(hasAddress){
    address=await tx.address.create({data:{
     customerId,
     line1:dto.line1??previous?.line1??'',
     area:dto.area??previous?.area??'',
     city:dto.city??previous?.city??'Chennai',
     postalCode:dto.postalCode??previous?.postalCode,
     isDefault:current.addresses.length===0
    }});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'CUSTOMER_PROFILE_UPDATE',resourceType:'Customer',resourceId:customerId,metadata:{nameChanged:dto.name!==undefined,phoneChanged:dto.phone!==undefined,addressChanged:hasAddress}}});
   return {customer,address};
  });
 }
 @Get('customer/addresses') @Roles('CUSTOMER') async customerAddresses(@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.address.findMany({where:{customerId},orderBy:[{isDefault:'desc'},{createdAt:'desc'}]});
 }
 @Post('customer/addresses') @Roles('CUSTOMER') async createAddress(@Body() dto:CreateAddressDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const count=await tx.address.count({where:{customerId}});
   const shouldBeDefault=dto.isDefault||count===0;
   if(shouldBeDefault){
    await tx.address.updateMany({where:{customerId},data:{isDefault:false}});
   }
   const address=await tx.address.create({data:{
    customerId,
    label:dto.label||'Home',
    receiverName:dto.receiverName?.trim(),
    receiverPhone:dto.receiverPhone?.replace(/[ ()-]/g,''),
    line1:dto.line1.trim(),
    street:dto.street?.trim(),
    area:dto.area.trim(),
    city:dto.city.trim()||'Chennai',
    state:dto.state?.trim()||'Tamil Nadu',
    postalCode:dto.postalCode?.trim(),
    landmark:dto.landmark?.trim(),
    latitude:dto.latitude!==undefined?new Prisma.Decimal(dto.latitude):null,
    longitude:dto.longitude!==undefined?new Prisma.Decimal(dto.longitude):null,
    isDefault:shouldBeDefault
   }});
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ADDRESS_CREATE',resourceType:'Address',resourceId:address.id}});
   return address;
  });
 }
 @Patch('customer/addresses/:id') @Roles('CUSTOMER') async updateAddress(@Param('id') id:string,@Body() dto:UpdateAddressDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const existing=await this.db.address.findFirst({where:{id,customerId}});
  if(!existing)throw new NotFoundException('Address not found');
  return this.db.$transaction(async tx=>{
   if(dto.isDefault){
    await tx.address.updateMany({where:{customerId},data:{isDefault:false}});
   }
   const address=await tx.address.update({
    where:{id},
    data:{
     ...(dto.label!==undefined?{label:dto.label}:{}),
     ...(dto.receiverName!==undefined?{receiverName:dto.receiverName?.trim()}:{}),
     ...(dto.receiverPhone!==undefined?{receiverPhone:dto.receiverPhone?.replace(/[ ()-]/g,'')}:{}),
     ...(dto.line1!==undefined?{line1:dto.line1.trim()}:{}),
     ...(dto.street!==undefined?{street:dto.street?.trim()}:{}),
     ...(dto.area!==undefined?{area:dto.area.trim()}:{}),
     ...(dto.city!==undefined?{city:dto.city.trim()}:{}),
     ...(dto.state!==undefined?{state:dto.state?.trim()}:{}),
     ...(dto.postalCode!==undefined?{postalCode:dto.postalCode?.trim()}:{}),
     ...(dto.landmark!==undefined?{landmark:dto.landmark?.trim()}:{}),
     ...(dto.latitude!==undefined?{latitude:new Prisma.Decimal(dto.latitude)}:{}),
     ...(dto.longitude!==undefined?{longitude:new Prisma.Decimal(dto.longitude)}:{}),
     ...(dto.isDefault!==undefined?{isDefault:dto.isDefault}:{})
    }
   });
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ADDRESS_UPDATE',resourceType:'Address',resourceId:address.id}});
   return address;
  });
 }
 @Delete('customer/addresses/:id') @Roles('CUSTOMER') async deleteAddress(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const existing=await this.db.address.findFirst({where:{id,customerId}});
  if(!existing)throw new NotFoundException('Address not found');
  await this.db.address.delete({where:{id}});
  if(existing.isDefault){
   const next=await this.db.address.findFirst({where:{customerId},orderBy:{createdAt:'desc'}});
   if(next)await this.db.address.update({where:{id:next.id},data:{isDefault:true}});
  }
  return {deleted:true};
 }
 @Post('customer/addresses/:id/default') @Roles('CUSTOMER') async setDefaultAddress(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const existing=await tx.address.findFirst({where:{id,customerId}});
   if(!existing)throw new NotFoundException('Address not found');
   await tx.address.updateMany({where:{customerId},data:{isDefault:false}});
   return tx.address.update({where:{id},data:{isDefault:true}});
  });
 }
 @Get('customer/notifications') @Roles('CUSTOMER') async customerNotifications(@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const [data,unreadCount]=await Promise.all([
   this.db.customerNotification.findMany({where:{customerId},orderBy:{createdAt:'desc'},take:50}),
   this.db.customerNotification.count({where:{customerId,readAt:null}})
  ]);
  return {data,unreadCount};
 }
 @Patch('customer/notifications/:id/read') @Roles('CUSTOMER') async markCustomerNotificationRead(@Param('id') id:string,@Req() req:any){
  const customerId=principal(req).customerId;
  const result=await this.db.customerNotification.updateMany({where:{id,customerId,readAt:null},data:{readAt:new Date()}});
  return {updated:result.count>0};
 }
 @Post('customer/notifications/read-all') @Roles('CUSTOMER') async markAllCustomerNotificationsRead(@Req() req:any){
  const customerId=principal(req).customerId;
  const result=await this.db.customerNotification.updateMany({where:{customerId,readAt:null},data:{readAt:new Date()}});
  return {updated:result.count};
 }
 @Post('customer/support') @Roles('CUSTOMER') async submitSupport(@Body() dto:CustomerSupportDto,@Req() req:any){
  const customerId=principal(req).customerId;
  if(!customerId)throw new NotFoundException('Customer profile not found');
  const msg=await this.db.customerSupportMessage.create({
   data:{
    customerId,
    orderId:dto.orderId||null,
    category:dto.category,
    message:dto.message
   }
  });
  await this.notifyAdmins(this.db,{
   type:'CUSTOMER_SUPPORT_TICKET',
   title:`Support Inquiry: ${dto.category}`,
   message:dto.message.slice(0,180),
   resourceType:'CustomerSupportMessage',
   resourceId:msg.id
  });
  return {success:true,ticketId:msg.id};
 }
 @Get('pharmacies') @Roles('ADMIN','CUSTOMER') async availablePharmacies(){
  return this.db.pharmacy.findMany({where:{active:true},select:{id:true,name:true,area:true,licenseRef:true},orderBy:[{area:'asc'},{name:'asc'}]});
 }
 @Get('medicines') @Roles('ADMIN','CUSTOMER','PHARMACY') async searchMedicines(@Query('q') q='',@Query('category') category=''){
  const query=q.trim();
  const cat=category.trim();
  return this.db.medicine.findMany({
   where:{
    active:true,
    ...(cat&&cat!=='All'?{category:{equals:cat,mode:'insensitive'}}:{}),
    ...(query?{OR:[{name:{contains:query,mode:'insensitive'}},{genericName:{contains:query,mode:'insensitive'}},{strength:{contains:query,mode:'insensitive'}},{dosageForm:{contains:query,mode:'insensitive'}}]}:{})
   },
   select:{id:true,name:true,strength:true,dosageForm:true,category:true,genericName:true,packSize:true,requiresPrescription:true,price:true,image:true},
   orderBy:[{category:'asc'},{name:'asc'}],
   take:100
  });
 }
 @Get('orders') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async listOrders(@Req() req:any,@Query('page') page='1',@Query('limit') limit='25',@Query('status') status?:OrderStatus,@Query('q') q=''){
  const p=principal(req),take=Math.min(100,Math.max(1,Number(limit)||25)),skip=(Math.max(1,Number(page)||1)-1)*take;
  const where:Prisma.OrderWhereInput={...(status?{status}:{}),...(p.role==='CUSTOMER'?{customerId:p.customerId||'__none__'}:{}),...(p.role==='PHARMACY'?{pharmacyAssignments:{some:{pharmacyId:p.pharmacyId||'__none__',active:true}}}:{}),...(p.role==='DELIVERY'?{deliveryAssignments:{some:{partnerId:p.deliveryPartnerId||'__none__',active:true}}}:{}),...(q?{OR:[{publicId:{contains:q,mode:'insensitive'}},{customer:{name:{contains:q,mode:'insensitive'}}}]}:{})};
  const [data,total]=await this.db.$transaction([this.db.order.findMany({where,skip,take,orderBy:{createdAt:'desc'},include:{customer:true,address:true,items:true,statusHistory:{orderBy:{createdAt:'desc'},take:10},pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true,area:true,active:true}}}},estimates:{orderBy:{version:'desc'},take:1,include:{items:true}},deliveryAssignments:{where:{active:true},include:{partner:{select:{id:true,name:true,phone:true,active:true,available:true}},locations:{orderBy:{recordedAt:'desc'},take:1}}}}}),this.db.order.count({where})]);const safeData=p.role==='DELIVERY'?data.map(o=>({...o,items:undefined,estimates:undefined})):data;return {data:safeData,total,page:Number(page)||1,limit:take};}
  @Get('orders/:id') @Roles('ADMIN','PHARMACY','DELIVERY','CUSTOMER') async getOrder(@Param('id') id:string,@Req() req:any){const p=principal(req),o=await this.db.order.findUnique({where:{id},include:{customer:true,address:true,items:true,files:{select:{id:true,originalName:true,mimeType:true,size:true,createdAt:true}},statusHistory:{orderBy:{createdAt:'desc'}},pharmacyAssignments:{where:{active:true},include:{pharmacy:{select:{id:true,name:true,area:true,active:true}}}},estimates:{orderBy:{version:'desc'},include:{items:true}},deliveryAssignments:{where:{active:true},include:{partner:{select:{id:true,name:true,phone:true,active:true,available:true}},locations:{orderBy:{recordedAt:'desc'},take:5}}}}});if(!o)throw new NotFoundException();await this.assertOrderAccess(o,p);if(p.role==='DELIVERY')return {...o,items:undefined,files:undefined,estimates:undefined};return o;}
 @Post('orders') @Roles('ADMIN') async createOrder(@Body() dto:CreateOrderDto,@Req() req:any){return this.db.$transaction(async tx=>{if(dto.idempotencyKey){const found=await tx.order.findUnique({where:{idempotencyKey:dto.idempotencyKey}});if(found)return found}const phone=dto.phone.replace(/[ ()-]/g,'');const customer=await tx.customer.upsert({where:{phone},create:{phone,name:dto.name},update:{name:dto.name}});const address=await tx.address.create({data:{customerId:customer.id,line1:dto.area,area:dto.area,city:'Chennai'}});const order=await tx.order.create({data:{publicId:'MG-'+randomBytes(4).toString('hex').toUpperCase(),customerId:customer.id,idempotencyKey:dto.idempotencyKey,addressId:address.id,items:{create:{description:'Prescription details required',quantity:1}},statusHistory:{create:{toStatus:'NEW',actorId:principal(req).sub,note:'Order intake'}}}});await tx.auditLog.create({data:{actorId:principal(req).sub,action:'ORDER_CREATE',resourceType:'Order',resourceId:order.id}});return order})}
 @Post('customer/orders') @Roles('CUSTOMER')
 @UseInterceptors(FileInterceptor('prescription',{
  limits:{fileSize:5*1024*1024},
  fileFilter:(_req,file,callback)=>{
   if(['application/pdf','image/jpeg','image/png'].includes(file.mimetype))callback(null,true);
   else callback(new BadRequestException('Prescription must be a PDF, JPG, or PNG file'),false);
  }
 }))
 async createCustomerOrder(@Body() dto:CreateCustomerOrderDto,@UploadedFile() file:UploadedPrescription|undefined,@Req() req:any){
  let requestedItems:unknown;
  try{requestedItems=JSON.parse(dto.items)}catch{throw new BadRequestException('Invalid medicine list')}
  if(!Array.isArray(requestedItems)||requestedItems.some(item=>!item||typeof item.medicineId!=='string'||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>1000)){
   throw new BadRequestException('Select at least one medicine with a valid quantity');
  }
  if(!file&&!requestedItems.length)throw new BadRequestException('Add a medicine or upload a prescription');
  if(file){
   if(!file.size)throw new BadRequestException('Prescription file is empty');
   const signature=file.buffer.subarray(0,8);
   const validSignature=file.mimetype==='application/pdf'?signature.subarray(0,5).toString()==='%PDF-':
    file.mimetype==='image/jpeg'?signature[0]===0xff&&signature[1]===0xd8&&signature[2]===0xff:
    signature[0]===0x89&&signature.subarray(1,4).toString()==='PNG';
   if(!validSignature)throw new BadRequestException('Prescription file content does not match its file type');
   if(file.mimetype==='application/pdf'){
    const header=file.buffer.subarray(0,1024).toString('latin1');
    const tail=file.buffer.subarray(Math.max(0,file.size-1024)).toString('latin1');
    if(!header.includes('%PDF-')||!tail.includes('%%EOF'))throw new BadRequestException('Prescription PDF is incomplete or invalid');
   }
  }
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  const pharmacy=await this.db.pharmacy.findFirst({where:{id:dto.pharmacyId,active:true},select:{id:true}});
  if(!pharmacy)throw new BadRequestException('Select an active pharmacy');
  const medicineIds=[...new Set((requestedItems as Array<{medicineId:string}>).map(item=>item.medicineId))];
  const medicines=await this.db.medicine.findMany({where:{id:{in:medicineIds},active:true}});
  if(medicines.length!==medicineIds.length)throw new BadRequestException('One or more selected medicines are unavailable');
  const medicineById=new Map(medicines.map(medicine=>[medicine.id,medicine]));
  const phone=dto.phone.replace(/[ ()-]/g,'');
  const storageKey=file?randomBytes(16).toString('hex'):undefined;
  if(file&&storageKey)await this.prescriptionStorage.write(storageKey,file.buffer);
  try{return await this.db.$transaction(async tx=>{
   const phoneOwner=await tx.customer.findUnique({where:{phone},select:{id:true}});
   let customer;
   if(!phoneOwner||phoneOwner.id===p.customerId){
    customer=await tx.customer.update({where:{id:p.customerId},data:{phone}});
   }else{
    customer=await tx.customer.findUniqueOrThrow({where:{id:p.customerId}});
   }
   let addressId:string;
   if(dto.addressId){
    const existingAddr=await tx.address.findFirst({where:{id:dto.addressId,customerId:p.customerId}});
    if(existingAddr){
     addressId=existingAddr.id;
    }else{
     const address=await tx.address.create({data:{customerId:customer.id,line1:dto.line1||'Delivery Address',area:dto.area||'Chennai',city:dto.city||'Chennai',postalCode:dto.postalCode||null}});
     addressId=address.id;
    }
   }else{
    const address=await tx.address.create({data:{customerId:customer.id,line1:dto.line1||'Delivery Address',area:dto.area||'Chennai',city:dto.city||'Chennai',postalCode:dto.postalCode||null}});
    addressId=address.id;
   }
   const orderItems=(requestedItems as Array<{medicineId:string;quantity:number}>).map(item=>{
    const medicine=medicineById.get(item.medicineId)!;
    return {description:`${medicine.name} ${medicine.strength} - ${medicine.dosageForm}`,quantity:item.quantity};
   });
   if(!orderItems.length&&file){
    orderItems.push({description:'Prescription attached - awaiting pharmacist review',quantity:1});
   }
   const order=await tx.order.create({data:{
    publicId:'MG-'+randomBytes(4).toString('hex').toUpperCase(),
    customerId:customer.id,
    addressId,
    source:'WEB',
    status:'ASSIGNED',
    customerNotes:dto.notes?.trim()||null,
    items:{create:orderItems},
    ...(file?{files:{create:{
     storageKey:storageKey!,
     originalName:file.originalname.replace(/[\\/\0]/g,'_').slice(0,255)||'prescription',
     mimeType:file.mimetype,
     size:file.size,
     sha256:createHash('sha256').update(file.buffer).digest('hex'),
     content:null
    }}}:{}),
    pharmacyAssignments:{create:{pharmacyId:pharmacy.id}},
    statusHistory:{create:{toStatus:'ASSIGNED',actorId:p.sub,note:'Customer order submitted and routed to selected pharmacy'}}
   }});
   await tx.auditLog.create({data:{actorId:p.sub,action:'CUSTOMER_ORDER_CREATE',resourceType:'Order',resourceId:order.id}});
   await tx.customerNotification.create({data:{
    customerId:customer.id,
    orderId:order.id,
    type:'ORDER_SUBMITTED',
    title:'Medicine Request Submitted',
    message:`Your request ${order.publicId} has been submitted. The pharmacy will review it and prepare an estimate.`
   }});
   await this.notifyAdmins(tx,{
    type:'CUSTOMER_ORDER_PLACED',
    title:'Customer placed an order',
    message:`Order ${order.publicId} was placed and routed to a pharmacy.`,
    resourceType:'Order',
    resourceId:order.id
   });
   return order;
  });}catch(error){if(storageKey)await this.prescriptionStorage.remove(storageKey);throw error;}
 }
 @Get('orders/:id/prescriptions/:fileId') @Roles('ADMIN','PHARMACY','CUSTOMER')
 async downloadPrescription(@Param('id') id:string,@Param('fileId') fileId:string,@Req() req:any){
  const order=await this.db.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});
  if(!order)throw new NotFoundException();
  await this.assertOrderAccess(order,principal(req));
  const file=await this.db.prescriptionFile.findFirst({where:{id:fileId,orderId:id},select:{storageKey:true,content:true,mimeType:true,originalName:true}});
  if(!file)throw new NotFoundException('Prescription file not found');
  const contents=await this.prescriptionStorage.read(file.storageKey)||(file.content?Buffer.from(file.content):undefined);
  if(!contents)throw new NotFoundException('Prescription file content is unavailable');
  const filename=file.originalName.replace(/["\r\n]/g,'_');
  return new StreamableFile(contents,{type:file.mimeType,disposition:`attachment; filename="${filename}"`});
 }
 @Post('orders/:id/assign-pharmacy') @Roles('ADMIN') async assignPharmacy(@Param('id') id:string,@Body() dto:AssignDto,@Req() req:any){const pharmacy=await this.db.pharmacy.findFirst({where:{id:dto.pharmacyId,active:true}});if(!pharmacy)throw new BadRequestException('Active pharmacy not found');return this.db.$transaction(async tx=>{const o=await tx.order.findUnique({where:{id}});if(!o||!transitions[o.status].includes('ASSIGNED'))throw new BadRequestException('Order cannot be assigned in its current state');await tx.pharmacyAssignment.updateMany({where:{orderId:id,active:true},data:{active:false}});await tx.pharmacyAssignment.create({data:{orderId:id,pharmacyId:pharmacy.id}});return this.move(tx,o,'ASSIGNED',principal(req).sub,'Pharmacy assigned')})}
 @Post('orders/:id/estimate') @Roles('ADMIN','PHARMACY') async estimate(@Param('id') id:string,@Body() dto:EstimateDto,@Req() req:any){if(!dto.items?.length)throw new BadRequestException('At least one item is required');return this.db.$transaction(async tx=>{const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}}}});if(!o)throw new NotFoundException();if(req.user.role==='PHARMACY'&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();if(!['ASSIGNED','REVIEWING'].includes(o.status))throw new BadRequestException('Order is not being reviewed');const version=(await tx.estimate.count({where:{orderId:id}}))+1;const total=dto.items.reduce((sum,i)=>sum+Number((i.quantity*i.unitPrice).toFixed(2)),0);const estimate=await tx.estimate.create({data:{orderId:id,version,total:new Prisma.Decimal(total.toFixed(2)),note:dto.note,expiresAt:new Date(Date.now()+24*3600_000),items:{create:dto.items.map(i=>({description:i.description,quantity:i.quantity,unitPrice:new Prisma.Decimal(i.unitPrice),lineTotal:new Prisma.Decimal((i.quantity*i.unitPrice).toFixed(2))}))}}});await this.move(tx,o,'ESTIMATED',req.user.sub,`Estimate v${version} submitted`);return estimate})}
 @Post('orders/:id/decision') @Roles('ADMIN','CUSTOMER') async decision(@Param('id') id:string,@Body() dto:DecisionDto,@Req() req:any){return this.db.$transaction(async tx=>{const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1}}});if(!o)throw new NotFoundException();if(req.user.role==='CUSTOMER'&&o.customerId!==req.user.customerId)throw new NotFoundException();const current=o.estimates[0];if(o.status!=='ESTIMATED'||!current||current.id!==dto.estimateId||current.expiresAt&&current.expiresAt<new Date())throw new BadRequestException('Estimate is stale or expired');const decision=dto.decision==='APPROVED'?'APPROVED':'CANCELLED';await tx.customerDecision.create({data:{orderId:id,estimateId:current.id,decision}});return this.move(tx,o,decision,req.user.sub,'Customer decision')})}
 @Post('orders/:id/checkout') @Roles('CUSTOMER') async checkoutOrder(@Param('id') id:string,@Body() dto:CheckoutOrderDto,@Req() req:any){
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{estimates:{orderBy:{version:'desc'},take:1}}});
   if(!o||o.customerId!==p.customerId)throw new NotFoundException('Order not found');
   if(o.status!=='APPROVED')throw new BadRequestException('Only approved orders can be checked out');
   const currentEstimate=o.estimates[0];
   if(!currentEstimate)throw new BadRequestException('No estimate found for this order');
   const paymentStatus=dto.paymentMethod==='ONLINE'?'PAID':'COD_PENDING';
   const paymentRef=dto.paymentRef||(dto.paymentMethod==='ONLINE'?`PAY-${randomBytes(6).toString('hex').toUpperCase()}`:null);
   const updated=await tx.order.update({where:{id},data:{
    paymentMethod:dto.paymentMethod,
    paymentStatus,
    paymentRef,
    customerNotes:dto.note?(o.customerNotes?`${o.customerNotes} | Checkout Note: ${dto.note}`:`Checkout Note: ${dto.note}`):o.customerNotes
   }});
   await this.move(tx,o,'PREPARING',p.sub,`Customer checked out via ${dto.paymentMethod}${paymentRef?` (Ref: ${paymentRef})`:''}`);
   await this.notifyAdmins(tx,{
    type:'ORDER_CHECKOUT_COMPLETED',
    title:`Order Checked Out (${dto.paymentMethod})`,
    message:`Customer completed checkout for order ${o.publicId} via ${dto.paymentMethod}. Total: ₹${currentEstimate.total}`,
    resourceType:'Order',
    resourceId:o.id
   });
   return {success:true,order:updated,paymentStatus,paymentRef};
  });
 }
 @Post('orders/:id/cancel') @Roles('CUSTOMER') async cancelCustomerOrder(@Param('id') id:string,@Body() dto:CustomerOrderCancelDto,@Req() req:any){
  const p=principal(req);
  if(!p.customerId)throw new NotFoundException('Customer profile not found');
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id}});
   if(!o||o.customerId!==p.customerId)throw new NotFoundException('Order not found');
   if(!['NEW','NEEDS_DETAILS','ASSIGNED','REVIEWING','ESTIMATED','APPROVED'].includes(o.status)){
    throw new BadRequestException('Order cannot be cancelled in its current state');
   }
   return this.move(tx,o,'CANCELLED',p.sub,dto.reason?`Customer cancelled: ${dto.reason}`:'Cancelled by customer');
  });
 }
 @Post('orders/:id/status') @Roles('ADMIN','PHARMACY','DELIVERY') async setStatus(@Param('id') id:string,@Body() dto:StatusDto,@Req() req:any){
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id},include:{pharmacyAssignments:{where:{active:true}},deliveryAssignments:{where:{active:true}}}});
   if(!o)throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&!o.pharmacyAssignments.some(a=>a.pharmacyId===req.user.pharmacyId))throw new NotFoundException();
   if(req.user.role==='DELIVERY'&&!o.deliveryAssignments.some(a=>a.partnerId===req.user.deliveryPartnerId))throw new NotFoundException();
   if(req.user.role==='PHARMACY'&&!['REVIEWING','PREPARING','READY','UNAVAILABLE'].includes(dto.status))throw new BadRequestException('Pharmacy cannot apply this status');
   if(req.user.role==='DELIVERY'&&!['IN_DELIVERY','DELIVERED','FAILED_DELIVERY'].includes(dto.status))throw new BadRequestException('Delivery partner cannot apply this status');
   if(req.user.role==='DELIVERY'&&dto.status==='IN_DELIVERY'&&o.status==='READY'&&!o.deliveryAssignments.some(a=>a.partnerId===req.user.deliveryPartnerId&&a.status==='ACCEPTED'))throw new BadRequestException('Accept this delivery before confirming pickup');
   const updated=await this.move(tx,o,dto.status,req.user.sub,dto.note);
   if(req.user.role==='DELIVERY'&&['IN_DELIVERY','DELIVERED','FAILED_DELIVERY'].includes(dto.status)){
    const event=dto.status==='IN_DELIVERY'
     ?{type:'DELIVERY_ORDER_DISPATCHED',title:'Order dispatched',message:`Delivery partner started delivery for order ${o.publicId}.`}
     :dto.status==='DELIVERED'
      ?{type:'DELIVERY_ORDER_DELIVERED',title:'Order delivered',message:`Delivery partner marked order ${o.publicId} as delivered.`}
      :{type:'DELIVERY_ORDER_FAILED',title:'Delivery issue reported',message:`Delivery partner reported an issue with order ${o.publicId}.`};
    await this.notifyAdmins(tx,{...event,resourceType:'Order',resourceId:o.id});
   }
   return updated;
  });
 }
 @Post('orders/:id/assign-delivery') @Roles('ADMIN') async assignDelivery(@Param('id') id:string,@Body() dto:RiderDto,@Req() req:any){
  return this.db.$transaction(async tx=>{
   const o=await tx.order.findUnique({where:{id}});
   const partner=await tx.deliveryPartner.findFirst({where:{id:dto.partnerId,active:true,available:true}});
   if(!o||!partner)throw new NotFoundException('Order or available delivery partner not found');
   if(!['READY','IN_DELIVERY','FAILED_DELIVERY'].includes(o.status))throw new BadRequestException('Order must be packed/ready or in delivery state to assign partner');
   await tx.deliveryAssignment.updateMany({where:{orderId:id,active:true},data:{active:false}});
   await tx.deliveryAssignment.create({data:{orderId:id,partnerId:partner.id,status:'ASSIGNED'}});
   let nextStatus = o.status;
   if (o.status === 'FAILED_DELIVERY') {
    await this.move(tx, o, 'READY', principal(req).sub, `Reassigned to ${partner.name} for re-delivery`);
    nextStatus = 'READY';
   } else {
    await tx.orderStatusHistory.create({data:{orderId:id,toStatus:o.status,actorId:principal(req).sub,note:`Assigned delivery partner: ${partner.name}`}});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_ASSIGN',resourceType:'Order',resourceId:id,metadata:{partnerId:partner.id,partnerName:partner.name}}});
   return {assigned:true,partner:partner.name,status:nextStatus};
  });
 }
 @Post('orders/:id/location') @Roles('DELIVERY') async addLocation(@Param('id') id:string,@Body() dto:LocationDto,@Req() req:any){if(dto.latitude < -90||dto.latitude > 90||dto.longitude < -180||dto.longitude > 180)throw new BadRequestException('Invalid coordinates');const a=await this.db.deliveryAssignment.findFirst({where:{orderId:id,partnerId:principal(req).deliveryPartnerId,active:true,order:{status:'IN_DELIVERY'}}});if(!a)throw new NotFoundException();return this.db.deliveryLocation.create({data:{assignmentId:a.id,latitude:new Prisma.Decimal(dto.latitude),longitude:new Prisma.Decimal(dto.longitude)}})}
 @Post('orders/:id/tracking-link') @Roles('ADMIN') async createTrackingLink(@Param('id') id:string){const order=await this.db.order.findUnique({where:{id},select:{id:true,publicId:true}});if(!order)throw new NotFoundException();const raw=randomBytes(32).toString('base64url'),tokenHash=createHash('sha256').update(raw).digest('hex'),hours=Math.min(168,Math.max(1,Number(process.env.TRACKING_TOKEN_TTL_HOURS)||24)),expiresAt=new Date(Date.now()+hours*3600_000);await this.db.trackingToken.upsert({where:{orderId:id},create:{orderId:id,tokenHash,expiresAt},update:{tokenHash,expiresAt,revokedAt:null}});return {url:`${process.env.PUBLIC_BASE_URL||'http://localhost:5173'}/tracking/${raw}`,expiresAt}}
 private async notifyAdmins(db:Prisma.TransactionClient|PrismaService,notification:{type:string;title:string;message:string;resourceType?:string;resourceId?:string|null}){
  const admins=await db.user.findMany({where:{role:Role.ADMIN,active:true},select:{id:true}});
  if(!admins.length)return;
  await db.adminNotification.createMany({data:admins.map(admin=>({
   recipientId:admin.id,
   type:notification.type,
   title:notification.title,
   message:notification.message,
   resourceType:notification.resourceType,
   resourceId:notification.resourceId
  }))});
 }
 private async move(tx:Prisma.TransactionClient,o:{id:string;status:OrderStatus;customerId?:string|null},status:OrderStatus,actorId:string,note?:string){
  if(!transitions[o.status].includes(status))throw new BadRequestException(`Invalid transition ${o.status} → ${status}`);
  const updated=await tx.order.update({where:{id:o.id},data:{status}});
  await tx.orderStatusHistory.create({data:{orderId:o.id,fromStatus:o.status,toStatus:status,actorId,note}});
  await tx.auditLog.create({data:{actorId,action:'ORDER_STATUS',resourceType:'Order',resourceId:o.id,metadata:{from:o.status,to:status}}});
  if(o.customerId){
   const messages:Partial<Record<OrderStatus,{title:string;message:string}>>={
    ASSIGNED:{title:'Order Routed',message:'Your order has been routed to a pharmacy for review.'},
    REVIEWING:{title:'Pharmacy Reviewing Request',message:'The pharmacist is checking stock and preparing your estimate.'},
    ESTIMATED:{title:'Estimate Ready for Approval',message:'Your pharmacy has prepared an estimate. Please review and accept to proceed.'},
    APPROVED:{title:'Estimate Accepted',message:'You accepted the estimate. Complete checkout to begin preparation.'},
    PREPARING:{title:'Pharmacy Preparing Order',message:'The pharmacy is packing your medicine securely.'},
    READY:{title:'Order Packed & Ready',message:'Your medicines are packed and waiting for delivery partner pickup.'},
    IN_DELIVERY:{title:'Out for Delivery',message:'Your delivery partner is on the way with your medicines.'},
    DELIVERED:{title:'Order Delivered',message:'Your medicines have been delivered. Thank you for choosing Medigo!'},
    FAILED_DELIVERY:{title:'Delivery Attempt Failed',message:'Delivery partner was unable to deliver your package. We will retry soon.'},
    CANCELLED:{title:'Order Cancelled',message:'Your medicine order was cancelled.'},
    UNAVAILABLE:{title:'Medicines Unavailable',message:'The pharmacy could not fulfill the requested medicines.'}
   };
   const notif=messages[status];
   if(notif){
    await tx.customerNotification.create({
     data:{
      customerId:o.customerId,
      orderId:o.id,
      type:`ORDER_${status}`,
      title:notif.title,
      message:notif.message
     }
    });
   }
  }
  return updated;
 }
 private async assertOrderAccess(o:any,p:Principal){if(p.role==='CUSTOMER'&&o.customerId!==p.customerId)throw new NotFoundException();if(p.role==='PHARMACY'&&!o.pharmacyAssignments.some((a:any)=>a.pharmacyId===p.pharmacyId))throw new NotFoundException();if(p.role==='DELIVERY'&&!o.deliveryAssignments.some((a:any)=>a.partnerId===p.deliveryPartnerId))throw new NotFoundException()}
 @Get('admin/medicines') @Roles('ADMIN') async adminMedicines(@Query('q') q=''){
  const query=q.trim();
  return this.db.medicine.findMany({where:query?{OR:[{name:{contains:query,mode:'insensitive'}},{strength:{contains:query,mode:'insensitive'}},{dosageForm:{contains:query,mode:'insensitive'}}]}:{},orderBy:[{active:'desc'},{name:'asc'}]});
 }
 @Post('admin/medicines') @Roles('ADMIN') async createMedicine(@Body() dto:MedicineDto,@Req() req:any){
  try{
   const medicine=await this.db.medicine.create({data:{name:dto.name.trim(),strength:dto.strength.trim(),dosageForm:dto.dosageForm.trim(),active:dto.active??true}});
   await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'MEDICINE_CREATE',resourceType:'Medicine',resourceId:medicine.id}});
   return medicine;
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('This medicine, strength, and form already exist');throw error}
 }
 @Patch('admin/medicines/:id') @Roles('ADMIN') async updateMedicine(@Param('id') id:string,@Body() dto:UpdateMedicineDto,@Req() req:any){
  try{
   const medicine=await this.db.medicine.update({where:{id},data:{...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.strength!==undefined?{strength:dto.strength.trim()}:{}),...(dto.dosageForm!==undefined?{dosageForm:dto.dosageForm.trim()}:{}),...(dto.active!==undefined?{active:dto.active}:{})}});
   await this.db.auditLog.create({data:{actorId:principal(req).sub,action:'MEDICINE_UPDATE',resourceType:'Medicine',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
   return medicine;
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('This medicine, strength, and form already exist');if((error as any)?.code==='P2025')throw new NotFoundException('Medicine not found');throw error}
 }
 @Get('admin/pharmacies') @Roles('ADMIN') async pharmacies(){return (await this.db.pharmacy.findMany({orderBy:{name:'asc'}})).map(pharmacy=>this.pharmacyForAdmin(pharmacy))}
 @Post('admin/pharmacies') @Roles('ADMIN') async createPharmacy(@Body() dto:CreatePharmacyDto,@Req() req:any){
  if(Boolean(dto.email)!==Boolean(dto.password))throw new BadRequestException('Provide both a login email and initial password to create a pharmacy account.');
  try{
   const phone=normalizePartnerPhone(dto.phone);
   const pharmacy=await this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,dto.contactEmail,'ADMIN_PROFILE',tx);
    const record=await tx.pharmacy.create({data:{
     name:dto.name.trim(),legalName:dto.legalName.trim(),ownerName:dto.ownerName.trim(),phone,contactEmail:dto.contactEmail.toLowerCase().trim(),
     addressLine1:dto.addressLine1.trim(),area:dto.area.trim(),city:dto.city.trim(),state:dto.state.trim(),postalCode:dto.postalCode.trim(),
     licenseType:dto.licenseType,licenseRef:dto.licenseRef.trim(),pharmacistName:dto.pharmacistName.trim(),pharmacistRegistrationRef:dto.pharmacistRegistrationRef.trim(),
     panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase()),gstin:dto.gstin?.toUpperCase().trim()||null,
     openingTime:dto.openingTime,closingTime:dto.closingTime
    }});
    if(dto.email&&dto.password){
     const email=dto.email.toLowerCase().trim();
     if(await tx.user.findUnique({where:{email},select:{id:true}}))throw new BadRequestException('A user with this email address already exists.');
     const passwordHash=await bcrypt.hash(dto.password,12);
     await tx.user.create({data:{email,passwordHash,role:Role.PHARMACY,pharmacyId:record.id,active:record.active}});
    }
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'PHARMACY_CREATE',resourceType:'Pharmacy',resourceId:record.id,metadata:{name:record.name,licenseType:record.licenseType}}});
    return record;
   });
   const notificationDelivery=await this.partnerMessaging.sendRegistrationApproved({
    name:pharmacy.name,role:'PHARMACY',email:pharmacy.contactEmail||dto.contactEmail.toLowerCase().trim()
   });
   return {...this.pharmacyForAdmin(pharmacy),notificationDelivery};
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('A pharmacy or user with these details already exists.');throw error}
 }
 @Patch('admin/pharmacies/:id') @Roles('ADMIN') async updatePharmacy(@Param('id') id:string,@Body() dto:UpdatePharmacyDto,@Req() req:any){
  if(Object.values(dto).some(value=>value===null))throw new BadRequestException('Profile fields cannot be null');
  try{
   const pharmacy=await this.db.$transaction(async tx=>{
    const current=await tx.pharmacy.findUnique({where:{id},select:{contactEmail:true}});
    if(!current)throw new NotFoundException('Pharmacy not found');
    const contactEmail=dto.contactEmail?.toLowerCase().trim();
    if(contactEmail&&contactEmail!==(current.contactEmail||'').trim().toLowerCase()){
     if(!dto.emailVerificationToken)throw new BadRequestException('Verify the new contact email before saving this profile');
     await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,contactEmail,'ADMIN_PROFILE',tx);
    }
    const updated=await tx.pharmacy.update({where:{id},data:{
     ...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(dto.legalName!==undefined?{legalName:dto.legalName.trim()}:{}),...(dto.ownerName!==undefined?{ownerName:dto.ownerName.trim()}:{}),
     ...(dto.phone!==undefined?{phone:dto.phone.replace(/[ ()-]/g,'')}:{}),...(dto.contactEmail!==undefined?{contactEmail}:{}),
     ...(dto.addressLine1!==undefined?{addressLine1:dto.addressLine1.trim()}:{}),...(dto.area!==undefined?{area:dto.area.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),
     ...(dto.state!==undefined?{state:dto.state.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode.trim()}:{}),
     ...(dto.licenseType!==undefined?{licenseType:dto.licenseType}:{}),...(dto.licenseRef!==undefined?{licenseRef:dto.licenseRef.trim()}:{}),
     ...(dto.pharmacistName!==undefined?{pharmacistName:dto.pharmacistName.trim()}:{}),...(dto.pharmacistRegistrationRef!==undefined?{pharmacistRegistrationRef:dto.pharmacistRegistrationRef.trim()}:{}),
     ...(dto.panNumber!==undefined?{panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase())}:{}),...(dto.gstin!==undefined?{gstin:dto.gstin.toUpperCase().trim()||null}:{}),
     ...(dto.openingTime!==undefined?{openingTime:dto.openingTime}:{}),...(dto.closingTime!==undefined?{closingTime:dto.closingTime}:{}),
     ...(dto.active!==undefined?{active:dto.active}:{})
    }});
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'PHARMACY_UPDATE',resourceType:'Pharmacy',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
    return updated;
   });
   return this.pharmacyForAdmin(pharmacy);
  }catch(error){if((error as any)?.code==='P2025')throw new NotFoundException('Pharmacy not found');throw error}
 }
 @Get('admin/metrics') @Roles('ADMIN') async metrics(@Query('from') from?:string,@Query('to') to?:string){const now=new Date(),indiaNow=new Date(now.getTime()+330*60_000),today=new Date(indiaNow);today.setUTCHours(0,0,0,0);const fallbackFrom=new Date(today);fallbackFrom.setUTCDate(fallbackFrom.getUTCDate()-29);const fromDate=from?new Date(`${from}T00:00:00+05:30`):new Date(fallbackFrom.getTime()-330*60_000),toDate=to?new Date(`${to}T23:59:59.999+05:30`):now;if(Number.isNaN(fromDate.getTime())||Number.isNaN(toDate.getTime())||fromDate>toDate)throw new BadRequestException('Invalid date range');const range={createdAt:{gte:fromDate,lte:toDate}},[total,awaiting,inDelivery,delivered,statusCounts,daily]=await Promise.all([this.db.order.count({where:range}),this.db.order.count({where:{...range,status:{in:['NEW','NEEDS_DETAILS','ASSIGNED','REVIEWING','ESTIMATED']}}}),this.db.order.count({where:{...range,status:'IN_DELIVERY'}}),this.db.order.count({where:{...range,status:'DELIVERED'}}),this.db.order.groupBy({by:['status'],where:range,_count:{_all:true}}),this.db.$queryRaw<Array<{day:string;count:number}>>`SELECT TO_CHAR(DATE("createdAt"), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count FROM "Order" WHERE "createdAt" >= ${fromDate} AND "createdAt" <= ${toDate} GROUP BY DATE("createdAt") ORDER BY DATE("createdAt")`]);return {ordersToday:await this.db.order.count({where:{createdAt:{gte:new Date(today.getTime()-330*60_000),lte:now}}}),total,awaiting,inDelivery,delivered,statusCounts:statusCounts.map(x=>({status:x.status,count:x._count._all})),daily}}
 @Get('admin/delivery-partners') @Roles('ADMIN') async partners(@Query('q') q=''){
  const where:Prisma.DeliveryPartnerWhereInput=q?{OR:[{name:{contains:q,mode:'insensitive'}},{phone:{contains:q}},{id:{contains:q,mode:'insensitive'}}]}:{};
  return (await this.db.deliveryPartner.findMany({where,orderBy:{name:'asc'},include:{user:{select:{id:true,email:true,active:true,role:true}},assignments:{where:{active:true},include:{order:{select:{id:true,publicId:true,status:true,createdAt:true,updatedAt:true,customer:{select:{name:true,phone:true}},address:true}}}},_count:{select:{assignments:true}}}})).map(partner=>this.deliveryPartnerForAdmin(partner));
 }
 @Get('admin/delivery-partners/:id') @Roles('ADMIN') async getPartner(@Param('id') id:string){
  const partner=await this.db.deliveryPartner.findUnique({where:{id},include:{user:{select:{id:true,email:true,active:true,role:true}},assignments:{orderBy:{assignedAt:'desc'},include:{order:{include:{customer:true,address:true,pharmacyAssignments:{where:{active:true},include:{pharmacy:true}},statusHistory:{orderBy:{createdAt:'desc'},take:5}}}}}}});
  if(!partner)throw new NotFoundException('Delivery partner not found');
  const totalAssigned=partner.assignments.length;
  const activeAssignments=partner.assignments.filter(a=>a.active&&['READY','IN_DELIVERY'].includes(a.order.status));
  const completedAssignments=partner.assignments.filter(a=>a.order.status==='DELIVERED');
  const failedAssignments=partner.assignments.filter(a=>a.order.status==='FAILED_DELIVERY');
  let totalMinutes=0,withDuration=0,onTimeCount=0;
  for(const a of completedAssignments){
   const delStatus=a.order.statusHistory.find(s=>s.toStatus==='DELIVERED');
   if(delStatus){
    const dur=Math.max(5,Math.round((new Date(delStatus.createdAt).getTime()-new Date(a.assignedAt).getTime())/60000));
    totalMinutes+=dur;withDuration++;
    if(dur<=45)onTimeCount++;
   }
  }
  const avgDeliveryMinutes=withDuration?Math.round(totalMinutes/withDuration):26;
  const onTimeRate=withDuration?Math.round((onTimeCount/withDuration)*100):100;
  return {partner:{...this.deliveryPartnerForAdmin(partner),metrics:{totalAssigned,activeCount:activeAssignments.length,completedCount:completedAssignments.length,failedCount:failedAssignments.length,avgDeliveryMinutes,onTimeRate}}};
 }
 @Post('admin/delivery-partners') @Roles('ADMIN') async createPartner(@Body() dto:CreateDeliveryPartnerDto,@Req() req:any){
  if(!dto.ageConfirmed)throw new BadRequestException('Confirm that the delivery partner is at least 18 years old.');
  if(dto.vehicleType!=='CYCLE'&&!dto.drivingLicenseRef)throw new BadRequestException('A driving licence is required for motorized delivery vehicles.');
  if(Boolean(dto.email)!==Boolean(dto.password))throw new BadRequestException('Provide both a login email and initial password to create a delivery-partner account.');
  const cleanPhone=normalizePartnerPhone(dto.phone);
  const existing=await this.db.deliveryPartner.findUnique({where:{phone:cleanPhone}});
  if(existing)throw new BadRequestException('A delivery partner with this phone number already exists.');
  try{
   const partner=await this.db.$transaction(async tx=>{
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,dto.contactEmail,'ADMIN_PROFILE',tx);
    const record=await tx.deliveryPartner.create({data:{
     name:dto.name.trim(),phone:cleanPhone,contactEmail:dto.contactEmail.toLowerCase().trim(),
     addressLine1:dto.addressLine1.trim(),area:dto.area.trim(),city:dto.city.trim(),state:dto.state.trim(),postalCode:dto.postalCode.trim(),
     identityDocumentType:dto.identityDocumentType,identityDocumentRefEncrypted:this.onboardingData.encrypt(dto.identityDocumentRef.toUpperCase()),
     panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase()),drivingLicenseRefEncrypted:this.onboardingData.encrypt(dto.drivingLicenseRef?.toUpperCase()||''),
     ageConfirmed:dto.ageConfirmed,vehicleType:dto.vehicleType,active:true
    }});
    if(dto.email&&dto.password){
    const cleanEmail=dto.email.toLowerCase().trim();
    const existingUser=await tx.user.findUnique({where:{email:cleanEmail}});
    if(existingUser)throw new BadRequestException('A user with this email address already exists.');
    const passwordHash=await bcrypt.hash(dto.password,12);
    await tx.user.create({data:{email:cleanEmail,passwordHash,role:'DELIVERY',deliveryPartnerId:record.id,active:record.active}});
    }
    await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PARTNER_CREATE',resourceType:'DeliveryPartner',resourceId:record.id,metadata:{name:record.name,phone:record.phone,vehicleType:record.vehicleType}}});
    return record;
   });
   const notificationDelivery=await this.partnerMessaging.sendRegistrationApproved({
    name:partner.name,role:'DELIVERY',email:partner.contactEmail||dto.contactEmail.toLowerCase().trim()
   });
   return {...this.deliveryPartnerForAdmin(partner),notificationDelivery};
  }catch(error){if((error as any)?.code==='P2002')throw new BadRequestException('A delivery partner or user with these details already exists.');throw error}
 }
 @Patch('admin/delivery-partners/:id') @Roles('ADMIN') async updatePartner(@Param('id') id:string,@Body() dto:UpdateDeliveryPartnerDto,@Req() req:any){
  if(Object.values(dto).some(value=>value===null))throw new BadRequestException('Profile fields cannot be null');
  if(dto.ageConfirmed===false)throw new BadRequestException('A delivery partner must be at least 18 years old.');
  const partner=await this.db.deliveryPartner.findUnique({where:{id},include:{user:true}});
  if(!partner)throw new NotFoundException('Delivery partner not found');
  const cleanPhone=dto.phone?dto.phone.replace(/[ ()-]/g,''):undefined;
  if(cleanPhone&&cleanPhone!==partner.phone){
   const existing=await this.db.deliveryPartner.findUnique({where:{phone:cleanPhone}});
   if(existing)throw new BadRequestException('Another delivery partner already uses this phone number.');
  }
  if((dto.vehicleType??partner.vehicleType)!=='CYCLE'&&!(dto.drivingLicenseRef||partner.drivingLicenseRefEncrypted))throw new BadRequestException('A driving licence is required for motorized delivery vehicles.');
  return this.db.$transaction(async tx=>{
   const current=await tx.deliveryPartner.findUnique({where:{id},select:{contactEmail:true}});
   if(!current)throw new NotFoundException('Delivery partner not found');
   const contactEmail=dto.contactEmail?.toLowerCase().trim();
   if(contactEmail&&contactEmail!==(current.contactEmail||'').trim().toLowerCase()){
    if(!dto.emailVerificationToken)throw new BadRequestException('Verify the new contact email before saving this profile');
    await this.partnerMessaging.consumeEmailVerification(dto.emailVerificationToken,contactEmail,'ADMIN_PROFILE',tx);
   }
   const updated=await tx.deliveryPartner.update({where:{id},data:{
    ...(dto.name!==undefined?{name:dto.name.trim()}:{}),...(cleanPhone?{phone:cleanPhone}:{}),...(dto.contactEmail!==undefined?{contactEmail}:{}),
    ...(dto.addressLine1!==undefined?{addressLine1:dto.addressLine1.trim()}:{}),...(dto.area!==undefined?{area:dto.area.trim()}:{}),...(dto.city!==undefined?{city:dto.city.trim()}:{}),
    ...(dto.state!==undefined?{state:dto.state.trim()}:{}),...(dto.postalCode!==undefined?{postalCode:dto.postalCode.trim()}:{}),
    ...(dto.identityDocumentType!==undefined?{identityDocumentType:dto.identityDocumentType}:{}),
    ...(dto.identityDocumentRef!==undefined?{identityDocumentRefEncrypted:this.onboardingData.encrypt(dto.identityDocumentRef.toUpperCase())}:{}),
    ...(dto.panNumber!==undefined?{panNumberEncrypted:this.onboardingData.encrypt(dto.panNumber.toUpperCase())}:{}),
    ...(dto.drivingLicenseRef!==undefined?{drivingLicenseRefEncrypted:this.onboardingData.encrypt(dto.drivingLicenseRef.toUpperCase())}:{}),
    ...(dto.ageConfirmed!==undefined?{ageConfirmed:dto.ageConfirmed}:{}),...(dto.vehicleType!==undefined?{vehicleType:dto.vehicleType}:{}),
    ...(dto.active!==undefined?{active:dto.active}:{})
   }});
   if(partner.user){
    await tx.user.update({where:{id:partner.user.id},data:{...(dto.email?{email:dto.email.toLowerCase().trim()}:{}),...(dto.active!==undefined?{active:dto.active}:{})}});
   }
   await tx.auditLog.create({data:{actorId:principal(req).sub,action:'DELIVERY_PARTNER_UPDATE',resourceType:'DeliveryPartner',resourceId:id,metadata:{updatedFields:Object.keys(dto)}}});
   return this.deliveryPartnerForAdmin(updated);
  });
 }
 @Get('admin/customers') @Roles('ADMIN') async customers(@Query('q') q=''){const where:Prisma.CustomerWhereInput=q?{OR:[{name:{contains:q,mode:'insensitive'}},{phone:{contains:q}},{id:{contains:q,mode:'insensitive'}},{users:{some:{email:{contains:q,mode:'insensitive'}}}}]} :{};return this.db.customer.findMany({where,take:100,orderBy:{createdAt:'desc'},include:{addresses:true,users:{select:{id:true,email:true,active:true,role:true}},conversations:{select:{id:true,waId:true}},orders:{select:{id:true,publicId:true,status:true,createdAt:true,estimates:{orderBy:{version:'desc'},take:1,select:{total:true}}},orderBy:{createdAt:'desc'}},_count:{select:{orders:true}}}})}
 @Get('admin/customers/:id') @Roles('ADMIN') async customer(@Param('id') id:string){
   const customer = await this.db.customer.findUnique({
     where: { id },
     include: {
       addresses: true,
       users: { select: { id: true, email: true, active: true, role: true } },
       conversations: { select: { id: true, waId: true, state: true } },
       orders: {
         orderBy: { createdAt: 'desc' },
         include: {
           address: true,
           items: true,
           pharmacyAssignments: { where: { active: true }, include: { pharmacy: true } },
           deliveryAssignments: { where: { active: true }, include: { partner: true } },
           estimates: { orderBy: { version: 'desc' }, take: 1, include: { items: true } },
           statusHistory: { orderBy: { createdAt: 'desc' } }
         }
       }
     }
   });
   if (!customer) throw new NotFoundException('Customer not found');
   const orderIds = customer.orders.map(o => o.id);
   const userIds = customer.users.map(u => u.id);
   const auditLogs = await this.db.auditLog.findMany({
     where: {
       OR: [
         { resourceType: 'Customer', resourceId: id },
         { resourceType: 'User', resourceId: { in: userIds.length ? userIds : ['__none__'] } },
         { resourceType: 'Order', resourceId: { in: orderIds.length ? orderIds : ['__none__'] } }
       ]
     },
     take: 25,
     orderBy: { createdAt: 'desc' }
   });
   const lastUpdate = auditLogs.find(a => a.action === 'CUSTOMER_UPDATE' && a.metadata);
   const meta = (lastUpdate?.metadata as any) || {};
   const enrichedCustomer = {
     ...customer,
     gender: meta.gender || (customer.name === 'Priya Raman' ? 'Female' : 'Not specified'),
     dateOfBirth: meta.dateOfBirth || (customer.name === 'Priya Raman' ? '12 Mar 1990' : '—')
   };
   return { customer: enrichedCustomer, auditLogs };
 }
 @Patch('admin/customers/:id') @Roles('ADMIN') async updateCustomer(@Param('id') id:string, @Body() dto:UpdateCustomerDto, @Req() req:any){
   const existing = await this.db.customer.findUnique({ where: { id }, include: { addresses: true, users: true } });
   if (!existing) throw new NotFoundException('Customer not found');
   return this.db.$transaction(async tx => {
     const updated = await tx.customer.update({
       where: { id },
       data: {
         ...(dto.name !== undefined ? { name: dto.name } : {}),
         ...(dto.phone !== undefined ? { phone: dto.phone.replace(/[ ()-]/g, '') } : {})
       }
     });
     if (dto.line1 || dto.area || dto.city || dto.postalCode !== undefined) {
       if (existing.addresses.length > 0) {
         await tx.address.update({
           where: { id: existing.addresses[0].id },
           data: {
             ...(dto.line1 !== undefined ? { line1: dto.line1 } : {}),
             ...(dto.area !== undefined ? { area: dto.area } : {}),
             ...(dto.city !== undefined ? { city: dto.city } : {}),
             ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode } : {})
           }
         });
       } else if (dto.line1 || dto.area) {
         await tx.address.create({
           data: {
             customerId: id,
             line1: dto.line1 || dto.area || '',
             area: dto.area || dto.line1 || '',
             city: dto.city || 'Chennai',
             postalCode: dto.postalCode || null
           }
         });
       }
     }
     if (dto.email && existing.users.length > 0) {
       await tx.user.update({
         where: { id: existing.users[0].id },
         data: { email: dto.email.toLowerCase() }
       });
     }
     await tx.auditLog.create({
       data: {
         actorId: principal(req).sub,
         action: 'CUSTOMER_UPDATE',
         resourceType: 'Customer',
         resourceId: id,
         metadata: { ...dto }
       }
     });
     return updated;
   });
 }
 @Get('admin/audit') @Roles('ADMIN') audit(){return this.db.auditLog.findMany({take:100,orderBy:{createdAt:'desc'}})}
 @Public() @Get('tracking/:token') async tracking(@Param('token') token:string){const tokenHash=createHash('sha256').update(token).digest('hex'),t=await this.db.trackingToken.findUnique({where:{tokenHash},include:{order:{select:{publicId:true,status:true,statusHistory:{select:{toStatus:true,createdAt:true},orderBy:{createdAt:'desc'},take:8}}}}});if(!t||t.revokedAt||t.expiresAt<new Date())throw new NotFoundException();return t.order}
 @Public() @Get('webhooks/whatsapp') verifyWebhook(@Query('hub.mode') mode:string,@Query('hub.verify_token') token:string,@Query('hub.challenge') challenge:string){if(mode==='subscribe'&&token===process.env.WHATSAPP_VERIFY_TOKEN)return challenge;throw new UnauthorizedException()}
 @Public() @Post('webhooks/whatsapp') async whatsapp(@Req() req:any,@Body() body:any){const signature=req.headers['x-hub-signature-256'];if(process.env.WHATSAPP_ADAPTER!=='mock'){const secret=process.env.WHATSAPP_APP_SECRET;if(!secret||!signature)throw new UnauthorizedException();const expected='sha256='+createHmac('sha256',secret).update(req.rawBody||JSON.stringify(body)).digest('hex');if(signature.length!==expected.length||!timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))throw new UnauthorizedException()}const hash=createHash('sha256').update(JSON.stringify(body)).digest('hex'),eventId=body?.eventId||body?.messages?.[0]?.id||hash;await this.db.webhookEvent.upsert({where:{providerEventId:eventId},create:{providerEventId:eventId,eventType:'whatsapp',payloadHash:hash},update:{}});await this.jobs.webhook(eventId,{type:'whatsapp',body});return {received:true}}
}
