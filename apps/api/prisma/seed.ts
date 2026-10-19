import { PrismaClient, Role, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';

config({ path: '../../.env' });

const db = new PrismaClient();
async function main() {
  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  const apollo = await db.pharmacy.upsert({where:{id:'seed-apollo'},update:{},create:{id:'seed-apollo',name:'Apollo Pharmacy',area:'Adyar'}});
  await db.pharmacy.upsert({where:{id:'seed-wellness'},update:{},create:{id:'seed-wellness',name:'Wellness Forever',area:'Besant Nagar'}});
  const rider = await db.deliveryPartner.upsert({where:{phone:'+919840144320'},update:{},create:{id:'seed-rider',name:'Sanjay Kumar',phone:'+919840144320'}});
  await db.user.upsert({where:{email:'admin@medigo.local'},update:{passwordHash},create:{email:'admin@medigo.local',passwordHash,role:Role.ADMIN}});
  await db.user.upsert({where:{email:'pharmacy@medigo.local'},update:{passwordHash},create:{email:'pharmacy@medigo.local',passwordHash,role:Role.PHARMACY,pharmacyId:apollo.id}});
  await db.user.upsert({where:{email:'delivery@medigo.local'},update:{passwordHash},create:{email:'delivery@medigo.local',passwordHash,role:Role.DELIVERY,deliveryPartnerId:rider.id}});
  const customer = await db.customer.upsert({where:{phone:'+919876543210'},update:{},create:{phone:'+919876543210',name:'Priya Raman'}});
  await db.user.upsert({where:{email:'customer@medigo.local'},update:{passwordHash},create:{email:'customer@medigo.local',passwordHash,role:Role.CUSTOMER,customerId:customer.id}});

  const ensureOrder = async (publicId:string,status:'NEW'|'ASSIGNED'|'READY'|'ESTIMATED',notes:string[],address?:string) => {
    if (await db.order.findUnique({where:{publicId}})) return;
    await db.order.create({data:{
      publicId,status,customer:{connect:{id:customer.id}},
      ...(address?{address:{create:{line1:address,area:address.split(',')[0],city:'Chennai',customer:{connect:{id:customer.id}}}}}:{}),
      items:{create:{description:'Synthetic prescription order',quantity:1}},statusHistory:{create:{toStatus:status,note:notes.join(' · ')}},
      ...(status==='ASSIGNED'||status==='READY'?{pharmacyAssignments:{create:{pharmacyId:apollo.id}}}:{}),
      ...(status==='READY'?{deliveryAssignments:{create:{partnerId:rider.id}}}:{}),
      ...(status==='ESTIMATED'?{estimates:{create:{version:1,total:new Prisma.Decimal('125.50'),expiresAt:new Date(Date.now()+86400000),items:{create:{description:'Synthetic sample item',quantity:1,unitPrice:new Prisma.Decimal('125.50'),lineTotal:new Prisma.Decimal('125.50')}}}}}:{}),
    }});
  };
  await ensureOrder('MG-DEMO001','NEW',['Synthetic intake order']);
  await ensureOrder('MG-DEMO002','ASSIGNED',['Synthetic intake order','Assigned to Apollo Pharmacy'],'Adyar, Chennai');
  await ensureOrder('MG-DEMO003','READY',['Synthetic intake order','Assigned to pharmacy','Prepared','Ready for pickup'],'Adyar, Chennai');
  await ensureOrder('MG-DEMO004','ESTIMATED',['Synthetic intake order','Assigned to pharmacy','Prescription review','Estimate sent']);
  console.log('Seed complete. Demo accounts: admin@, pharmacy@, delivery@, customer@medigo.local / ChangeMe123!');
}
main().finally(()=>db.$disconnect());
