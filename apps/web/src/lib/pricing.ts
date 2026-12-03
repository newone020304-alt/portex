export interface VehicleCategory {
  type: string;
  name: string;
  capacity: string;
  desc: string;
  img: string;
  emoji: string;
  bg: string;
  baseFare: number;
  includedKm: number;
  freeLoadingMins: number;
  subsequentPerKm: number;
  intercitySubsequentPerKm: number;
  isIntercityAllowed: boolean;
}

export const ALL_VEHICLES: VehicleCategory[] = [
  {
    type: 'TWO_WHEELER',
    name: '2-Wheeler Express',
    capacity: 'Up to 20 kg',
    desc: 'Bikes & Scooters for envelopes, food, medicines & instant parcels',
    img: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=400&auto=format&fit=crop&q=80',
    emoji: '🛵',
    bg: 'bg-[#f4effc]',
    baseFare: 48,
    includedKm: 1.0,
    freeLoadingMins: 25,
    subsequentPerKm: 9.5,
    intercitySubsequentPerKm: 0,
    isIntercityAllowed: false,
  },
  {
    type: 'THREE_WHEELER',
    name: '3-Wheeler Cargo Ape',
    capacity: 'Up to 500 kg',
    desc: 'Piaggio Ape for wholesale market boxes, crates & parcels',
    img: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=400&auto=format&fit=crop&q=80',
    emoji: '🛺',
    bg: 'bg-[#edeaff]',
    baseFare: 160,
    includedKm: 1.0,
    freeLoadingMins: 60,
    subsequentPerKm: 16.0,
    intercitySubsequentPerKm: 0,
    isIntercityAllowed: false,
  },
  {
    type: 'THREE_WHEELER_ELECTRIC',
    name: '3-Wheeler Electric EV',
    capacity: 'Up to 750 kg',
    desc: 'Mahindra Treo Zor / Euler HiLoad zero-emission green cargo',
    img: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=400&auto=format&fit=crop&q=80',
    emoji: '⚡',
    bg: 'bg-[#f4effc]',
    baseFare: 180,
    includedKm: 1.0,
    freeLoadingMins: 60,
    subsequentPerKm: 17.0,
    intercitySubsequentPerKm: 0,
    isIntercityAllowed: false,
  },
  {
    type: 'TATA_ACE',
    name: 'Tata Ace (Chhota Hathi)',
    capacity: 'Up to 750 kg',
    desc: 'Tata Ace for furniture, electronics, retail goods & intercity freight',
    img: 'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=400&auto=format&fit=crop&q=80',
    emoji: '🚐',
    bg: 'bg-[#edeaff]',
    baseFare: 230,
    includedKm: 1.0,
    freeLoadingMins: 70,
    subsequentPerKm: 21.0,
    intercitySubsequentPerKm: 18.0,
    isIntercityAllowed: true,
  },
  {
    type: 'PICKUP_8FT',
    name: 'Pickup 8ft Commercial',
    capacity: 'Up to 1250 kg',
    desc: 'Mahindra Bolero 8ft flatbed for pipes, timber, steel & industrial loads',
    img: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400&auto=format&fit=crop&q=80',
    emoji: '🚛',
    bg: 'bg-[#edeaff]',
    baseFare: 320,
    includedKm: 1.0,
    freeLoadingMins: 75,
    subsequentPerKm: 25.0,
    intercitySubsequentPerKm: 22.0,
    isIntercityAllowed: true,
  },
  {
    type: 'TATA_407',
    name: 'Tata 407 (Heavy Truck)',
    capacity: 'Up to 2500 kg',
    desc: 'Heavy cargo, industrial machinery, wholesale stock & warehouse transfer',
    img: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=400&auto=format&fit=crop&q=80',
    emoji: '🚚',
    bg: 'bg-[#f4effc]',
    baseFare: 590,
    includedKm: 2.5,
    freeLoadingMins: 90,
    subsequentPerKm: 31.0,
    intercitySubsequentPerKm: 26.0,
    isIntercityAllowed: true,
  },
  {
    type: 'CANTER_14FT',
    name: 'Canter 14ft (Long Haul)',
    capacity: 'Up to 3500 kg',
    desc: 'Full-truckload long-haul intercity freight, heavy timber & FMCG cargo',
    img: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=400&auto=format&fit=crop&q=80',
    emoji: '🏗️',
    bg: 'bg-[#edeaff]',
    baseFare: 1120,
    includedKm: 3.0,
    freeLoadingMins: 120,
    subsequentPerKm: 38.0,
    intercitySubsequentPerKm: 32.0,
    isIntercityAllowed: true,
  },
  // Passenger Ride & Outstation Travel Categories
  {
    type: 'RIDE_BIKE',
    name: 'Bike',
    capacity: '1 passenger',
    desc: 'Quick solo rides across metro corridors and traffic',
    img: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=400&auto=format&fit=crop&q=80',
    emoji: '🏍️',
    bg: 'bg-[#f4effc]',
    baseFare: 25,
    includedKm: 1.5,
    freeLoadingMins: 5,
    subsequentPerKm: 7.5,
    intercitySubsequentPerKm: 0,
    isIntercityAllowed: false,
  },
  {
    type: 'RIDE_ERICKSHAW',
    name: 'E-rickshaw',
    capacity: 'Up to 3 passengers',
    desc: 'Easy neighbourhood rides & last-mile metro hops',
    img: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=400&auto=format&fit=crop&q=80',
    emoji: '🛺',
    bg: 'bg-[#e6faf3]',
    baseFare: 30,
    includedKm: 1.5,
    freeLoadingMins: 5,
    subsequentPerKm: 9.0,
    intercitySubsequentPerKm: 0,
    isIntercityAllowed: false,
  },
  {
    type: 'RIDE_AUTO',
    name: 'Auto',
    capacity: 'Up to 3 passengers',
    desc: 'Everyday city travel with transparent meter rates',
    img: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=400&auto=format&fit=crop&q=80',
    emoji: '🛺',
    bg: 'bg-[#fff6e5]',
    baseFare: 35,
    includedKm: 1.5,
    freeLoadingMins: 5,
    subsequentPerKm: 11.0,
    intercitySubsequentPerKm: 0,
    isIntercityAllowed: false,
  },
  {
    type: 'RIDE_ECONOMY',
    name: 'Economy',
    capacity: 'Up to 4 passengers',
    desc: 'Reliable everyday AC hatchback for city rides',
    img: 'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=400&auto=format&fit=crop&q=80',
    emoji: '🚗',
    bg: 'bg-[#eaf3ff]',
    baseFare: 65,
    includedKm: 2.0,
    freeLoadingMins: 10,
    subsequentPerKm: 14.0,
    intercitySubsequentPerKm: 13.0,
    isIntercityAllowed: true,
  },
  {
    type: 'RIDE_PRIME',
    name: 'Prime',
    capacity: 'Up to 4 passengers',
    desc: 'Extra comfort sedan for city & highway travel',
    img: 'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=400&auto=format&fit=crop&q=80',
    emoji: '🚙',
    bg: 'bg-[#edeaff]',
    baseFare: 95,
    includedKm: 2.0,
    freeLoadingMins: 10,
    subsequentPerKm: 17.0,
    intercitySubsequentPerKm: 15.0,
    isIntercityAllowed: true,
  },
  {
    type: 'RIDE_SUV',
    name: 'SUV',
    capacity: 'Up to 6 passengers',
    desc: 'Spacious 6-seater with luggage room for the whole crew',
    img: 'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=400&auto=format&fit=crop&q=80',
    emoji: '🚘',
    bg: 'bg-[#eef2f7]',
    baseFare: 145,
    includedKm: 2.0,
    freeLoadingMins: 10,
    subsequentPerKm: 22.0,
    intercitySubsequentPerKm: 19.0,
    isIntercityAllowed: true,
  },
  {
    type: 'OUTSTATION_TRAVELLER',
    name: 'Force Traveller',
    capacity: '9–17 passengers',
    desc: 'Group highway travel made comfortable & reliable',
    img: 'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=400&auto=format&fit=crop&q=80',
    emoji: '🚐',
    bg: 'bg-[#e6faf3]',
    baseFare: 1450,
    includedKm: 10.0,
    freeLoadingMins: 30,
    subsequentPerKm: 32.0,
    intercitySubsequentPerKm: 28.0,
    isIntercityAllowed: true,
  },
];

