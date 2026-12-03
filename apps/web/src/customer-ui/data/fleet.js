import { ALL_VEHICLES } from '../../lib/pricing';

export const serviceCategories = [
  {
    id: 'ride',
    label: 'Ride',
    shortLabel: 'Passenger rides',
    description: 'Get there comfortably, on your schedule.',
    icon: 'ride',
    badge: '2-wheeler to SUV',
  },
  {
    id: 'city-logistics',
    label: 'Local freight',
    shortLabel: 'Within Delhi NCR',
    description: 'Small parcels, stock and bulky goods across Delhi NCR.',
    icon: 'city-logistics',
    badge: 'Same-city delivery',
  },
  {
    id: 'outstation',
    label: 'Outstation',
    shortLabel: 'Between cities',
    description: 'Plan an intercity trip with a vehicle that fits.',
    icon: 'outstation',
    badge: 'Date & time booking',
  },
  {
    id: 'outstation-logistics',
    label: 'Intercity freight',
    shortLabel: 'Long-haul freight',
    description: 'Schedule a truck or pickup for an intercity shipment.',
    icon: 'freight',
    badge: 'Route-based estimate',
  },
];

const typesByCategory = {
  ride: ['RIDE_BIKE', 'RIDE_ERICKSHAW', 'RIDE_AUTO', 'RIDE_ECONOMY', 'RIDE_PRIME', 'RIDE_SUV'],
  'city-logistics': ['TWO_WHEELER', 'THREE_WHEELER', 'THREE_WHEELER_ELECTRIC', 'TATA_ACE'],
  outstation: ['RIDE_PRIME', 'RIDE_SUV', 'OUTSTATION_TRAVELLER'],
  'outstation-logistics': ['TATA_ACE', 'PICKUP_8FT', 'TATA_407', 'CANTER_14FT'],
};

const accents = ['violet', 'mint', 'amber', 'blue', 'slate'];

function toFleetOption(vehicle, index) {
  return {
    id: vehicle.type.toLowerCase(),
    type: vehicle.type,
    name: vehicle.name,
    subtitle: vehicle.desc,
    capacity: vehicle.capacity,
    eta: 'Route estimate',
    priceLabel: 'Route-based estimate',
    emoji: vehicle.emoji,
    accent: accents[index % accents.length],
  };
}

export function getVehicles(categoryId) {
  const orderedTypes = typesByCategory[categoryId];
  if (!orderedTypes) throw new Error(`Unknown Portex service category: ${categoryId}`);
  const byType = new Map(ALL_VEHICLES.map((vehicle) => [vehicle.type, vehicle]));
  return orderedTypes
    .map((type) => byType.get(type))
    .filter(Boolean)
    .map(toFleetOption);
}

export function getInitialVehicle(categoryId) {
  const vehicle = getVehicles(categoryId)[0];
  if (!vehicle) throw new Error(`No vehicles configured for Portex service category: ${categoryId}`);
  return vehicle;
}
