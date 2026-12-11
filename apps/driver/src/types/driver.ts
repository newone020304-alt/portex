export type ServiceCategoryId =
  | 'ride'
  | 'in-city-logistics'
  | 'outstation'
  | 'outstation-logistics';

export type PortalTab = 'home' | 'trips' | 'earnings' | 'wallet';

export type PortalView =
  | PortalTab
  | 'availability'
  | 'vehicle'
  | 'documents'
  | 'ratings'
  | 'support';

export interface DriverVehicle {
  id?: string;
  registrationNumber: string;
  model: string;
  type: string;
  capacityKg?: number;
  status?: string;
}

export interface DriverPartnerInfo {
  id?: string;
  name?: string;
}

export interface DriverProfile {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  email?: string;
  isOnline: boolean;
  currentLat?: number;
  currentLng?: number;
  lastLocationAt?: string;
  status: string;
  rating: number;
  totalTrips: number;
  profilePhotoUrl?: string;
  licenseUrl?: string;
  drivingLicenseNumber?: string;
  partner?: DriverPartnerInfo;
  vehicle?: DriverVehicle;
}

export interface BookingSummary {
  id: string;
  bookingNumber?: string;
  status: string;
  vehicleType: string;
  vehicleName?: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  dropLat?: number | null;
  dropLng?: number | null;
  distanceKm?: number | string;
  durationMin?: number;
  totalAmount?: number;
  fare?: number;
  paymentMode?: string;
  goodsDescription?: string;
  cargoDesc?: string;
  assignedDriverId?: string;
  pickupOtp?: string;
  deliveryOtp?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingOffer {
  assignmentId: string;
  bookingId: string;
  bookingNumber?: string;
  vehicleType: string;
  pickupAddress: string;
  dropAddress: string;
  distanceKm?: number | string;
  estimatedEarning?: number;
  totalFare?: number;
  totalAmount?: number;
  paymentMode?: string;
  expiresInSeconds?: number;
  expiresAt?: string;
  goodsDescription?: string;
  booking?: BookingSummary;
}

export interface LedgerEntry {
  id: string;
  bookingId: string;
  type: 'TRIP_EARNING' | 'PLATFORM_COMMISSION' | 'COD_COLLECTION' | string;
  direction: 'CREDIT' | 'DEBIT';
  amount: number;
  reference: string;
  createdAt: string;
}

export interface EarningsSummary {
  partnerId?: string;
  legalName?: string;
  displayName?: string;
  commissionRate?: number;
  totalCredits?: number;
  totalDebits?: number;
  netPayableBalance?: number;
  netPayableToPartner?: number;
  completedBookings?: number;
  entries?: LedgerEntry[];
}
