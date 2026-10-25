import { AppController, transitions } from './app.controller';
import { createHash } from 'crypto';
describe('order transition rules',()=>{
 it('allows only the estimate approval path to preparation',()=>{expect(transitions.ESTIMATED).toContain('APPROVED');expect(transitions.ESTIMATED).not.toContain('PREPARING');expect(transitions.APPROVED).toContain('PREPARING')});
 it('makes terminal order states non-transitionable',()=>{expect(transitions.DELIVERED).toHaveLength(0);expect(transitions.CANCELLED).toHaveLength(0);expect(transitions.UNAVAILABLE).toHaveLength(0)});
 it('routes a ready order through active delivery',()=>{expect(transitions.READY).toEqual(expect.arrayContaining(['IN_DELIVERY','CANCELLED']))});
 it('records failed delivery as a distinct terminal delivery outcome',()=>{expect(transitions.IN_DELIVERY).toContain('FAILED_DELIVERY')});
 it('does not allow a stale concurrent transition to overwrite the current order status',async()=>{
  const tx:any={order:{updateMany:jest.fn().mockResolvedValue({count:0})}};
  const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect((controller as any).move(tx,{id:'order-1',status:'READY'},'IN_DELIVERY','partner-user')).rejects.toThrow('order changed');
  expect(tx.order.updateMany).toHaveBeenCalledWith({where:{id:'order-1',status:'READY'},data:{status:'IN_DELIVERY'}});
 });
 it('includes the completed delivery partner on delivered order details',async()=>{
  const completedAssignment={active:false,partner:{id:'partner-1',name:'Vikram Sethi',phone:'+919840166542'}};
  const order={id:'order-1',status:'DELIVERED',customerId:'customer-1',pharmacyAssignments:[],deliveryAssignments:[completedAssignment]};
  const db:any={order:{findUnique:jest.fn().mockResolvedValue(order)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  const result=await controller.getOrder('order-1',{user:{role:'ADMIN',sub:'admin-1'}});

  expect(result.deliveryAssignments).toEqual([completedAssignment]);
 });
});

describe('admin customer support updates',()=>{
 it('resolves a query, stores feedback, audits the action, and notifies the customer',async()=>{
  const query={id:'query-1',customerId:'customer-1'};
  const updated={...query,status:'RESOLVED',feedback:'We have addressed your concern.'};
  const db:any={
   customerSupportMessage:{
    findUnique:jest.fn().mockResolvedValue(query),
    update:jest.fn().mockResolvedValue(updated)
   },
   auditLog:{create:jest.fn().mockResolvedValue({})},
   customerNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.updateCustomerSupportQuery('query-1',{
   status:'RESOLVED',feedback:'  We have addressed your concern.  '
  },{user:{sub:'admin-1'}})).resolves.toBe(updated);

  expect(db.customerSupportMessage.update).toHaveBeenCalledWith({
   where:{id:'query-1'},
   data:{status:'RESOLVED',feedback:'We have addressed your concern.',feedbackSentAt:expect.any(Date),resolvedAt:expect.any(Date)}
  });
  expect(db.customerNotification.create).toHaveBeenCalledWith({data:{
   customerId:'customer-1',type:'SUPPORT_RESPONSE',title:'Response to your support query',message:'We have addressed your concern.'
  }});
  expect(db.auditLog.create).toHaveBeenCalledWith({data:{
   actorId:'admin-1',action:'CUSTOMER_SUPPORT_UPDATE',resourceType:'CustomerSupportMessage',resourceId:'query-1',
   metadata:{status:'RESOLVED',feedbackSent:true}
  }});
 });

 it('reopens a query and clears its resolved timestamp',async()=>{
  const query={id:'query-1',customerId:'customer-1'};
  const db:any={
   customerSupportMessage:{
    findUnique:jest.fn().mockResolvedValue(query),
    update:jest.fn().mockResolvedValue({...query,status:'OPEN'})
   },
   auditLog:{create:jest.fn().mockResolvedValue({})},
   customerNotification:{create:jest.fn().mockResolvedValue({})}
  };
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await controller.updateCustomerSupportQuery('query-1',{status:'OPEN'},{user:{sub:'admin-1'}});

  expect(db.customerSupportMessage.update).toHaveBeenCalledWith({
   where:{id:'query-1'},data:{status:'OPEN',resolvedAt:null}
  });
  expect(db.customerNotification.create).not.toHaveBeenCalled();
 });
});

describe('admin registration review details',()=>{
 it('returns all submitted delivery verification fields decrypted and omits encrypted storage columns',async()=>{
  const applications=[
   {
    id:'application-1',role:'DELIVERY',name:'Vikram Sethi',phone:'+919840166542',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted-id',
    panNumberEncrypted:'encrypted-pan',drivingLicenseRefEncrypted:'encrypted-license',
    user:{email:'vikram@example.test'}
   },
   {
    id:'application-2',role:'PHARMACY',name:'Apollo contact',organizationName:'Apollo Pharmacy',
    identityDocumentRefEncrypted:null,panNumberEncrypted:null,drivingLicenseRefEncrypted:null,
    user:{email:'pharmacy@example.test'}
   }
  ];
  const db:any={registrationApplication:{findMany:jest.fn().mockResolvedValue(applications)}};
  const onboardingData:any={decrypt:jest.fn((value:string|null)=>value?`revealed-${value}`:'')};
  const controller=new AppController(db,{} as any,{} as any,{} as any,onboardingData,{} as any);

  const result=await controller.registrations();

  expect(result[0]).toMatchObject({
   identityDocumentRef:'revealed-encrypted-id',
   panNumber:'revealed-encrypted-pan',
   drivingLicenseRef:'revealed-encrypted-license',
   user:{email:'vikram@example.test'}
  });
  expect(result[0]).not.toHaveProperty('identityDocumentRefEncrypted');
  expect(result[0]).not.toHaveProperty('panNumberEncrypted');
  expect(result[1]).not.toHaveProperty('panNumber');
  expect(onboardingData.decrypt).toHaveBeenCalledTimes(3);
 });
});

describe('admin notification history and read state',()=>{
 it('returns the requested history page together with total and unread counts',async()=>{
  const data=[{id:'notification-51',readAt:new Date()}];
  const db:any={adminNotification:{
   findMany:jest.fn().mockResolvedValue(data),
   count:jest.fn().mockResolvedValueOnce(76).mockResolvedValueOnce(4)
  }};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.adminNotifications({user:{sub:'admin-1'}},'2','50')).resolves.toEqual({
   data,total:76,page:2,limit:50,unreadCount:4
  });
  expect(db.adminNotification.findMany).toHaveBeenCalledWith({
   where:{recipientId:'admin-1'},orderBy:{createdAt:'desc'},skip:50,take:50
  });
 });

 it('marks all unread notifications for the signed-in admin and returns the affected count',async()=>{
  const db:any={adminNotification:{updateMany:jest.fn().mockResolvedValue({count:3})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);

  await expect(controller.markAllAdminNotificationsRead({user:{sub:'admin-1'}})).resolves.toEqual({updated:3});
  expect(db.adminNotification.updateMany).toHaveBeenCalledWith({
   where:{recipientId:'admin-1',readAt:null},data:{readAt:expect.any(Date)}
  });
 });
});

describe('admin password recovery',()=>{
 it('keeps email recovery responses generic when the account is missing or email delivery fails',async()=>{
  const db:any={user:{findFirst:jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({id:'admin-1'})}};
  const messaging:any={sendEmailOtp:jest.fn().mockRejectedValue(new Error('SMTP unavailable'))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);
  jest.spyOn((controller as any).logger,'error').mockImplementation(()=>undefined);

  const missingAccount=await controller.sendAdminPasswordReset({email:'unknown@example.test'});
  const deliveryFailure=await controller.sendAdminPasswordReset({email:'admin@example.test'});

  expect(missingAccount).toEqual(deliveryFailure);
  expect(messaging.sendEmailOtp).toHaveBeenCalledWith('admin@example.test','ADMIN_PASSWORD_RESET');
 });

 it('updates only an active admin password after consuming its email verification',async()=>{
  const tx:any={
   user:{findFirst:jest.fn().mockResolvedValue({id:'admin-1'}),update:jest.fn().mockResolvedValue({})},
   auditLog:{create:jest.fn().mockResolvedValue({})}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const messaging:any={consumeEmailVerification:jest.fn().mockResolvedValue(undefined)};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);

  await expect(controller.completeAdminPasswordReset({
   email:' ADMIN@EXAMPLE.TEST ',
   verificationToken:'verified-reset-token',
   password:'Admin-recovery-123'
  })).resolves.toEqual({updated:true,message:'Admin password updated. Sign in with your new password.'});

  expect(tx.user.findFirst).toHaveBeenCalledWith({where:{email:'admin@example.test',role:'ADMIN',active:true},select:{id:true}});
  expect(messaging.consumeEmailVerification).toHaveBeenCalledWith('verified-reset-token','admin@example.test','ADMIN_PASSWORD_RESET',tx);
  const update = tx.user.update.mock.calls[0][0];
  expect(update.where).toEqual({id:'admin-1'});
  expect(update.data.passwordHash).not.toBe('Admin-recovery-123');
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:{actorId:'admin-1',action:'ADMIN_PASSWORD_RESET',resourceType:'User',resourceId:'admin-1'}});
 });
});

