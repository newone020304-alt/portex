import { fetchJson } from '@/lib/api';
import type { EarningsSummary } from '@/types/driver';

export const earningsService = {
  getDriverEarnings(driverId: string): Promise<EarningsSummary> {
    return fetchJson(`/drivers/earnings?driverId=${encodeURIComponent(driverId)}`);
  },
};
