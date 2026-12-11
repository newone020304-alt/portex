import React from 'react';
import { Car, Package, Route, Truck, ShieldAlert } from 'lucide-react';
import type { ServiceCategoryConfig } from '@/config/services';

interface ServiceCategoryGridProps {
  services: ServiceCategoryConfig[];
  onSelectService: (category: ServiceCategoryConfig) => void;
  onOpenVehicle: () => void;
}

const ICONS = {
  bike: Car,
  package: Truck,
  mapPin: Route,
  truck: Package,
};

export function ServiceCategoryGrid({
  services,
  onSelectService,
  onOpenVehicle,
}: ServiceCategoryGridProps) {
  if (services.length === 0) {
    return (
      <section aria-label="Available Services" className="space-y-3">
        <h2 className="text-[17px] leading-[22px] font-semibold text-on-surface">
          Available Services
        </h2>
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-on-surface">
                Verification Required
              </h3>
              <p className="text-[12px] text-on-surface-variant truncate">
                Approve vehicle &amp; documents to unlock categories.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenVehicle}
            className="text-[12px] font-semibold text-primary-container shrink-0"
          >
            Check →
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Available Services" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] leading-[22px] font-semibold text-on-surface">
          Available Services
        </h2>
      </div>

      <div
        className={`grid gap-3 ${services.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
      >
        {services.map((service) => {
          const Icon = ICONS[service.iconName];
          return (
            <button
              key={service.id}
              type="button"
              onClick={() => onSelectService(service)}
              className="bg-surface-container-lowest rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3 text-left hover:bg-surface-container-low active:scale-95 transition-all duration-200"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-fixed flex items-center justify-center text-primary-container">
                <Icon className="w-[22px] h-[22px]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-[15px] leading-[20px] font-semibold text-on-surface">
                  {service.title}
                </h3>
                <p className="text-[11px] leading-[14px] font-medium text-on-surface-variant">
                  {service.subtitle}
                </p>
              </div>
              <span className="text-[12px] leading-[16px] text-primary-container font-semibold">
                View services →
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
