import type { ServiceCategoryId } from '@/types/driver';

export interface ServiceCategoryConfig {
  id: ServiceCategoryId;
  title: string;
  subtitle: string;
  iconName: 'bike' | 'package' | 'mapPin' | 'truck';
  description: string;
  eligibleVehicleTypes: string[];
}

export interface VehicleOption {
  type: string;
  name: string;
  capacity: string;
  baseFare: string;
  desc: string;
  defaultModel: string;
  serviceTags: ServiceCategoryId[];
}

export const SERVICE_CATEGORIES: ServiceCategoryConfig[] = [
  {
    id: 'ride',
    title: 'Ride',
    subtitle: 'Bike · Auto · Car',
    iconName: 'bike',
    description: 'Intra-city passenger trips across Delhi NCR.',
    eligibleVehicleTypes: [
      'RIDE_BIKE',
      'RIDE_ERICKSHAW',
      'RIDE_AUTO',
      'RIDE_ECONOMY',
      'RIDE_PRIME',
      'RIDE_SUV',
    ],
  },
  {
    id: 'in-city-logistics',
    title: 'In-City Logistics',
    subtitle: 'Carrier · Tempo · Truck',
    iconName: 'package',
    description: 'Same-day local goods and commercial parcel deliveries.',
    eligibleVehicleTypes: [
      'TWO_WHEELER',
      'THREE_WHEELER',
      'THREE_WHEELER_ELECTRIC',
      'TATA_ACE',
      'PICKUP_8FT',
      'TATA_407',
    ],
  },
  {
    id: 'outstation',
    title: 'Outstation',
    subtitle: 'Prime · SUV · Traveller',
    iconName: 'mapPin',
    description: 'Highway and intercity passenger travel.',
    eligibleVehicleTypes: ['RIDE_PRIME', 'RIDE_SUV', 'OUTSTATION_TRAVELLER'],
  },
  {
    id: 'outstation-logistics',
    title: 'Outstation Logistics',
    subtitle: 'ACE · Truck · Carrier',
    iconName: 'truck',
    description: 'Long-haul commercial cargo and intercity freight.',
    eligibleVehicleTypes: ['TATA_ACE', 'PICKUP_8FT', 'TATA_407', 'CANTER_14FT'],
  },
];

