const path = require('path');
const { MongoClient } = require(path.resolve(__dirname, '../../apps/api/node_modules/mongodb'));

const MONGODB_URI = 'mongodb+srv://adityaaajha020304_db_user:54tPHf40PuF3LFy4@cluster0.ftrftuy.mongodb.net/portex?retryWrites=true&w=majority';
const DB_NAME = 'portex';

async function initMongoDB() {
  console.log('🚀 Connecting to MongoDB Atlas cluster...');
  const client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 15000,
  });

  try {
    await client.connect();
    console.log('✅ Successfully connected to MongoDB Atlas!');

    const db = client.db(DB_NAME);

    // 1. Initialize Collections & Indexes
    console.log('📦 Setting up collections and spatial indexes...');

    // Cities
    const citiesCol = db.collection('cities');
    await citiesCol.createIndex({ code: 1 }, { unique: true });

    // Service Zones with 2dsphere index
    const zonesCol = db.collection('service_zones');
    await zonesCol.createIndex({ boundary: '2dsphere' });
    await zonesCol.createIndex({ cityCode: 1 });

    // Pricing Rules
    const pricingCol = db.collection('pricing_rules');
    await pricingCol.createIndex({ cityCode: 1, vehicleType: 1 }, { unique: true });

    // Users
    const usersCol = db.collection('users');
    await usersCol.createIndex({ phone: 1 }, { unique: true });
    await usersCol.createIndex({ email: 1 });

    // Fleet Partners
    const partnersCol = db.collection('fleet_partners');
    await partnersCol.createIndex({ ownerUserId: 1 });

    // Driver Profiles with 2dsphere location index for real-time proximity dispatch
    const driversCol = db.collection('driver_profiles');
    await driversCol.createIndex({ location: '2dsphere' });
    await driversCol.createIndex({ isOnline: 1, status: 1 });

    // Vehicles
    const vehiclesCol = db.collection('vehicles');
    await vehiclesCol.createIndex({ registrationNumber: 1 }, { unique: true });
    await vehiclesCol.createIndex({ currentDriverId: 1 });

    // Bookings
    const bookingsCol = db.collection('bookings');
    await bookingsCol.createIndex({ bookingNumber: 1 }, { unique: true });
    await bookingsCol.createIndex({ status: 1 });
    await bookingsCol.createIndex({ assignedDriverId: 1 });
    await bookingsCol.createIndex({ customerId: 1 });

    // 2. Clear Existing Data & Re-seed
    console.log('🌱 Seeding Delhi NCR Marketplace Master Data...');

    // A. City
    await citiesCol.deleteMany({});
    const cityDoc = {
      code: 'DEL',
      name: 'Delhi NCR',
      state: 'Delhi',
      timezone: 'Asia/Kolkata',
      isActive: true,
      createdAt: new Date(),
    };
    await citiesCol.insertOne(cityDoc);

    // B. Service Zones (GeoJSON Polygons for Delhi)
    await zonesCol.deleteMany({});
    const zones = [
      {
        name: 'Central & Old Delhi (Connaught Place & Chandni Chowk)',
        cityCode: 'DEL',
        isActive: true,
        boundary: {
          type: 'Polygon',
          coordinates: [
            [
              [77.18, 28.60],
              [77.25, 28.60],
              [77.25, 28.67],
              [77.18, 28.67],
              [77.18, 28.60],
            ],
          ],
        },
      },
      {
        name: 'South Delhi & Okhla Industrial Area (Nehru Place, Okhla)',
        cityCode: 'DEL',
        isActive: true,
        boundary: {
          type: 'Polygon',
          coordinates: [
            [
              [77.20, 28.50],
              [77.30, 28.50],
              [77.30, 28.58],
              [77.20, 28.58],
              [77.20, 28.50],
            ],
          ],
        },
      },
      {
        name: 'West & North-West Delhi (Punjabi Bagh & Karol Bagh)',
        cityCode: 'DEL',
        isActive: true,
        boundary: {
          type: 'Polygon',
          coordinates: [
            [
              [77.10, 28.63],
              [77.20, 28.63],
              [77.20, 28.72],
              [77.10, 28.72],
              [77.10, 28.63],
            ],
          ],
        },
      },
      {
        name: 'NCR Commercial Corridor (Noida Sec 18 & Cyber City)',
        cityCode: 'DEL',
        isActive: true,
        boundary: {
          type: 'Polygon',
          coordinates: [
            [
              [77.05, 28.45],
              [77.38, 28.45],
              [77.38, 28.60],
              [77.05, 28.60],
              [77.05, 28.45],
            ],
          ],
        },
      },
    ];
    await zonesCol.insertMany(zones);

    // C. Pricing Rules for all 6 Delhi Vehicle Categories
    await pricingCol.deleteMany({});
    const pricingRules = [
      {
        cityCode: 'DEL',
        vehicleType: 'TWO_WHEELER',
        name: 'Two-Wheeler Express',
        capacityKg: 20,
        baseFare: 60.0,
        includedKm: 2.0,
        perKmRate: 10.0,
        minFare: 48.0,
        waitingRate: 1.5,
        loadingFee: 0.0,
        platformFee: 10.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        cityCode: 'DEL',
        vehicleType: 'THREE_WHEELER',
        name: '3-Wheeler Cargo Ape',
        capacityKg: 500,
        baseFare: 170.0,
        includedKm: 3.0,
        perKmRate: 16.0,
        minFare: 170.0,
        waitingRate: 2.5,
        loadingFee: 25.0,
        platformFee: 15.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        cityCode: 'DEL',
        vehicleType: 'THREE_WHEELER_ELECTRIC',
        name: '3-Wheeler Electric EV',
        capacityKg: 750,
        baseFare: 350.0,
        includedKm: 3.0,
        perKmRate: 18.0,
        minFare: 350.0,
        waitingRate: 3.0,
        loadingFee: 30.0,
        platformFee: 20.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        cityCode: 'DEL',
        vehicleType: 'TATA_ACE',
        name: 'Tata Ace (Chhota Hathi)',
        capacityKg: 750,
        baseFare: 260.0,
        includedKm: 3.0,
        perKmRate: 22.0,
        minFare: 260.0,
        waitingRate: 3.5,
        loadingFee: 50.0,
        platformFee: 20.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        cityCode: 'DEL',
        vehicleType: 'PICKUP_8FT',
        name: 'Pickup 8ft Commercial',
        capacityKg: 1250,
        baseFare: 310.0,
        includedKm: 3.0,
        perKmRate: 26.0,
        minFare: 310.0,
        waitingRate: 4.0,
        loadingFee: 75.0,
        platformFee: 25.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        cityCode: 'DEL',
        vehicleType: 'TATA_407',
        name: 'Tata 407 (Heavy Truck)',
        capacityKg: 2500,
        baseFare: 590.0,
        includedKm: 4.0,
        perKmRate: 35.0,
        minFare: 590.0,
        waitingRate: 5.0,
        loadingFee: 120.0,
        platformFee: 35.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
    ];
    await pricingCol.insertMany(pricingRules);

    // D. Users
    await usersCol.deleteMany({});
    const users = [
      {
        _id: 'user_admin_01',
        name: 'Delhi Ops Admin',
        phone: '+919000000001',
        email: 'delhi.ops@portex.in',
        role: 'OPS_ADMIN',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_partner_01',
        name: 'Rajesh Mehra (Delhi Fleet Partner)',
        phone: '+919000000002',
        email: 'rajesh@delhicargoexpress.in',
        role: 'PARTNER_ADMIN',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_driver_01',
        name: 'Ramesh Kumar (Tata Ace)',
        phone: '+919811001121',
        email: 'ramesh.delhi@portex.in',
        role: 'DRIVER',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_driver_02',
        name: 'Satish Verma (3-Wheeler)',
        phone: '+919811001122',
        email: 'satish.delhi@portex.in',
        role: 'DRIVER',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_driver_03',
        name: 'Mohd Irfan (2-Wheeler)',
        phone: '+919811001123',
        email: 'irfan.delhi@portex.in',
        role: 'DRIVER',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_driver_04',
        name: 'Amit Sharma (3W Electric)',
        phone: '+919811001124',
        email: 'amit.delhi@portex.in',
        role: 'DRIVER',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_driver_05',
        name: 'Harpreet Singh (Pickup 8ft)',
        phone: '+919811001125',
        email: 'harpreet.delhi@portex.in',
        role: 'DRIVER',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_driver_06',
        name: 'Balwinder Singh (Tata 407)',
        phone: '+919811001126',
        email: 'balwinder.delhi@portex.in',
        role: 'DRIVER',
        isActive: true,
        createdAt: new Date(),
      },
      {
        _id: 'user_cust_01',
        name: 'Aditya Sharma (Customer)',
        phone: '+919876543210',
        email: 'aditya@delhi.customer.in',
        role: 'CUSTOMER',
        isActive: true,
        createdAt: new Date(),
      },
    ];
    await usersCol.insertMany(users);

    // E. Fleet Partner
    await partnersCol.deleteMany({});
    await partnersCol.insertOne({
      _id: 'partner_01',
      ownerUserId: 'user_partner_01',
      legalName: 'Delhi Cargo Express Logistics LLP',
      displayName: 'Delhi Cargo Express',
      gstin: '07AABCL1234D1Z9',
      commissionRate: 15.0,
      status: 'APPROVED',
      createdAt: new Date(),
    });

    // F. Drivers with GeoJSON Points (Lng, Lat order for MongoDB 2dsphere)
    await driversCol.deleteMany({});
    const drivers = [
      {
        _id: 'driver_01',
        userId: 'user_driver_01',
        partnerId: 'partner_01',
        name: 'Ramesh Kumar',
        phone: '+919811001121',
        isOnline: true,
        status: 'APPROVED',
        rating: 4.95,
        totalTrips: 184,
        licenseRef: 'DL0120200009871',
        location: {
          type: 'Point',
          coordinates: [77.2167, 28.6315], // Connaught Place
        },
        vehicleType: 'TATA_ACE',
        registrationNumber: 'DL-01-AB-1234',
        lastLocationAt: new Date(),
      },
      {
        _id: 'driver_02',
        userId: 'user_driver_02',
        partnerId: 'partner_01',
        name: 'Satish Verma',
        phone: '+919811001122',
        isOnline: true,
        status: 'APPROVED',
        rating: 4.88,
        totalTrips: 142,
        licenseRef: 'DL0120210004322',
        location: {
          type: 'Point',
          coordinates: [77.2533, 28.5494], // Nehru Place
        },
        vehicleType: 'THREE_WHEELER',
        registrationNumber: 'DL-02-CD-5678',
        lastLocationAt: new Date(),
      },
      {
        _id: 'driver_03',
        userId: 'user_driver_03',
        partnerId: 'partner_01',
        name: 'Mohd Irfan',
        phone: '+919811001123',
        isOnline: true,
        status: 'APPROVED',
        rating: 4.92,
        totalTrips: 260,
        licenseRef: 'DL0120220008765',
        location: {
          type: 'Point',
          coordinates: [77.2303, 28.6506], // Chandni Chowk
        },
        vehicleType: 'TWO_WHEELER',
        registrationNumber: 'DL-03-EF-9012',
        lastLocationAt: new Date(),
      },
      {
        _id: 'driver_04',
        userId: 'user_driver_04',
        partnerId: 'partner_01',
        name: 'Amit Sharma',
        phone: '+919811001124',
        isOnline: true,
        status: 'APPROVED',
        rating: 4.96,
        totalTrips: 98,
        licenseRef: 'DL0120230001234',
        location: {
          type: 'Point',
          coordinates: [77.2730, 28.5355], // Okhla Industrial
        },
        vehicleType: 'THREE_WHEELER_ELECTRIC',
        registrationNumber: 'DL-04-GH-3456',
        lastLocationAt: new Date(),
      },
      {
        _id: 'driver_05',
        userId: 'user_driver_05',
        partnerId: 'partner_01',
        name: 'Harpreet Singh',
        phone: '+919811001125',
        isOnline: true,
        status: 'APPROVED',
        rating: 4.85,
        totalTrips: 115,
        licenseRef: 'DL0120240005678',
        location: {
          type: 'Point',
          coordinates: [77.3220, 28.5699], // Noida Sec 18
        },
        vehicleType: 'PICKUP_8FT',
        registrationNumber: 'DL-05-IJ-7890',
        lastLocationAt: new Date(),
      },
      {
        _id: 'driver_06',
        userId: 'user_driver_06',
        partnerId: 'partner_01',
        name: 'Balwinder Singh',
        phone: '+919811001126',
        isOnline: true,
        status: 'APPROVED',
        rating: 4.98,
        totalTrips: 310,
        licenseRef: 'DL0120250009999',
        location: {
          type: 'Point',
          coordinates: [77.1264, 28.6692], // Punjabi Bagh
        },
        vehicleType: 'TATA_407',
        registrationNumber: 'DL-06-KL-2345',
        lastLocationAt: new Date(),
      },
    ];
    await driversCol.insertMany(drivers);

    // G. Vehicles
    await vehiclesCol.deleteMany({});
    const vehicles = [
      {
        registrationNumber: 'DL-01-AB-1234',
        type: 'TATA_ACE',
        model: 'Tata Ace Gold HT',
        capacityKg: 750,
        currentDriverId: 'driver_01',
        status: 'ACTIVE',
      },
      {
        registrationNumber: 'DL-02-CD-5678',
        type: 'THREE_WHEELER',
        model: 'Piaggio Ape Cargo LDX',
        capacityKg: 500,
        currentDriverId: 'driver_02',
        status: 'ACTIVE',
      },
      {
        registrationNumber: 'DL-03-EF-9012',
        type: 'TWO_WHEELER',
        model: 'Honda Activa 6G Express',
        capacityKg: 20,
        currentDriverId: 'driver_03',
        status: 'ACTIVE',
      },
      {
        registrationNumber: 'DL-04-GH-3456',
        type: 'THREE_WHEELER_ELECTRIC',
        model: 'Euler HiLoad EV',
        capacityKg: 750,
        currentDriverId: 'driver_04',
        status: 'ACTIVE',
      },
      {
        registrationNumber: 'DL-05-IJ-7890',
        type: 'PICKUP_8FT',
        model: 'Mahindra Bolero Maxi Truck Plus',
        capacityKg: 1250,
        currentDriverId: 'driver_05',
        status: 'ACTIVE',
      },
      {
        registrationNumber: 'DL-06-KL-2345',
        type: 'TATA_407',
        model: 'Tata 407 LPT SFC 29 WB',
        capacityKg: 2500,
        currentDriverId: 'driver_06',
        status: 'ACTIVE',
      },
    ];
    await vehiclesCol.insertMany(vehicles);

    // 3. Verification Test: Spatial Proximity Query
    console.log('\n🔎 Testing 2dsphere Spatial Query (Nearest Drivers to Connaught Place)...');
    const nearDrivers = await driversCol
      .find({
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [77.2177, 28.6304], // Connaught Place
            },
            $maxDistance: 15000, // 15 km
          },
        },
      })
      .toArray();

    console.log(`Found ${nearDrivers.length} verified drivers within 15 km:`);
    nearDrivers.forEach((d, i) => {
      console.log(`  ${i + 1}. ${d.name} (${d.vehicleType}) - ${d.registrationNumber}`);
    });

    console.log('\n✨ MongoDB Atlas Database Initialization Complete! Database: "portex" is live and populated.');
  } catch (error) {
    console.error('❌ MongoDB Initialization Failed:', error);
    process.exit(1);
  } finally {
    await client.close();
    console.log('🔒 Database connection closed cleanly.');
  }
}

initMongoDB();
