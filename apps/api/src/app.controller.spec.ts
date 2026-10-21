import { AppController, transitions } from './app.controller';
describe('order transition rules',()=>{
 it('allows only the estimate approval path to preparation',()=>{expect(transitions.ESTIMATED).toContain('APPROVED');expect(transitions.ESTIMATED).not.toContain('PREPARING');expect(transitions.APPROVED).toContain('PREPARING')});
 it('makes terminal order states non-transitionable',()=>{expect(transitions.DELIVERED).toHaveLength(0);expect(transitions.CANCELLED).toHaveLength(0);expect(transitions.UNAVAILABLE).toHaveLength(0)});
 it('routes a ready order through active delivery',()=>{expect(transitions.READY).toEqual(expect.arrayContaining(['IN_DELIVERY','CANCELLED']))});
});

describe('delivery partner profile',()=>{
 const profile={id:'partner-1',name:'Driver',phone:'+910000000000',active:true,user:{email:'driver@example.test',active:true}};
 it('returns only the signed-in partner profile fields',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(profile)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'partner-1'}})).resolves.toEqual({id:'partner-1',name:'Driver',phone:'+910000000000',email:'driver@example.test',active:true});
  expect(db.deliveryPartner.findUnique).toHaveBeenCalledWith({where:{id:'partner-1'},select:{id:true,name:true,phone:true,active:true,user:{select:{email:true,active:true}}}});
 });
 it('rejects a missing or inactive partner profile',async()=>{
  const db:any={deliveryPartner:{findUnique:jest.fn().mockResolvedValue(null)}};
  const controller=new AppController(db,{} as any,{} as any,{} as any);
  await expect(controller.deliveryProfile({user:{deliveryPartnerId:'missing'}})).rejects.toThrow('Active delivery partner profile not found');
  await expect(controller.deliveryProfile({user:{}})).rejects.toThrow('Delivery partner profile not found');
 });
});
