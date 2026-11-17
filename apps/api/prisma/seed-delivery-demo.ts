import { DeliveryAssignment, OrderStatus, Prisma, PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

config({ path: '../../.env' });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be configured before seeding delivery demo data.');

const databaseHost = new URL(databaseUrl).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(databaseHost)) {
  throw new Error('Delivery demo data can only be seeded into a local development database.');
}

const db = new PrismaClient();

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(12, 0, 0, 0);
  return date;
}

type DemoOrder = {
  key: string;
  publicId: string;
  status: OrderStatus;
  assignmentStatus: string;
  assignmentActive: boolean;
  deliveryPartnerId: string | null;
  deliveryCharge: number;
  daysOld: number;
  note: string;
};

async function seedOrder(
  tx: Prisma.TransactionClient,
  order: DemoOrder,
  customerId: string,
  addressId: string,
  pharmacyId: string,
  partnerId: string,
) {
  const createdAt = daysAgo(order.daysOld);
  const assignedPartnerId = order.deliveryPartnerId ? partnerId : null;
  const record = await tx.order.upsert({
    where: { publicId: order.publicId },
    update: {
      status: order.status,
      assignedPharmacyId: pharmacyId,
      assignedDeliveryPartnerId: assignedPartnerId,
      addressId,
      deliveryCharge: new Prisma.Decimal(order.deliveryCharge),
      createdAt,
      updatedAt: createdAt,
    },
    create: {
      publicId: order.publicId,
      status: order.status,
      customerId,
      addressId,
      assignedPharmacyId: pharmacyId,
      assignedDeliveryPartnerId: assignedPartnerId,
      deliveryCharge: new Prisma.Decimal(order.deliveryCharge),
      createdAt,
      updatedAt: createdAt,
    },
  });

  await tx.pharmacyAssignment.upsert({
    where: { id: `seed-dp-${order.key}-pharmacy` },
    update: { orderId: record.id, pharmacyId, active: true, assignedAt: createdAt },
    create: {
      id: `seed-dp-${order.key}-pharmacy`,
      orderId: record.id,
      pharmacyId,
      active: true,
      assignedAt: createdAt,
    },
  });

  const assignment = await tx.deliveryAssignment.upsert({
    where: { id: `seed-dp-${order.key}-delivery` },
    update: {
      orderId: record.id,
      partnerId,
      active: order.assignmentActive,
      status: order.assignmentStatus,
      assignedAt: createdAt,
    },
    create: {
      id: `seed-dp-${order.key}-delivery`,
      orderId: record.id,
      partnerId,
      active: order.assignmentActive,
      status: order.assignmentStatus,
      assignedAt: createdAt,
    },
  });

  await tx.orderStatusHistory.upsert({
    where: { id: `seed-dp-${order.key}-history` },
    update: { orderId: record.id, toStatus: order.status, note: order.note, createdAt },
    create: {
      id: `seed-dp-${order.key}-history`,
      orderId: record.id,
      toStatus: order.status,
      note: order.note,
      createdAt,
    },
  });

  return { order: record, assignment };
}