describe('delivery partner profile and availability',()=>{
 const profile={id:'partner-1',name:'Driver',phone:'+910000000000',addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'CYCLE',profilePhotoKey:null,profilePhotoUpdatedAt:null,active:true,available:true,user:{email:'driver@example.test',active:true}};
 it('returns the signed-in partner profile and photo metadata without exposing sensitive identity details',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(profile)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'partner-1'}})).resolves.toEqual({
   id:'partner-1',name:'Driver',phone:'+910000000000',email:'driver@example.test',addressLine1:'1 Main Road',
   area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'CYCLE',
   profilePhotoUrl:null,profilePhotoUpdatedAt:null,active:true,available:true
  });
  expect(db.deliveryPartner.findUnique).toHaveBeenCalledWith({where:{id:'partner-1'},select:{
   id:true,name:true,phone:true,addressLine1:true,area:true,city:true,state:true,postalCode:true,vehicleType:true,
   profilePhotoKey:true,profilePhotoUpdatedAt:true,active:true,available:true,user:{select:{email:true,active:true}}
  }  });
 });

 describe('delivery partner registration and profile updates',()=>{
  it('does not allow the generic signup contract to create incomplete delivery applications',async()=>{
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.signup({role:'DELIVERY'} as any)).rejects.toThrow('complete delivery registration form');
  });
  it('requires a driving licence for E-bike and Two-wheeler applications only',async()=>{
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.registerDeliveryPartner({
    email:'driver@example.test',password:'secure-pass-123',name:'Driver Name',phone:'+919876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'E_BIKE',panNumber:'ABCDE1234F',identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',
    ageConfirmed:true,emailVerificationToken:'verified-email-token-123456'
   } as any)).rejects.toThrow('A driving licence is required');
  });
  it('rejects local-only email domains before attempting OTP delivery',async()=>{
   const messaging={sendEmailOtp:jest.fn()};
   const controller=new AppController({} as any,{} as any,{} as any,{} as any,{} as any,messaging as any);
   await expect(controller.sendRegistrationOtp({email:'delivery@medigo.local'} as any)).rejects.toThrow('cannot receive verification messages');
   expect(messaging.sendEmailOtp).not.toHaveBeenCalled();
  });
  it('rejects self-registration when the phone is already on a pending delivery application',async()=>{
   const db:any={
    user:{findUnique:jest.fn().mockResolvedValue(null)},
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    registrationApplication:{findFirst:jest.fn().mockResolvedValue({id:'existing-application'})}
   };
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.registerDeliveryPartner({
    email:'new-driver@example.test',password:'secure-pass-123',name:'Driver Name',phone:'9876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'CYCLE',panNumber:'ABCDE1234F',identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',
    ageConfirmed:true,emailVerificationToken:'verified-email-token-123456'
   } as any)).rejects.toThrow('already awaiting approval');
   expect(db.registrationApplication.findFirst).toHaveBeenCalledWith({where:{role:'DELIVERY',status:'PENDING',phone:'+919876543210'},select:{id:true}});
  });
  it('stores every delivery registration field for the pending approval flow',async()=>{
   const tx:any={
    user:{create:jest.fn().mockResolvedValue({id:'user-1'})},
    registrationApplication:{create:jest.fn().mockResolvedValue({id:'application-1'})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={
    user:{findUnique:jest.fn().mockResolvedValue(null)},
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    registrationApplication:{findFirst:jest.fn().mockResolvedValue(null)},
    $transaction:jest.fn((callback:any)=>callback(tx))
   };
   const messaging:any={consumeEmailVerification:jest.fn().mockResolvedValue(undefined)};
   const onboarding:any={encrypt:jest.fn((value:string)=>`encrypted:${value}`)};
   const controller=new AppController(db,{} as any,{} as any,{} as any,onboarding,messaging);
   const result=await controller.registerDeliveryPartner({
    email:'driver@example.test',password:'secure-pass-123',name:'Driver Name',phone:'9876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',panNumber:'abcde1234f',identityDocumentType:'AADHAAR',
    identityDocumentRef:'123456789012',drivingLicenseRef:'DL-12345678',ageConfirmed:true,
    emailVerificationToken:'verified-email-token-123456'
   } as any);
   expect(result).toMatchObject({pendingApproval:true});
   expect(db.user.findUnique).toHaveBeenCalledWith({where:{email:'driver@example.test'},select:{id:true}});
   expect(messaging.consumeEmailVerification).toHaveBeenCalledWith('verified-email-token-123456','driver@example.test','PUBLIC_REGISTRATION',tx);
   expect(tx.registrationApplication.create).toHaveBeenCalledWith({data:expect.objectContaining({
    userId:'user-1',role:'DELIVERY',name:'Driver Name',phone:'+919876543210',addressLine1:'1 Main Road',
    area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'TWO_WHEELER',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted:123456789012',
    panNumberEncrypted:'encrypted:ABCDE1234F',drivingLicenseRefEncrypted:'encrypted:DL-12345678',ageConfirmed:true
   })});
   expect(tx.user.create.mock.calls[0][0].data).toMatchObject({email:'driver@example.test',role:'DELIVERY',active:false});
  });
  it('prevents admins from creating a profile for an already-pending delivery application',async()=>{
   const db:any={
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)},
    registrationApplication:{findFirst:jest.fn().mockResolvedValue({id:'application-1'})}
   };
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.createPartner({
    name:'Driver Name',phone:'9876543210',contactEmail:'driver@example.test',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    identityDocumentType:'AADHAAR',identityDocumentRef:'123456789012',panNumber:'ABCDE1234F',
    ageConfirmed:true,vehicleType:'CYCLE',emailVerificationToken:'verified-email-token-123456'
   } as any,{user:{sub:'admin-1'}})).rejects.toThrow('pending delivery application');
   expect(db.registrationApplication.findFirst).toHaveBeenCalledWith({where:{
    role:'DELIVERY',status:'PENDING',
    OR:[{phone:'+919876543210'},{user:{is:{email:'driver@example.test'}}}]
   },select:{id:true}});
  });
  it('moves the complete pending application into the partner profile when approved',async()=>{
   const application={
    id:'application-1',userId:'user-1',role:'DELIVERY',name:'Driver Name',phone:'+919876543210',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    vehicleType:'TWO_WHEELER',identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted:id',
    panNumberEncrypted:'encrypted:pan',drivingLicenseRefEncrypted:'encrypted:licence',ageConfirmed:true,
    status:'PENDING',user:{id:'user-1',email:'driver@example.test'}
   };
   const tx:any={
    registrationApplication:{updateMany:jest.fn().mockResolvedValue({count:1}),findUnique:jest.fn().mockResolvedValue(application)},
    deliveryPartner:{create:jest.fn().mockResolvedValue({id:'partner-1'})},
    user:{update:jest.fn().mockResolvedValue({})},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const db:any={registrationApplication:{findUnique:jest.fn().mockResolvedValue(application)},$transaction:jest.fn((callback:any)=>callback(tx))};
   const messaging:any={sendRegistrationApproved:jest.fn().mockResolvedValue({sent:true})};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,messaging);
   await controller.reviewRegistration('application-1','approve',{user:{sub:'admin-1'}});
   expect(tx.deliveryPartner.create).toHaveBeenCalledWith({data:{
    name:'Driver Name',phone:'+919876543210',contactEmail:'driver@example.test',
    addressLine1:'1 Main Road',area:'Adyar',city:'Chennai',state:'Tamil Nadu',postalCode:'600001',
    identityDocumentType:'AADHAAR',identityDocumentRefEncrypted:'encrypted:id',panNumberEncrypted:'encrypted:pan',
    drivingLicenseRefEncrypted:'encrypted:licence',ageConfirmed:true,vehicleType:'TWO_WHEELER'
   }});
   expect(tx.user.update).toHaveBeenCalledWith({where:{id:'user-1'},data:{deliveryPartnerId:'partner-1',active:true}});
  });
  it('updates only editable delivery profile fields and keeps email outside the update contract',async()=>{
   const current={id:'partner-1',phone:'+919876543210',drivingLicenseRefEncrypted:null,active:true};
   const saved={id:'partner-1',name:'Updated Driver',phone:'+919876543210',addressLine1:'1 Main Road',area:'Adyar',city:'Madurai',state:'Tamil Nadu',postalCode:'600001',vehicleType:'CYCLE',profilePhotoKey:null,profilePhotoUpdatedAt:null,active:true,available:false,user:{email:'driver@example.test',active:true}};
   const tx:any={deliveryPartner:{update:jest.fn().mockResolvedValue({})},auditLog:{create:jest.fn().mockResolvedValue({})}};
   const db:any={$transaction:jest.fn((callback:any)=>callback(tx)),deliveryPartner:{findUnique:jest.fn().mockResolvedValueOnce(current).mockResolvedValueOnce(saved)}};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.updateDeliveryProfile({name:'Updated Driver',city:'Madurai'},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toMatchObject({name:'Updated Driver',email:'driver@example.test'});
   expect(tx.deliveryPartner.update).toHaveBeenCalledWith({where:{id:'partner-1'},data:{name:'Updated Driver',city:'Madurai'}});
  });
  it('validates profile image bytes, replaces the stored image, and supports authenticated removal',async()=>{
   const storage:any={write:jest.fn().mockResolvedValue(undefined),read:jest.fn(),remove:jest.fn().mockResolvedValue(undefined)};
   const tx:any={deliveryPartner:{update:jest.fn().mockResolvedValue({id:'partner-1'})},auditLog:{create:jest.fn().mockResolvedValue({})}};
   const db:any={
    deliveryPartner:{findUnique:jest.fn().mockResolvedValue({profilePhotoKey:'old-photo-key',active:true})},
    $transaction:jest.fn((callback:any)=>callback(tx))
   };
   const controller=new AppController(db,{} as any,{} as any,storage,{} as any,{} as any);
   const uploaded=await controller.uploadDeliveryProfilePhoto({buffer:Buffer.from([0xff,0xd8,0xff,0x00]),mimetype:'image/jpeg',originalname:'driver.jpg',size:4},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}});
   expect(uploaded).toMatchObject({id:'partner-1',profilePhotoUrl:'/delivery/profile/photo'});
   expect(storage.write).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{32}$/),Buffer.from([0xff,0xd8,0xff,0x00]));
   expect(storage.remove).toHaveBeenCalledWith('old-photo-key');
   expect(tx.deliveryPartner.update).toHaveBeenCalledWith({where:{id:'partner-1'},data:{profilePhotoKey:expect.any(String),profilePhotoUpdatedAt:expect.any(Date)},select:{id:true}});
   db.deliveryPartner.findUnique.mockResolvedValue({profilePhotoKey:'saved-photo-key',active:true});
   await expect(controller.removeDeliveryProfilePhoto({user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({removed:true});
   expect(storage.remove).toHaveBeenLastCalledWith('saved-photo-key');
  });
  it('serves the same persisted profile-photo URL after a new authenticated profile read',async()=>{
   const photoDate=new Date('2026-10-24T06:00:00.000Z');
   const savedProfile={...profile,profilePhotoKey:'persisted-photo-key',profilePhotoUpdatedAt:photoDate};
   const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(savedProfile)}};
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.deliveryProfile({user:{deliveryPartnerId:'partner-1'}})).resolves.toMatchObject({
    profilePhotoUrl:'/delivery/profile/photo',profilePhotoUpdatedAt:photoDate
   });
  });
  it('submits a delivery support request and records the audit event',async()=>{
   const ticket={id:'ticket-1',partnerId:'partner-1',category:'VEHICLE_ISSUE',message:'My delivery bike needs service.'};
   const db:any={
    deliveryPartnerSupportTicket:{create:jest.fn().mockResolvedValue(ticket)},
    auditLog:{create:jest.fn().mockResolvedValue({})}
   };
   const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
   await expect(controller.createDeliverySupportTicket(
    {category:'VEHICLE_ISSUE',message:' My delivery bike needs service. '},
    {user:{sub:'user-1',deliveryPartnerId:'partner-1'}}
   )).resolves.toEqual(ticket);
   expect(db.deliveryPartnerSupportTicket.create).toHaveBeenCalledWith({data:{
    partnerId:'partner-1',category:'VEHICLE_ISSUE',message:'My delivery bike needs service.',resourceType:null,resourceId:null
   }});
   expect(db.auditLog.create).toHaveBeenCalledWith({data:{
    actorId:'user-1',action:'DELIVERY_SUPPORT_CREATE',resourceType:'DeliveryPartnerSupportTicket',resourceId:'ticket-1'
   }});
  });
 });
 it('rejects a missing or inactive partner profile',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'missing'}})).rejects.toThrow('Active delivery partner profile not found');
  await expect(controller.deliveryProfile({user:{}})).rejects.toThrow('Delivery partner profile not found');
 });
 it('updates availability only for the signed-in active partner and records an audit event',async()=>{
  const tx:any={$queryRaw:jest.fn().mockResolvedValue([{id:'partner-1'}]),deliveryPartner:{updateMany:jest.fn().mockResolvedValue({count:1})},auditLog:{create:jest.fn().mockResolvedValue({})}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.updateDeliveryAvailability({available:false},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({available:false});
  expect(tx.deliveryPartner.updateMany).toHaveBeenCalledWith({where:{id:'partner-1',active:true},data:{available:false}});
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:{actorId:'user-1',action:'DELIVERY_OFFLINE',resourceType:'DeliveryPartner',resourceId:'partner-1'}});
 });
 it('accepts an assignment once for the signed-in partner',async()=>{
  const db:any={deliveryAssignment:{updateMany:jest.fn().mockResolvedValue({count:1})},auditLog:{create:jest.fn().mockResolvedValue({})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({accepted:true});
  expect(db.deliveryAssignment.updateMany).toHaveBeenCalledWith({where:{orderId:'order-1',partnerId:'partner-1',active:true,status:'ASSIGNED',order:{status:'READY'}},data:{status:'ACCEPTED'}});
  expect(db.auditLog.create).toHaveBeenCalledWith({data:{actorId:'user-1',action:'DELIVERY_ACCEPT',resourceType:'Order',resourceId:'order-1'}});
 });
 it('rejects repeated acceptance after the assignment is no longer pending',async()=>{
  const db:any={deliveryAssignment:{updateMany:jest.fn().mockResolvedValue({count:0})},auditLog:{create:jest.fn()}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.acceptDelivery('order-1',{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('This delivery is no longer available to accept');
  expect(db.auditLog.create).not.toHaveBeenCalled();
 });
 it('requires a reason when a delivery partner reports a failed attempt',async()=>{
  const order={id:'order-1',status:'IN_DELIVERY',customerId:'customer-1',pharmacyAssignments:[],deliveryAssignments:[{partnerId:'partner-1',active:true}]};
  const tx:any={order:{findUnique:jest.fn().mockResolvedValue(order)}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.setStatus('order-1',{status:'FAILED_DELIVERY'} as any,{user:{role:'DELIVERY',sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('Select a reason');
 });
 it('increments persisted failed OTP attempts without completing the order',async()=>{
  const verification={orderId:'order-1',expiresAt:new Date(Date.now()+60_000),verifiedAt:null,attempts:0,salt:'salt',codeHash:'0'.repeat(64)};
  const tx:any={order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',publicId:'MG-1',status:'IN_DELIVERY',customerId:'customer-1',pharmacyAssignments:[],deliveryAssignments:[{partnerId:'partner-1',active:true}]})},deliveryVerification:{findUnique:jest.fn().mockResolvedValue(verification),update:jest.fn().mockResolvedValue({})}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.setStatus('order-1',{status:'DELIVERED',verificationCode:'123456'} as any,{user:{role:'DELIVERY',sub:'user-1',deliveryPartnerId:'partner-1'}})).rejects.toThrow('code is incorrect');
  expect(tx.deliveryVerification.update).toHaveBeenCalledWith({where:{orderId:'order-1'},data:{attempts:{increment:1}}});
 });
 it('completes delivery only after the current backend OTP is verified',async()=>{
  const code='654321',salt='salt';
  const verification={orderId:'order-1',expiresAt:new Date(Date.now()+60_000),verifiedAt:null,attempts:0,salt,codeHash:createHash('sha256').update(`order-1:${salt}:${code}`).digest('hex')};
  const tx:any={
   order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',publicId:'MG-1',status:'IN_DELIVERY',customerId:null,pharmacyAssignments:[],deliveryAssignments:[{id:'assignment-1',partnerId:'partner-1',active:true}]}),updateMany:jest.fn().mockResolvedValue({count:1}),findUniqueOrThrow:jest.fn().mockResolvedValue({id:'order-1',status:'DELIVERED'})},
   deliveryVerification:{findUnique:jest.fn().mockResolvedValue(verification),update:jest.fn().mockResolvedValue({})},
   deliveryAttempt:{count:jest.fn().mockResolvedValue(0),create:jest.fn().mockResolvedValue({})},
   orderStatusHistory:{create:jest.fn().mockResolvedValue({})},auditLog:{create:jest.fn().mockResolvedValue({})},user:{findMany:jest.fn().mockResolvedValue([])}
  };
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.setStatus('order-1',{status:'DELIVERED',verificationCode:code} as any,{user:{role:'DELIVERY',sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({id:'order-1',status:'DELIVERED'});
  expect(tx.deliveryVerification.update).toHaveBeenCalledWith({where:{orderId:'order-1'},data:{verifiedAt:expect.any(Date)}});
  expect(tx.deliveryAttempt.create).toHaveBeenCalledWith({data:{orderId:'order-1',assignmentId:'assignment-1',attemptNumber:1,actorId:'user-1',outcome:'DELIVERED',reason:null,notes:null}});
 });
 it('does not assign work to an offline delivery partner',async()=>{
  const tx:any={$queryRaw:jest.fn().mockResolvedValue([{id:'order-1'}]),order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY'})},deliveryPartner:{findFirst:jest.fn().mockResolvedValue(null)}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.assignDelivery('order-1',{partnerId:'partner-1'},{user:{sub:'admin-1'}})).rejects.toThrow('Order or available delivery partner not found');
  expect(tx.$queryRaw).toHaveBeenCalled();
  expect(tx.deliveryPartner.findFirst).toHaveBeenCalledWith({where:{id:'partner-1',active:true,available:true}});
 });
});

describe('delivery partner notifications',()=>{
 it('returns only the signed-in partner notifications and unread count',async()=>{
  const db:any={deliveryPartnerNotification:{findMany:jest.fn().mockResolvedValue([{id:'notification-1'}]),count:jest.fn().mockResolvedValue(1)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryNotifications({user:{deliveryPartnerId:'partner-1'}})).resolves.toEqual({data:[{id:'notification-1'}],unreadCount:1});
  expect(db.deliveryPartnerNotification.findMany).toHaveBeenCalledWith({where:{partnerId:'partner-1'},orderBy:{createdAt:'desc'},take:50});
  expect(db.deliveryPartnerNotification.count).toHaveBeenCalledWith({where:{partnerId:'partner-1',readAt:null}});
 });
 it('marks read only for the assigned partner',async()=>{
  const db:any={deliveryPartnerNotification:{updateMany:jest.fn().mockResolvedValue({count:1})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.markDeliveryNotificationRead('notification-1',{user:{deliveryPartnerId:'partner-2'}})).resolves.toEqual({updated:true});
  expect(db.deliveryPartnerNotification.updateMany).toHaveBeenCalledWith({where:{id:'notification-1',partnerId:'partner-2',readAt:null},data:{readAt:expect.any(Date)}});
 });
});

describe('special handling safeguards and handover', () => {
  it('requires package integrity confirmation at pharmacy handover', async () => {
    const order = { id: 'order-1', status: 'READY', requiresTemperatureControl: false, deliveryAssignments: [{ partnerId: 'partner-1', active: true }] };
    const tx: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.confirmPharmacyHandover('order-1', { packageIntegrityConfirmed: false }, { user: { deliveryPartnerId: 'partner-1' } })).rejects.toThrow('Package integrity check must be confirmed');
  });

  it('rejects temperature recording if order is not temperature-controlled', async () => {
    const order = { id: 'order-1', status: 'READY', requiresTemperatureControl: false, deliveryAssignments: [{ partnerId: 'partner-1', active: true }] };
    const tx: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.confirmPharmacyHandover('order-1', { packageIntegrityConfirmed: true, temperature: 4.5 }, { user: { deliveryPartnerId: 'partner-1' } })).rejects.toThrow('Temperature recording is only permitted for orders explicitly marked as temperature-controlled');
  });

  it('records package integrity and temperature for temperature-controlled order', async () => {
    const order = { id: 'order-1', status: 'READY', requiresTemperatureControl: true, deliveryAssignments: [{ partnerId: 'partner-1', active: true }] };
    const tx: any = {
      order: { findUnique: jest.fn().mockResolvedValue(order), update: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'order-1', status: 'IN_DELIVERY' }) },
      deliveryAssignment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.confirmPharmacyHandover('order-1', { packageIntegrityConfirmed: true, temperature: 4.5 }, { user: { sub: 'u-1', deliveryPartnerId: 'partner-1' } })).resolves.toEqual({ id: 'order-1', status: 'IN_DELIVERY' });
    expect(tx.deliveryAssignment.updateMany).toHaveBeenCalledWith({
      where: { orderId: 'order-1', partnerId: 'partner-1', active: true, status: 'ARRIVED_AT_PHARMACY' },
      data: { status: 'PICKED_UP', packageIntegrityConfirmed: true, handoverTemperature: expect.any(Object) }
    });
  });

  it('sanitizes customer data and hides items/prescriptions for delivery role in getOrder', async () => {
    const order = {
      id: 'order-1',
      publicId: 'MG-001',
      status: 'READY',
      customerId: 'c-1',
      customer: { id: 'c-1', name: 'John Doe', phone: '+919876543210', internalNotes: 'secret' },
      items: [{ id: 'i-1', description: 'Amoxicillin' }],
      files: [{ id: 'f-1', originalName: 'rx.pdf' }],
      estimates: [{ id: 'e-1' }],
      handlingInstructions: 'Keep dry',
      deliveryAssignments: [{ partnerId: 'p-1', active: true }],
      pharmacyAssignments: [{ pharmacyId: 'pharm-1', active: true }]
    };
    const db: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result: any = await controller.getOrder('order-1', { user: { role: 'DELIVERY', deliveryPartnerId: 'p-1' } });
    expect(result.items).toBeUndefined();
    expect(result.files).toBeUndefined();
    expect(result.estimates).toBeUndefined();
    expect(result.customer).toEqual({ name: 'John Doe', phone: '+919876543210' });
    expect(result.handlingInstructions).toBe('Keep dry');
  });

  it('hides pharmacy handling instructions from customer in getOrder', async () => {
    const order = {
      id: 'order-1',
      publicId: 'MG-001',
      status: 'READY',
      customerId: 'c-1',
      customer: { id: 'c-1', name: 'John Doe', phone: '+919876543210' },
      items: [{ id: 'i-1' }],
      files: [],
      estimates: [],
      handlingInstructions: 'Internal pharmacy instruction for driver',
      deliveryAssignments: [],
      pharmacyAssignments: []
    };
    const db: any = { order: { findUnique: jest.fn().mockResolvedValue(order) } };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result: any = await controller.getOrder('order-1', { user: { role: 'CUSTOMER', customerId: 'c-1' } });
    expect(result.handlingInstructions).toBeUndefined();
  });
});

describe('admin payouts and earnings disputes', () => {
  it('creates a pending payout for unsettled earnings and updates earnings to PROCESSING', async () => {
    const earnings = [
      { id: 'earn-1', amount: 45.0, currency: 'INR', status: 'PENDING_MANUAL_SETTLEMENT' },
      { id: 'earn-2', amount: 45.0, currency: 'INR', status: 'PENDING_MANUAL_SETTLEMENT' }
    ];
    const tx: any = {
      deliveryPartner: { findUnique: jest.fn().mockResolvedValue({ id: 'p-1', name: 'Rider' }) },
      deliveryEarning: { findMany: jest.fn().mockResolvedValue(earnings), updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      deliveryPayout: { create: jest.fn().mockResolvedValue({ id: 'payout-1', payoutReference: 'PAY-1', amount: 90.0, status: 'PENDING' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const payout = await controller.createAdminPayout({ partnerId: 'p-1' }, { user: { sub: 'admin-1' } });
    expect(payout.id).toBe('payout-1');
    expect(tx.deliveryEarning.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['earn-1', 'earn-2'] } },
      data: { payoutId: 'payout-1', status: 'PROCESSING' }
    });
  });

  it('requires a settlement reference when marking a payout paid', async () => {
    const tx: any = {
      deliveryPayout: { findUnique: jest.fn().mockResolvedValue({ id: 'payout-1', status: 'PROCESSING', partnerId: 'p-1', amount: 90 }) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(controller.settlePayout('payout-1', { settlementReference: '' }, { user: { sub: 'admin-1' } })).rejects.toThrow('settlement reference');
  });

  it('marks payout paid and settles earnings when valid settlement reference is provided', async () => {
    const payoutRecord = { id: 'payout-1', payoutReference: 'PAY-1', status: 'PROCESSING', partnerId: 'p-1', amount: 90 };
    const tx: any = {
      deliveryPayout: { findUnique: jest.fn().mockResolvedValue(payoutRecord), update: jest.fn().mockResolvedValue({ ...payoutRecord, status: 'PAID', settlementReference: 'UTR12345678' }) },
      deliveryEarning: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      deliveryPartnerNotification: { create: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result = await controller.settlePayout('payout-1', { settlementReference: 'UTR12345678' }, { user: { sub: 'admin-1' } });
    expect(result.status).toBe('PAID');
    expect(tx.deliveryEarning.updateMany).toHaveBeenCalledWith({
      where: { payoutId: 'payout-1' },
      data: { status: 'SETTLED', settledAt: expect.any(Date) }
    });
  });

  it('allows a delivery partner to create an earnings dispute', async () => {
    const tx: any = {
      deliveryEarning: { findFirst: jest.fn().mockResolvedValue({ id: 'earn-1', partnerId: 'p-1' }), update: jest.fn().mockResolvedValue({}) },
      deliveryEarningsDispute: { create: jest.fn().mockResolvedValue({ id: 'disp-1', reason: 'INCORRECT_AMOUNT', status: 'OPEN' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      user: { findMany: jest.fn().mockResolvedValue([]) },
      adminNotification: { createMany: jest.fn().mockResolvedValue({}) }
    };
    const db: any = { $transaction: jest.fn((cb: any) => cb(tx)) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, {} as any);
    const result = await controller.createPartnerDispute({ earningId: 'earn-1', reason: 'INCORRECT_AMOUNT', description: 'Order credit was missing bonus' }, { user: { sub: 'u-1', deliveryPartnerId: 'p-1' } });
    expect(result.id).toBe('disp-1');
    expect(tx.deliveryEarning.update).toHaveBeenCalledWith({ where: { id: 'earn-1' }, data: { status: 'DISPUTED' } });
  });
});
