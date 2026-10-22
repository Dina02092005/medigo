import { AppController, transitions } from './app.controller';
describe('order transition rules',()=>{
 it('allows only the estimate approval path to preparation',()=>{expect(transitions.ESTIMATED).toContain('APPROVED');expect(transitions.ESTIMATED).not.toContain('PREPARING');expect(transitions.APPROVED).toContain('PREPARING')});
 it('makes terminal order states non-transitionable',()=>{expect(transitions.DELIVERED).toHaveLength(0);expect(transitions.CANCELLED).toHaveLength(0);expect(transitions.UNAVAILABLE).toHaveLength(0)});
 it('routes a ready order through active delivery',()=>{expect(transitions.READY).toEqual(expect.arrayContaining(['IN_DELIVERY','CANCELLED']))});
});

describe('delivery partner profile and availability',()=>{
 const profile={id:'partner-1',name:'Driver',phone:'+910000000000',active:true,available:true,user:{email:'driver@example.test',active:true}};
 it('returns only the signed-in partner profile fields',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(profile)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'partner-1'}})).resolves.toEqual({id:'partner-1',name:'Driver',phone:'+910000000000',email:'driver@example.test',active:true,available:true});
  expect(db.deliveryPartner.findUnique).toHaveBeenCalledWith({where:{id:'partner-1'},select:{id:true,name:true,phone:true,active:true,available:true,user:{select:{email:true,active:true}}}});
 });
 it('rejects a missing or inactive partner profile',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'missing'}})).rejects.toThrow('Active delivery partner profile not found');
  await expect(controller.deliveryProfile({user:{}})).rejects.toThrow('Delivery partner profile not found');
 });
 it('updates availability only for the signed-in active partner and records an audit event',async()=>{
  const db:any={deliveryPartner:{updateMany:jest.fn().mockResolvedValue({count:1})},auditLog:{create:jest.fn().mockResolvedValue({})}};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.updateDeliveryAvailability({available:false},{user:{sub:'user-1',deliveryPartnerId:'partner-1'}})).resolves.toEqual({available:false});
  expect(db.deliveryPartner.updateMany).toHaveBeenCalledWith({where:{id:'partner-1',active:true},data:{available:false}});
  expect(db.auditLog.create).toHaveBeenCalledWith({data:{actorId:'user-1',action:'DELIVERY_OFFLINE',resourceType:'DeliveryPartner',resourceId:'partner-1'}});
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
 it('does not assign work to an offline delivery partner',async()=>{
  const tx:any={order:{findUnique:jest.fn().mockResolvedValue({id:'order-1',status:'READY'})},deliveryPartner:{findFirst:jest.fn().mockResolvedValue(null)}};
  const db:any={$transaction:jest.fn((callback:any)=>callback(tx))};
  const controller=new AppController(db,{} as any,{} as any,{} as any,{} as any,{} as any);
  await expect(controller.assignDelivery('order-1',{partnerId:'partner-1'},{user:{sub:'admin-1'}})).rejects.toThrow('Order or available delivery partner not found');
  expect(tx.deliveryPartner.findFirst).toHaveBeenCalledWith({where:{id:'partner-1',active:true,available:true}});
 });
});
