import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, VehicleType } from '../generated/prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required to seed the database.');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  console.log('Seeding PORTEX database via Prisma...');

  // 1. City: Bengaluru
  const city = await prisma.city.upsert({
    where: { code: 'BLR' },
    update: {},
    create: {
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Bengaluru',
      state: 'Karnataka',
      code: 'BLR',
      timezone: 'Asia/Kolkata',
      isActive: true,
    },
  });

  console.log(`City initialized: ${city.name} (${city.code})`);

  // 2. Pricing Rules for 2W, 3W, Tata Ace
  await prisma.pricingRule.createMany({
    data: [
      {
        id: '33333333-3333-3333-3333-333333333331',
        cityId: city.id,
        vehicleType: VehicleType.TWO_WHEELER,
        baseFare: 40.0,
        includedKm: 2.0,
        perKmRate: 9.0,
        minFare: 40.0,
        waitingRate: 1.5,
        loadingFee: 0.0,
        platformFee: 5.0,
        taxRate: 5.0,
        isActive: true,
      },
      {
        id: '33333333-3333-3333-3333-333333333332',
        cityId: city.id,
        vehicleType: VehicleType.THREE_WHEELER,
        baseFare: 150.0,
        includedKm: 3.0,
        perKmRate: 15.0,
        minFare: 150.0,
        waitingRate: 2.5,
        loadingFee: 25.0,
        platformFee: 10.0,
        taxRate: 5.0,
        isActive: true,
      },
      {
        id: '33333333-3333-3333-3333-333333333333',
        cityId: city.id,
        vehicleType: VehicleType.TATA_ACE,
        baseFare: 250.0,
        includedKm: 3.0,
        perKmRate: 22.0,
        minFare: 250.0,
        waitingRate: 3.5,
        loadingFee: 50.0,
        platformFee: 20.0,
        taxRate: 5.0,
        isActive: true,
      },
    ],
    skipDuplicates: true,
  });

  console.log('Pricing rules configured for 2W, 3W, Tata Ace.');

  // 3. Admin & Partner
  const admin = await prisma.user.upsert({
    where: { phone: '+919000000001' },
    update: {},
    create: {
      id: '44444444-4444-4444-4444-444444444441',
      phone: '+919000000001',
      name: 'Portex Ops Admin',
      email: 'ops@portex.in',
      role: 'OPS_ADMIN',
    },
  });

  const partnerUser = await prisma.user.upsert({
    where: { phone: '+919000000002' },
    update: {},
    create: {
      id: '44444444-4444-4444-4444-444444444442',
      phone: '+919000000002',
      name: 'Anand Kumar (Fleet Owner)',
      email: 'anand@karnatakaexpress.com',
      role: 'PARTNER_ADMIN',
    },
  });

  const fleetPartner = await prisma.fleetPartner.upsert({
    where: { ownerUserId: partnerUser.id },
    update: {},
    create: {
      id: '55555555-5555-5555-5555-555555555551',
      ownerUserId: partnerUser.id,
      legalName: 'Karnataka Express Logistics LLP',
      displayName: 'Karnataka Express',
      status: 'APPROVED',
      gstin: '29ABCDE1234F1Z5',
      commissionRate: 15.0,
    },
  });

  // 4. Drivers
  const driver1User = await prisma.user.upsert({
    where: { phone: '+919880011221' },
    update: {},
    create: {
      id: '44444444-4444-4444-4444-444444444443',
      phone: '+919880011221',
      name: 'Ramesh Kumar',
      email: 'ramesh.driver@portex.in',
      role: 'DRIVER',
    },
  });

  const driver1Profile = await prisma.driverProfile.upsert({
    where: { userId: driver1User.id },
    update: {},
    create: {
      id: '66666666-6666-6666-6666-666666666661',
      userId: driver1User.id,
      partnerId: fleetPartner.id,
      status: 'APPROVED',
      isOnline: true,
      currentLat: 12.9716,
      currentLng: 77.5946,
      lastLocationAt: new Date(),
      approvedAt: new Date(),
    },
  });

  await prisma.vehicle.upsert({
    where: { registrationNumber: 'KA-01-AB-1234' },
    update: {},
    create: {
      id: '77777777-7777-7777-7777-777777777771',
      partnerId: fleetPartner.id,
      currentDriverId: driver1Profile.id,
      registrationNumber: 'KA-01-AB-1234',
      type: VehicleType.TATA_ACE,
      capacityKg: 750,
      status: 'ACTIVE',
    },
  });

  console.log('Master seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

