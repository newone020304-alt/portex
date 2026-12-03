'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  TrendingUp,
  Truck,
  Users,
  DollarSign,
  Activity,
  RefreshCw,
  AlertCircle,
  Radio,
} from 'lucide-react';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '') || '/api/v1';

export default function StandaloneAdminPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [selectedDriverForAssign, setSelectedDriverForAssign] = useState<string>('');

  async function loadDashboard() {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/admin/dashboard`);
      if (!res.ok) throw new Error(`Dashboard request failed (${res.status})`);
      const json = await res.json();
      setData(json);
      setDashboardError('');
      if (json.drivers?.length > 0 && !selectedDriverForAssign) {
        setSelectedDriverForAssign(json.drivers[0].id);
      }
    } catch (err) {
      console.error('Failed to load admin metrics:', err);
      setDashboardError(err instanceof Error ? err.message : 'Could not load dispatch data.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 8000);
    return () => clearInterval(interval);
  }, []);

  async function handleManualAssign(bookingId: string) {
    if (!selectedDriverForAssign) return;
    try {
      const res = await fetch(`${API_BASE}/admin/dispatch/${bookingId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId: selectedDriverForAssign }),
      });
      if (!res.ok) throw new Error('Assignment failed');
      alert('Manual dispatch assignment confirmed successfully!');
      loadDashboard();
    } catch (err: any) {
      alert(`Assignment failed: ${err.message}`);
    }
  }

  if (isLoading && !data) {
    return (
      <div className="py-24 text-center text-slate-500">
        <div className="w-10 h-10 rounded-full border-3 border-[#FF5500] border-t-transparent animate-spin mx-auto mb-3" />
        <p className="text-xs font-bold text-[#0B0F19]">Connecting to PORTEX Central Dispatcher...</p>
      </div>
    );
  }

  const overview = data?.overview || {};

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-squircle-lg p-6 sm:p-7 border border-slate-200/80 shadow-card-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5500] animate-ping" />
            <span className="text-xs font-extrabold text-[#FF5500] uppercase tracking-wider">
              CENTRAL OPERATIONS COMMAND
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0B0F19] mt-1">
            Delhi NCR Real-Time Operations Desk
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Fleet and active booking overview, refreshed every eight seconds.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          className="tap-scale flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-all shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#FF5500]" />
          <span>Refresh Dashboard</span>
        </button>
      </div>

      {dashboardError && (
        <div role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>Could not refresh dispatch data: {dashboardError}</span>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-squircle-md border border-slate-200/80 shadow-card-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active Trips in Flight</span>
            <Activity className="w-4 h-4 text-[#FF5500]" />
          </div>
          <div className="text-3xl font-black text-[#0B0F19] font-mono">
            {overview.activeTripsCount || 0}
          </div>
          <p className="text-[11px] text-[#FF5500] font-bold">
            Fleet Utilization: {overview.fleetUtilizationRate || '0%'}
          </p>
        </div>

        <div className="bg-white p-5 rounded-squircle-md border border-slate-200/80 shadow-card-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Online Drivers</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-emerald-600 font-mono">
            {overview.onlineDriversCount || 0} / {overview.totalDriversCount || 0}
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            Fleet Capacity: {overview.totalVehiclesCount || 0} Vehicles
          </p>
        </div>

        <div className="bg-white p-5 rounded-squircle-md border border-slate-200/80 shadow-card-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Gross GMV (Delhi)</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-black text-[#0B0F19] font-mono">
            ₹{overview.totalRevenue || 0}
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            Completed: {overview.completedTripsCount || 0} Orders
          </p>
        </div>

        <div className="bg-white p-5 rounded-squircle-md border border-slate-200/80 shadow-card-soft space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Platform Revenue (15%)</span>
            <DollarSign className="w-4 h-4 text-[#FF5500]" />
          </div>
          <div className="text-3xl font-black text-[#FF5500] font-mono">
            ₹{overview.platformCommission || 0}
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            Fixed 15% Platform Take-Rate
          </p>
        </div>
      </div>

      {/* Active Bookings & Manual Dispatch Control */}
      <div className="bg-white p-6 sm:p-7 rounded-squircle-lg border border-slate-200/80 shadow-card-soft space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0B0F19] flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#FF5500]" />
            <span>Active Deliveries & Manual Dispatch Fallback</span>
          </h2>
          <span className="text-xs text-slate-400 font-medium">
            Auto-refreshes every 8 seconds
          </span>
        </div>

        {data?.activeTrips?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="p-3">Order Number</th>
                  <th className="p-3">Vehicle Class</th>
                  <th className="p-3">Delhi Route</th>
                  <th className="p-3">Live Status</th>
                  <th className="p-3">Assigned Driver</th>
                  <th className="p-3 text-right">Dispatch Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.activeTrips.map((trip: any) => (
                  <tr key={trip.id} className="hover:bg-slate-50/60">
                    <td className="p-3 font-mono font-bold text-[#0B0F19]">
                      #{trip.bookingNumber}
                      <span className="block text-[10px] text-slate-500 font-normal">
                        ₹{trip.totalAmount} ({trip.paymentMode})
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-slate-700">
                      {trip.vehicleType.replace(/_/g, ' ')}
                    </td>
                    <td className="p-3 text-slate-600 max-w-xs truncate">
                      <div>📍 {trip.pickupAddress}</div>
                      <div>🏁 {trip.dropAddress}</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#FF5500]/10 text-[#FF5500]">
                        {trip.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700">
                      {trip.assignedDriver ? (
                        <div>
                          <p className="font-bold">{trip.assignedDriver.name}</p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            {trip.assignedDriver.vehicle?.registrationNumber}
                          </p>
                        </div>
                      ) : (
                        <span className="text-amber-600 font-bold flex items-center gap-1">
                          <Radio className="w-3 h-3 animate-ping" />
                          Searching Driver...
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {trip.status === 'SEARCHING_DRIVER' && (
                        <div className="flex items-center justify-end gap-1.5">
                          <select
                            value={selectedDriverForAssign}
                            onChange={(e) => setSelectedDriverForAssign(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-squircle-sm px-2 py-1 text-[11px] text-[#0B0F19]"
                          >
                            {data.drivers?.map((d: any) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.vehicle})
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleManualAssign(trip.id)}
                            className="tap-scale px-3 py-1 bg-[#0B0F19] hover:bg-slate-800 text-white font-bold text-[11px] rounded-full"
                          >
                            Manual Assign
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400">
            No active trips in flight.
          </div>
        )}
      </div>

      {/* Fleet Supply Register */}
      <div className="bg-white p-6 sm:p-7 rounded-squircle-lg border border-slate-200/80 shadow-card-soft space-y-4">
        <h2 className="text-base font-extrabold text-[#0B0F19] flex items-center gap-2">
          <Users className="w-4 h-4 text-[#FF5500]" />
          <span>Delhi NCR Fleet Drivers (DL Registered)</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {data?.drivers?.map((d: any) => (
            <div
              key={d.id}
              className="p-4 rounded-squircle-sm bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-[#0B0F19]">{d.name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    d.isOnline
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {d.isOnline ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
              <p className="text-slate-500 font-mono text-[11px]">{d.phone}</p>
              <p className="text-[#FF5500] font-bold text-[11px]">{d.vehicle}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