async function main() {
  const user = await db.user.findUnique({
    where: { email: 'delivery@medigo.local' },
    include: { deliveryPartner: true },
  });
  if (!user || user.role !== 'DELIVERY' || !user.deliveryPartner) {
    throw new Error('Demo partner delivery@medigo.local is missing. Run the base database seed first.');
  }

  const seeded = await db.$transaction(async (tx) => {
    const partner = await tx.deliveryPartner.update({
      where: { id: user.deliveryPartner!.id },
      data: { active: true, available: true },
    });
    const customer = await tx.customer.upsert({
      where: { phone: '+919876500001' },
      update: { name: 'Demo Delivery Customer' },
      create: { phone: '+919876500001', name: 'Demo Delivery Customer' },
    });
    const address = await tx.address.upsert({
      where: { id: 'seed-delivery-demo-address' },
      update: {
        customerId: customer.id,
        label: 'Demo home',
        line1: '12 Demo Street',
        area: 'Adyar',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postalCode: '600020',
        receiverName: customer.name,
        receiverPhone: customer.phone,
      },
      create: {
        id: 'seed-delivery-demo-address',
        customerId: customer.id,
        label: 'Demo home',
        line1: '12 Demo Street',
        area: 'Adyar',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postalCode: '600020',
        receiverName: customer.name,
        receiverPhone: customer.phone,
      },
    });
    const pharmacy = await tx.pharmacy.upsert({
      where: { id: 'seed-apollo' },
      update: {},
      create: { id: 'seed-apollo', name: 'Apollo Pharmacy', area: 'Adyar', city: 'Chennai' },
    });

    const orderDefinitions: DemoOrder[] = [
      {
        key: 'available',
        publicId: 'MG-DPTEST-AVAILABLE',
        status: OrderStatus.READY_FOR_PICKUP,
        assignmentStatus: 'ASSIGNED',
        assignmentActive: true,
        deliveryPartnerId: null,
        deliveryCharge: 40,
        daysOld: 0,
        note: 'Demo offer ready for partner acceptance',
      },
      {
        key: 'active',
        publicId: 'MG-DPTEST-ACTIVE',
        status: OrderStatus.OUT_FOR_DELIVERY,
        assignmentStatus: 'PICKED_UP',
        assignmentActive: true,
        deliveryPartnerId: partner.id,
        deliveryCharge: 42,
        daysOld: 0,
        note: 'Demo delivery currently out for delivery',
      },
      {
        key: 'failed',
        publicId: 'MG-DPTEST-FAILED',
        status: OrderStatus.FAILED_DELIVERY,
        assignmentStatus: 'PICKED_UP',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 30,
        daysOld: 1,
        note: 'Demo failed delivery for history and detail testing',
      },
      {
        key: 'settled-a',
        publicId: 'MG-DPTEST-SETTLED-A',
        status: OrderStatus.DELIVERED,
        assignmentStatus: 'DELIVERED',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 35,
        daysOld: 5,
        note: 'Demo completed delivery with settled earnings',
      },
      {
        key: 'settled-b',
        publicId: 'MG-DPTEST-SETTLED-B',
        status: OrderStatus.DELIVERED,
        assignmentStatus: 'DELIVERED',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 45,
        daysOld: 11,
        note: 'Demo completed delivery with settled earnings',
      },
      {
        key: 'processing',
        publicId: 'MG-DPTEST-PROCESSING',
        status: OrderStatus.DELIVERED,
        assignmentStatus: 'DELIVERED',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 32,
        daysOld: 2,
        note: 'Demo completed delivery included in a processing payout',
      },
      {
        key: 'pending',
        publicId: 'MG-DPTEST-PENDING',
        status: OrderStatus.DELIVERED,
        assignmentStatus: 'DELIVERED',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 40,
        daysOld: 0,
        note: 'Demo completed delivery awaiting manual settlement',
      },
      {
        key: 'disputed',
        publicId: 'MG-DPTEST-DISPUTED',
        status: OrderStatus.DELIVERED,
        assignmentStatus: 'DELIVERED',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 28,
        daysOld: 1,
        note: 'Demo completed delivery with an open earnings dispute',
      },
      {
        key: 'pending-old',
        publicId: 'MG-DPTEST-PENDING-OLD',
        status: OrderStatus.DELIVERED,
        assignmentStatus: 'DELIVERED',
        assignmentActive: false,
        deliveryPartnerId: partner.id,
        deliveryCharge: 22,
        daysOld: 17,
        note: 'Demo completed delivery for 30-day chart range testing',
      },
    ];

    const ordersByKey = new Map<string, { order: { id: string }; assignment: DeliveryAssignment }>();
    for (const definition of orderDefinitions) {
      ordersByKey.set(
        definition.key,
        await seedOrder(tx, definition, customer.id, address.id, pharmacy.id, partner.id),
      );
    }

    const paidPayout = await tx.deliveryPayout.upsert({
      where: { payoutReference: 'DEMO-PAYOUT-SETTLED-001' },
      update: {
        partnerId: partner.id,
        amount: new Prisma.Decimal(80),
        currency: 'INR',
        status: 'PAID',
        settlementReference: 'DEMO-UTR-SETTLED-001',
        periodStart: daysAgo(11),
        periodEnd: daysAgo(5),
        processedAt: daysAgo(3),
        paidAt: daysAgo(2),
        createdAt: daysAgo(2),
      },
      create: {
        payoutReference: 'DEMO-PAYOUT-SETTLED-001',
        partnerId: partner.id,
        amount: new Prisma.Decimal(80),
        currency: 'INR',
        status: 'PAID',
        settlementReference: 'DEMO-UTR-SETTLED-001',
        periodStart: daysAgo(11),
        periodEnd: daysAgo(5),
        processedAt: daysAgo(3),
        paidAt: daysAgo(2),
        createdAt: daysAgo(2),
      },
    });
    const processingPayout = await tx.deliveryPayout.upsert({
      where: { payoutReference: 'DEMO-PAYOUT-PROCESSING-001' },
      update: {
        partnerId: partner.id,
        amount: new Prisma.Decimal(32),
        currency: 'INR',
        status: 'PROCESSING',
        settlementReference: null,
        periodStart: daysAgo(2),
        periodEnd: daysAgo(2),
        processedAt: daysAgo(1),
        paidAt: null,
        createdAt: daysAgo(1),
      },
      create: {
        payoutReference: 'DEMO-PAYOUT-PROCESSING-001',
        partnerId: partner.id,
        amount: new Prisma.Decimal(32),
        currency: 'INR',
        status: 'PROCESSING',
        periodStart: daysAgo(2),
        periodEnd: daysAgo(2),
        processedAt: daysAgo(1),
        createdAt: daysAgo(1),
      },
    });

    const earningDefinitions = [
      { key: 'settled-a', amount: 35, status: 'SETTLED', payoutId: paidPayout.id, daysOld: 5 },
      { key: 'settled-b', amount: 45, status: 'SETTLED', payoutId: paidPayout.id, daysOld: 11 },
      { key: 'processing', amount: 32, status: 'PROCESSING', payoutId: processingPayout.id, daysOld: 2 },
      { key: 'pending', amount: 40, status: 'PENDING_MANUAL_SETTLEMENT', payoutId: null, daysOld: 0 },
      { key: 'disputed', amount: 28, status: 'DISPUTED', payoutId: null, daysOld: 1 },
      { key: 'pending-old', amount: 22, status: 'PENDING_MANUAL_SETTLEMENT', payoutId: null, daysOld: 17 },
    ] as const;
    const earningsByKey = new Map<string, { id: string }>();

    for (const earning of earningDefinitions) {
      const order = ordersByKey.get(earning.key);
      if (!order) throw new Error(`Missing demo order ${earning.key}.`);
      const record = await tx.deliveryEarning.upsert({
        where: { orderId: order.order.id },
        update: {
          partnerId: partner.id,
          amount: new Prisma.Decimal(earning.amount),
          currency: 'INR',
          status: earning.status,
          payoutId: earning.payoutId,
          note: 'Synthetic local demo earning; safe to reset by rerunning the demo seed.',
          createdAt: daysAgo(earning.daysOld),
          settledAt: earning.status === 'SETTLED' ? daysAgo(2) : null,
        },
        create: {
          partnerId: partner.id,
          orderId: order.order.id,
          amount: new Prisma.Decimal(earning.amount),
          currency: 'INR',
          status: earning.status,
          payoutId: earning.payoutId,
          note: 'Synthetic local demo earning; safe to reset by rerunning the demo seed.',
          createdAt: daysAgo(earning.daysOld),
          settledAt: earning.status === 'SETTLED' ? daysAgo(2) : null,
        },
      });
      earningsByKey.set(earning.key, record);
    }

    const disputeDefinitions = [
      {
        id: 'seed-dp-dispute-bonus',
        earningId: earningsByKey.get('disputed')!.id,
        payoutId: null,
        reason: 'MISSING_BONUS',
        description: 'Demo dispute: verify the bonus amount for this completed delivery.',
        status: 'UNDER_REVIEW',
        createdAt: daysAgo(1),
      },
      {
        id: 'seed-dp-dispute-settlement',
        earningId: null,
        payoutId: processingPayout.id,
        reason: 'DELAYED_SETTLEMENT',
        description: 'Demo dispute: ask for an update on the processing settlement batch.',
        status: 'OPEN',
        createdAt: daysAgo(0),
      },
    ];
    for (const dispute of disputeDefinitions) {
      await tx.deliveryEarningsDispute.upsert({
        where: { id: dispute.id },
        update: { ...dispute, partnerId: partner.id },
        create: { ...dispute, partnerId: partner.id },
      });
    }

    const ticketDefinitions = [
      {
        id: 'seed-dp-support-open',
        category: 'DELIVERY_PROBLEM',
        message: 'Demo request: I need help confirming a delivery handoff.',
        status: 'OPEN',
        resourceId: ordersByKey.get('active')!.order.id,
        createdAt: daysAgo(0),
      },
      {
        id: 'seed-dp-support-progress',
        category: 'EARNINGS_DISCREPANCY',
        message: 'Demo request: please review the processing payout reference.',
        status: 'IN_PROGRESS',
        resourceId: ordersByKey.get('processing')!.order.id,
        response: 'The demo payout is in the processing state.',
        respondedAt: daysAgo(0),
        createdAt: daysAgo(2),
      },
      {
        id: 'seed-dp-support-resolved',
        category: 'OTHER',
        message: 'Demo request: verify the completed account details.',
        status: 'RESOLVED',
        resourceId: null,
        response: 'This demo support request has been resolved.',
        respondedAt: daysAgo(4),
        resolvedAt: daysAgo(4),
        createdAt: daysAgo(6),
      },
    ];
    for (const ticket of ticketDefinitions) {
      await tx.deliveryPartnerSupportTicket.upsert({
        where: { id: ticket.id },
        update: { ...ticket, partnerId: partner.id },
        create: { ...ticket, partnerId: partner.id },
      });
    }

    const notificationDefinitions = [
      {
        id: 'seed-dp-notification-offer',
        type: 'DELIVERY_OFFER',
        title: 'New delivery available',
        message: 'A demo order is ready for pickup in Adyar.',
        resourceType: 'Order',
        resourceId: ordersByKey.get('available')!.order.id,
        readAt: null,
        createdAt: daysAgo(0),
      },
      {
        id: 'seed-dp-notification-earnings',
        type: 'EARNINGS_CREDITED',
        title: 'Delivery credit added',
        message: 'A demo credit has been added to your earnings ledger.',
        resourceType: 'Order',
        resourceId: ordersByKey.get('pending')!.order.id,
        readAt: null,
        createdAt: daysAgo(0),
      },
      {
        id: 'seed-dp-notification-paid',
        type: 'PAYOUT_PAID',
        title: 'Payout settled',
        message: 'Your demo payout DEMO-PAYOUT-SETTLED-001 has been settled.',
        resourceType: 'DeliveryPayout',
        resourceId: paidPayout.id,
        readAt: daysAgo(1),
        createdAt: daysAgo(1),
      },
    ];
    for (const notification of notificationDefinitions) {
      await tx.deliveryPartnerNotification.upsert({
        where: { id: notification.id },
        update: { ...notification, partnerId: partner.id },
        create: { ...notification, partnerId: partner.id },
      });
    }

    const failedOrder = ordersByKey.get('failed');
    if (!failedOrder) throw new Error('Missing demo failed-delivery order.');
    await tx.deliveryAttempt.upsert({
      where: { id: 'seed-dp-failed-attempt' },
      update: {
        orderId: failedOrder.order.id,
        assignmentId: failedOrder.assignment.id,
        attemptNumber: 1,
        actorId: user.id,
        outcome: 'FAILED_DELIVERY',
        reason: 'CUSTOMER_UNAVAILABLE',
        notes: 'Synthetic demo attempt for delivery history testing.',
        createdAt: daysAgo(1),
      },
      create: {
        id: 'seed-dp-failed-attempt',
        orderId: failedOrder.order.id,
        assignmentId: failedOrder.assignment.id,
        attemptNumber: 1,
        actorId: user.id,
        outcome: 'FAILED_DELIVERY',
        reason: 'CUSTOMER_UNAVAILABLE',
        notes: 'Synthetic demo attempt for delivery history testing.',
        createdAt: daysAgo(1),
      },
    });

    return {
      partnerEmail: user.email,
      orders: orderDefinitions.length,
      earnings: earningDefinitions.length,
      payouts: 2,
      disputes: disputeDefinitions.length,
      supportTickets: ticketDefinitions.length,
      notifications: notificationDefinitions.length,
    };
  });

  console.log(`Seeded local delivery demo data for ${seeded.partnerEmail}: ${seeded.orders} orders, ${seeded.earnings} earnings, ${seeded.payouts} payouts, ${seeded.disputes} disputes, ${seeded.supportTickets} support tickets, ${seeded.notifications} notifications.`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Delivery demo seed failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