export interface FareCalculation {
  vehicleType: string;
  baseFare: number;
  includedKm: number;
  freeLoadingMins: number;
  subsequentDistanceKm: number;
  subsequentKmRate: number;
  distanceCharge: number;
  estimatedToll: number;
  grossFare: number;
  finalFare: number;
  isIntercity: boolean;
}

/**
 * Calculates Porter-Grade Pricing Criteria with Telescopic Distance & Highway Tolls
 */
export function calculatePorterFare(
  vehicle: VehicleCategory,
  distanceKm: number,
  isIntercity: boolean,
  hasPromo: boolean = false
): FareCalculation {
  const roundedDist = Math.max(1, Math.round(distanceKm * 10) / 10);
  const extraDist = Math.max(0, roundedDist - vehicle.includedKm);

  let perKmRate = isIntercity ? vehicle.intercitySubsequentPerKm : vehicle.subsequentPerKm;

  // Telescopic Pricing: If distance is beyond 50km, apply long-haul tapering discount on distance
  if (isIntercity && roundedDist > 50) {
    perKmRate = perKmRate * 0.92; // 8% long-haul distance discount
  }

  const distanceCharge = Math.round(extraDist * perKmRate);

  // Toll Estimation for Between Cities:
  // National/State highway tolls estimated at ~₹2.2/km for vehicles on trips > 25km
  let estimatedToll = 0;
  if (isIntercity && roundedDist > 25) {
    const tollPerKm =
      vehicle.type === 'CANTER_14FT' ? 3.5 : vehicle.type === 'TATA_407' ? 2.8 : 2.2;
    estimatedToll = Math.round((roundedDist - 20) * tollPerKm);
  }

  const grossFare = vehicle.baseFare + distanceCharge + estimatedToll;
  const finalFare = hasPromo ? Math.round(grossFare * 0.8) : grossFare;

  return {
    vehicleType: vehicle.type,
    baseFare: vehicle.baseFare,
    includedKm: vehicle.includedKm,
    freeLoadingMins: vehicle.freeLoadingMins,
    subsequentDistanceKm: Math.round(extraDist * 10) / 10,
    subsequentKmRate: Math.round(perKmRate * 10) / 10,
    distanceCharge,
    estimatedToll,
    grossFare,
    finalFare,
    isIntercity,
  };
}

/**
 * Haversine formula to compute great-circle distance in kilometers
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLine = R * c;

  return Math.round(straightLine * 10) / 10;
}