export const DELHI_VEHICLE_TYPES: VehicleOption[] = [
  {
    type: 'TWO_WHEELER',
    name: '2-Wheeler Express',
    capacity: 'Up to 20 kg',
    baseFare: '₹60',
    desc: 'Bikes & scooters for envelopes, parcels & urgent runs',
    defaultModel: 'Hero Splendor / Honda Activa',
    serviceTags: ['in-city-logistics'],
  },
  {
    type: 'THREE_WHEELER',
    name: '3-Wheeler Cargo Ape',
    capacity: 'Up to 500 kg',
    baseFare: '₹170',
    desc: 'Piaggio Ape & Bajaj Maxima for wholesale boxes & crates',
    defaultModel: 'Piaggio Ape Cargo LDX',
    serviceTags: ['in-city-logistics'],
  },
  {
    type: 'THREE_WHEELER_ELECTRIC',
    name: '3-Wheeler Electric EV',
    capacity: 'Up to 750 kg',
    baseFare: '₹350',
    desc: 'Zero-emission electric cargo carrier for city lanes',
    defaultModel: 'Mahindra Treo Zor / Euler HiLoad',
    serviceTags: ['in-city-logistics'],
  },
  {
    type: 'TATA_ACE',
    name: 'Tata Ace (Chhota Hathi)',
    capacity: 'Up to 750 kg',
    baseFare: '₹260',
    desc: 'Mini truck for furniture, retail stock & intercity freight',
    defaultModel: 'Tata Ace Gold Diesel',
    serviceTags: ['in-city-logistics', 'outstation-logistics'],
  },
  {
    type: 'PICKUP_8FT',
    name: 'Pickup 8ft Commercial',
    capacity: 'Up to 1,250 kg',
    baseFare: '₹310',
    desc: '8ft flatbed for hardware, timber & industrial loads',
    defaultModel: 'Mahindra Bolero Pik-Up 8ft',
    serviceTags: ['in-city-logistics', 'outstation-logistics'],
  },
  {
    type: 'TATA_407',
    name: 'Tata 407 (Heavy Truck)',
    capacity: 'Up to 2,500 kg',
    baseFare: '₹590',
    desc: 'Heavy commercial truck for bulk & long-haul cargo',
    defaultModel: 'Tata 407 LPT',
    serviceTags: ['in-city-logistics', 'outstation-logistics'],
  },
  {
    type: 'CANTER_14FT',
    name: 'Canter 14ft (Long Haul)',
    capacity: 'Up to 3,500 kg',
    baseFare: '₹1,120',
    desc: 'Full-truckload intercity carrier for heavy cargo',
    defaultModel: 'Eicher Pro 14ft',
    serviceTags: ['outstation-logistics'],
  },
  {
    type: 'RIDE_BIKE',
    name: 'Passenger Bike',
    capacity: '1 passenger',
    baseFare: '₹25',
    desc: 'Quick solo passenger rides across metro corridors',
    defaultModel: 'Honda Shine / Bajaj Pulsar',
    serviceTags: ['ride'],
  },
  {
    type: 'RIDE_ERICKSHAW',
    name: 'Passenger E-Rickshaw',
    capacity: 'Up to 3 passengers',
    baseFare: '₹30',
    desc: 'Neighbourhood passenger rides & last-mile metro hops',
    defaultModel: 'Mayuri / Yatri E-Rickshaw',
    serviceTags: ['ride'],
  },
  {
    type: 'RIDE_AUTO',
    name: 'Passenger Auto',
    capacity: 'Up to 3 passengers',
    baseFare: '₹35',
    desc: 'Everyday intra-city passenger auto rides',
    defaultModel: 'Bajaj RE Compact',
    serviceTags: ['ride'],
  },
  {
    type: 'RIDE_ECONOMY',
    name: 'Economy Hatchback',
    capacity: 'Up to 4 passengers',
    baseFare: '₹65',
    desc: 'AC hatchback for everyday city passenger rides',
    defaultModel: 'Maruti WagonR / Swift',
    serviceTags: ['ride'],
  },
  {
    type: 'RIDE_PRIME',
    name: 'Prime Sedan',
    capacity: 'Up to 4 passengers',
    baseFare: '₹95',
    desc: 'Sedan for city & outstation passenger rides',
    defaultModel: 'Maruti Dzire / Hyundai Aura',
    serviceTags: ['ride', 'outstation'],
  },
  {
    type: 'RIDE_SUV',
    name: 'SUV (6-Seater)',
    capacity: 'Up to 6 passengers',
    baseFare: '₹145',
    desc: 'Spacious SUV for group city & outstation travel',
    defaultModel: 'Maruti Ertiga / Toyota Innova',
    serviceTags: ['ride', 'outstation'],
  },
  {
    type: 'OUTSTATION_TRAVELLER',
    name: 'Force Traveller',
    capacity: '9–17 passengers',
    baseFare: '₹1,450',
    desc: 'Group highway & intercity passenger travel',
    defaultModel: 'Force Tempo Traveller 12-Seater',
    serviceTags: ['outstation'],
  },
];

/**
 * Dynamically filters Portex service categories based on the driver's
 * verified approval status and registered vehicle category.
 */
export function getEligibleServices(
  vehicleType?: string,
  driverStatus?: string,
): ServiceCategoryConfig[] {
  if (!vehicleType) return [];
  if (driverStatus && driverStatus !== 'APPROVED') return [];

  const normalized = vehicleType.toUpperCase();
  return SERVICE_CATEGORIES.filter((cat) =>
    cat.eligibleVehicleTypes.includes(normalized),
  );
}

export function getVehicleSpec(vehicleType?: string): VehicleOption | undefined {
  if (!vehicleType) return undefined;
  return DELHI_VEHICLE_TYPES.find((v) => v.type === vehicleType.toUpperCase());
}

export function formatDriverCode(driverId?: string): string {
  if (!driverId) return 'PX00000';
  const clean = driverId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `PX${clean.slice(-5).padStart(5, '0')}`;
}
