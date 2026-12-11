import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  DRIVER = 'DRIVER',
  PARTNER_ADMIN = 'PARTNER_ADMIN',
  OPS_ADMIN = 'OPS_ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum VehicleType {
  TWO_WHEELER = 'TWO_WHEELER',
  THREE_WHEELER = 'THREE_WHEELER',
  THREE_WHEELER_ELECTRIC = 'THREE_WHEELER_ELECTRIC',
  TATA_ACE = 'TATA_ACE',
  PICKUP_8FT = 'PICKUP_8FT',
  TATA_407 = 'TATA_407',
  CANTER_14FT = 'CANTER_14FT',
  RIDE_BIKE = 'RIDE_BIKE',
  RIDE_ERICKSHAW = 'RIDE_ERICKSHAW',
  RIDE_AUTO = 'RIDE_AUTO',
  RIDE_ECONOMY = 'RIDE_ECONOMY',
  RIDE_PRIME = 'RIDE_PRIME',
  RIDE_SUV = 'RIDE_SUV',
  OUTSTATION_TRAVELLER = 'OUTSTATION_TRAVELLER',
}

export enum BookingStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  CONFIRMED = 'CONFIRMED',
  SEARCHING_DRIVER = 'SEARCHING_DRIVER',
  ASSIGNED = 'ASSIGNED',
  DRIVER_ARRIVING = 'DRIVER_ARRIVING',
  PICKED_UP = 'PICKED_UP',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED = 'DELIVERED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_DRIVER_FOUND = 'NO_DRIVER_FOUND',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
}

export enum PaymentMode {
  ONLINE = 'ONLINE',
  COD = 'COD',
}

export enum AssignmentStatus {
  OFFERED = 'OFFERED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export class DataStore {
  private static instance: DataStore;

  public cities: any[] = [];
  public serviceZones: any[] = [];
  public pricingRules: any[] = [];
  public users: any[] = [];
  public fleetPartners: any[] = [];
  public driverProfiles: any[] = [];
  public vehicles: any[] = [];
  public quotes: Map<string, any> = new Map();
  public bookings: Map<string, any> = new Map();
  public bookingStatusHistory: any[] = [];
  public assignments: Map<string, any> = new Map();
  public trackingPoints: any[] = [];
  public payments: Map<string, any> = new Map();
  public partnerLedger: any[] = [];
  public invoices: Map<string, any> = new Map();
  public activeOffers: Map<string, any> = new Map();

  private constructor() {
    this.seedDefaultData();
    this.loadBookingsFromDisk();
  }

  private getStorageFilePath(): string {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      try {
        fs.mkdirSync(dataDir, { recursive: true });
      } catch (e) {
        // ignore
      }
    }
    return path.join(dataDir, 'bookings.json');
  }

  public loadBookingsFromDisk() {
    try {
      const filePath = this.getStorageFilePath();
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && item.id) {
              this.bookings.set(item.id, item);
            }
          }
        }
      }
    } catch (e) {
      console.warn('Failed to load bookings from disk:', e);
    }
  }

  public saveBookingsToDisk() {
    try {
      const filePath = this.getStorageFilePath();
      const list = Array.from(this.bookings.values());
      fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
    } catch (e) {
      console.warn('Failed to save bookings to disk:', e);
    }
  }

  public static getInstance(): DataStore {
    if (!DataStore.instance) {
      DataStore.instance = new DataStore();
    }
    return DataStore.instance;
  }

  public seedDefaultData() {
    // 1. City: Delhi NCR
    const cityDel = {
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Delhi NCR',
      state: 'Delhi',
      code: 'DEL',
      timezone: 'Asia/Kolkata',
      isActive: true,
      createdAt: new Date(),
    };
    this.cities.push(cityDel);

    // 2. Service Zones across Delhi NCR
    this.serviceZones.push(
      {
        id: '22222222-2222-2222-2222-222222222221',
        cityId: cityDel.id,
        name: 'Central & Old Delhi (Connaught Place & Chandni Chowk)',
        isActive: true,
        center: { lat: 28.6315, lng: 77.2167 },
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        cityId: cityDel.id,
        name: 'South Delhi & Okhla (Nehru Place & Okhla Ind Area)',
        isActive: true,
        center: { lat: 28.5494, lng: 77.2533 },
      },
      {
        id: '22222222-2222-2222-2222-222222222223',
        cityId: cityDel.id,
        name: 'West & North-West Delhi (Punjabi Bagh & Rohini)',
        isActive: true,
        center: { lat: 28.6692, lng: 77.1264 },
      },
      {
        id: '22222222-2222-2222-2222-222222222224',
        cityId: cityDel.id,
        name: 'NCR Corridor (Gurugram Cyber City & Noida)',
        isActive: true,
        center: { lat: 28.4950, lng: 77.0895 },
      },
    );

    // 3. User Specified Exact Pricing Rules:
    // - Two-Wheelers (up to 20 kg): Base fare starts at ₹60 (promotional/min ~₹48)
    // - Three-Wheeler (500 kg): Base fare starts around ₹170 / ₹250
    // - Three-Wheeler Electric (750 kg): Base fare starts around ₹350
    // - Tata Ace / Mini Truck (750 kg): Base fare starts around ₹220 to ₹350
    // - Pickup 8ft (1250 kg): Base fare starts around ₹310
    // - Tata 407 (2500 kg): Base fare starts around ₹590
    this.pricingRules.push(
      {
        id: '33333333-3333-3333-3333-333333333331',
        cityId: cityDel.id,
        vehicleType: VehicleType.TWO_WHEELER,
        name: 'Two-Wheeler Express',
        capacityKg: 20,
        baseFare: 60.0,
        includedKm: 2.0,
        perKmRate: 9.0,
        minFare: 48.0, // promotional starting fare
        waitingRate: 1.5,
        loadingFee: 0.0,
        platformFee: 5.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        id: '33333333-3333-3333-3333-333333333332',
        cityId: cityDel.id,
        vehicleType: VehicleType.THREE_WHEELER,
        name: 'Three-Wheeler Cargo',
        capacityKg: 500,
        baseFare: 170.0,
        includedKm: 2.5,
        perKmRate: 15.0,
        minFare: 170.0,
        waitingRate: 2.5,
        loadingFee: 25.0,
        platformFee: 10.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        id: '33333333-3333-3333-3333-333333333333',
        cityId: cityDel.id,
        vehicleType: VehicleType.THREE_WHEELER_ELECTRIC,
        name: 'Three-Wheeler Electric',
        capacityKg: 750,
        baseFare: 350.0,
        includedKm: 3.0,
        perKmRate: 16.0,
        minFare: 350.0,
        waitingRate: 2.5,
        loadingFee: 30.0,
        platformFee: 15.0,
        taxRate: 5.0,
        isActive: true,
        version: 1,
      },
      {
        id: '33333333-3333-3333-3333-333333333334',
        cityId: cityDel.id,
        vehicleType: VehicleType.TATA_ACE,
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
        id: '33333333-3333-3333-3333-333333333335',
        cityId: cityDel.id,
        vehicleType: VehicleType.PICKUP_8FT,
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
        id: '33333333-3333-3333-3333-333333333336',
        cityId: cityDel.id,
        vehicleType: VehicleType.TATA_407,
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
    );

    // 4. Users in Delhi NCR
    const adminUser = {
      id: '44444444-4444-4444-4444-444444444441',
      phone: '+919000000001',
      name: 'Delhi Ops Admin',
      email: 'delhi.ops@portex.in',
      role: UserRole.OPS_ADMIN,
      isActive: true,
      createdAt: new Date(),
    };

    const partnerOwner = {
      id: '44444444-4444-4444-4444-444444444442',
      phone: '+919000000002',
      name: 'Rajinder Singh (Delhi Fleet Owner)',
      email: 'rajinder@delhicargoexpress.in',
      role: UserRole.PARTNER_ADMIN,
      isActive: true,
      createdAt: new Date(),
    };

    const d1User = {
      id: '44444444-4444-4444-4444-444444444443',
      phone: '+919811001121',
      name: 'Ramesh Kumar (Tata Ace)',
      email: 'ramesh.delhi@portex.in',
      role: UserRole.DRIVER,
      isActive: true,
      createdAt: new Date(),
    };

    const d2User = {
      id: '44444444-4444-4444-4444-444444444444',
      phone: '+919811001122',
      name: 'Satish Verma (3-Wheeler)',
      email: 'satish.delhi@portex.in',
      role: UserRole.DRIVER,
      isActive: true,
      createdAt: new Date(),
    };

    const d3User = {
      id: '44444444-4444-4444-4444-444444444445',
      phone: '+919811001123',
      name: 'Mohd Irfan (2-Wheeler)',
      email: 'irfan.delhi@portex.in',
      role: UserRole.DRIVER,
      isActive: true,
      createdAt: new Date(),
    };

    const d4User = {
      id: '44444444-4444-4444-4444-444444444446',
      phone: '+919811001124',
      name: 'Amit Sharma (3W Electric)',
      email: 'amit.delhi@portex.in',
      role: UserRole.DRIVER,
      isActive: true,
      createdAt: new Date(),
    };

    const d5User = {
      id: '44444444-4444-4444-4444-444444444447',
      phone: '+919811001125',
      name: 'Harpreet Singh (Pickup 8ft)',
      email: 'harpreet.delhi@portex.in',
      role: UserRole.DRIVER,
      isActive: true,
      createdAt: new Date(),
    };

    const d6User = {
      id: '44444444-4444-4444-4444-444444444448',
      phone: '+919811001126',
      name: 'Balwinder Singh (Tata 407)',
      email: 'balwinder.delhi@portex.in',
      role: UserRole.DRIVER,
      isActive: true,
      createdAt: new Date(),
    };

    const customerUser = {
      id: '44444444-4444-4444-4444-444444444449',
      phone: '+919876543210',
      name: 'Aditya Sharma',
      email: 'aditya@delhi.customer.in',
      role: UserRole.CUSTOMER,
      isActive: true,
      createdAt: new Date(),
    };

    this.users.push(
      adminUser,
      partnerOwner,
      d1User,
      d2User,
      d3User,
      d4User,
      d5User,
      d6User,
      customerUser,
    );

    // 5. Fleet Partner: Delhi Cargo Express LLP
    const partner = {
      id: '55555555-5555-5555-5555-555555555551',
      ownerUserId: partnerOwner.id,
      legalName: 'Delhi Cargo Express Logistics LLP',
      displayName: 'Delhi Cargo Express',
      status: 'APPROVED',
      gstin: '07AAAAA0000A1Z5',
      commissionRate: 15.0,
      createdAt: new Date(),
    };
    this.fleetPartners.push(partner);

    // 6. Driver Profiles (Delhi Coordinates)
    const driverProfiles = [
      {
        id: '66666666-6666-6666-6666-666666666661',
        userId: d1User.id,
        partnerId: partner.id,
        status: 'APPROVED',
        isOnline: true,
        currentLat: 28.5355,
        currentLng: 77.2711, // Okhla Industrial
        vehicleType: VehicleType.TATA_ACE,
        rating: 4.9,
        totalTrips: 242,
      },
      {
        id: '66666666-6666-6666-6666-666666666662',
        userId: d2User.id,
        partnerId: partner.id,
        status: 'APPROVED',
        isOnline: true,
        currentLat: 28.6315,
        currentLng: 77.2167, // Connaught Place
        vehicleType: VehicleType.THREE_WHEELER,
        rating: 4.8,
        totalTrips: 187,
      },
      {
        id: '66666666-6666-6666-6666-666666666663',
        userId: d3User.id,
        partnerId: partner.id,
        status: 'APPROVED',
        isOnline: true,
        currentLat: 28.5494,
        currentLng: 77.2533, // Nehru Place
        vehicleType: VehicleType.TWO_WHEELER,
        rating: 5.0,
        totalTrips: 312,
      },
      {
        id: '66666666-6666-6666-6666-666666666664',
        userId: d4User.id,
        partnerId: partner.id,
        status: 'APPROVED',
        isOnline: true,
        currentLat: 28.6517,
        currentLng: 77.1906, // Karol Bagh
        vehicleType: VehicleType.THREE_WHEELER_ELECTRIC,
        rating: 4.9,
        totalTrips: 94,
      },
      {
        id: '66666666-6666-6666-6666-666666666665',
        userId: d5User.id,
        partnerId: partner.id,
        status: 'APPROVED',
        isOnline: true,
        currentLat: 28.6692,
        currentLng: 77.1264, // Punjabi Bagh
        vehicleType: VehicleType.PICKUP_8FT,
        rating: 4.85,
        totalTrips: 145,
      },
      {
        id: '66666666-6666-6666-6666-666666666666',
        userId: d6User.id,
        partnerId: partner.id,
        status: 'APPROVED',
        isOnline: true,
        currentLat: 28.6562,
        currentLng: 77.2307, // Chandni Chowk
        vehicleType: VehicleType.TATA_407,
        rating: 4.95,
        totalTrips: 218,
      },
    ];

    this.driverProfiles.push(...driverProfiles);

    // 7. Vehicles Registered in Delhi (DL Registration Numbers)
    this.vehicles.push(
      {
        id: '77777777-7777-7777-7777-777777777771',
        partnerId: partner.id,
        currentDriverId: driverProfiles[0].id,
        registrationNumber: 'DL-01-AB-1234',
        model: 'Tata Ace Gold (Chhota Hathi - 750 kg)',
        type: VehicleType.TATA_ACE,
        capacityKg: 750,
        status: 'ACTIVE',
      },
      {
        id: '77777777-7777-7777-7777-777777777772',
        partnerId: partner.id,
        currentDriverId: driverProfiles[1].id,
        registrationNumber: 'DL-01-EF-5678',
        model: 'Bajaj Maxima C (3-Wheeler Cargo - 500 kg)',
        type: VehicleType.THREE_WHEELER,
        capacityKg: 500,
        status: 'ACTIVE',
      },
      {
        id: '77777777-7777-7777-7777-777777777773',
        partnerId: partner.id,
        currentDriverId: driverProfiles[2].id,
        registrationNumber: 'DL-01-JK-9012',
        model: 'Hero Electric Nyx Cargo (2-Wheeler - 20 kg)',
        type: VehicleType.TWO_WHEELER,
        capacityKg: 20,
        status: 'ACTIVE',
      },
      {
        id: '77777777-7777-7777-7777-777777777774',
        partnerId: partner.id,
        currentDriverId: driverProfiles[3].id,
        registrationNumber: 'DL-01-EV-3456',
        model: 'Mahindra Treo Zor Electric (750 kg)',
        type: VehicleType.THREE_WHEELER_ELECTRIC,
        capacityKg: 750,
        status: 'ACTIVE',
      },
      {
        id: '77777777-7777-7777-7777-777777777775',
        partnerId: partner.id,
        currentDriverId: driverProfiles[4].id,
        registrationNumber: 'DL-01-PK-7890',
        model: 'Mahindra Bolero Maxi Truck (8ft Pickup - 1250 kg)',
        type: VehicleType.PICKUP_8FT,
        capacityKg: 1250,
        status: 'ACTIVE',
      },
      {
        id: '77777777-7777-7777-7777-777777777776',
        partnerId: partner.id,
        currentDriverId: driverProfiles[5].id,
        registrationNumber: 'DL-01-TT-4407',
        model: 'Tata 407 LPT Heavy Commercial (2500 kg)',
        type: VehicleType.TATA_407,
        capacityKg: 2500,
        status: 'ACTIVE',
      },
    );
  }
}
