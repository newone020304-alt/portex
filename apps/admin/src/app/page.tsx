'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Truck,
  Users,
  DollarSign,
  Activity,
  RefreshCw,
  AlertCircle,
  Radio,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldAlert,
  KeyRound,
} from 'lucide-react';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '') || '/api/v1';

const ADMIN_KEY_STORAGE = 'portex_admin_api_key';

function getStoredAdminKey() {
  if (typeof window === 'undefined') return '';
  return window.sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
}

function StatusPill({ status }: { status?: string }) {
  if (status === 'APPROVED' || status === 'ACTIVE') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
        {status}
      </span>
    );
  }
  if (status === 'REJECTED' || status === 'SUSPENDED' || status === 'INACTIVE') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
        {status}
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
      {status || 'PENDING'}
    </span>
  );
}

export default function StandaloneAdminPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [busyDriverId, setBusyDriverId] = useState('');
  const [selectedDriverForAssign, setSelectedDriverForAssign] = useState<string>('');
  const [adminKey, setAdminKey] = useState('');
  const [requiresKey, setRequiresKey] = useState(false);

  useEffect(() => {
    setAdminKey(getStoredAdminKey());
  }, []);

  const adminFetch = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const key = getStoredAdminKey() || adminKey;
      const res = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(key ? { 'x-admin-key': key } : {}),
          ...init.headers,
        },
      });
      if (res.status === 401) {
        setRequiresKey(true);
      }
      return res;
    },
    [adminKey],
  );

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminFetch('/admin/dashboard');
      if (!res.ok) throw new Error(`Dashboard request failed (${res.status})`);
      const json = await res.json();
      setData(json);
      setDashboardError('');
      setRequiresKey(false);
      const eligible = (json.drivers || []).filter(
        (d: any) => d.status === 'APPROVED' && (!d.vehicleStatus || d.vehicleStatus === 'ACTIVE'),
      );
      if (eligible.length > 0 && !eligible.some((d: any) => d.id === selectedDriverForAssign)) {
        setSelectedDriverForAssign(eligible[0].id);
      }
    } catch (err) {
      console.error('Failed to load admin metrics:', err);
      setDashboardError(err instanceof Error ? err.message : 'Could not load dispatch data.');
    } finally {
      setIsLoading(false);
    }
  }, [adminFetch, selectedDriverForAssign]);

  useEffect(() => {
    void loadDashboard();
    const interval = setInterval(() => void loadDashboard(), 8000);
    return () => clearInterval(interval);
  }, [loadDashboard]);

  async function handleReviewDriver(
    driverId: string,
    driverName: string,
    action: 'approve' | 'reject' | 'suspend',
  ) {
    setBusyDriverId(driverId);
    setActionMessage('');
    setDashboardError('');
    try {
      const res = await adminFetch(`/admin/drivers/${encodeURIComponent(driverId)}/${action}`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Action failed (${res.status})`);
      }
      const verb =
        action === 'approve'
          ? 'approved and vehicle activated'
          : action === 'reject'
            ? 'rejected'
            : 'suspended';
      setActionMessage(`${driverName || 'Driver'} ${verb}.`);
      await loadDashboard();
    } catch (err: any) {
      setDashboardError(err?.message || 'Driver review update failed.');
    } finally {
      setBusyDriverId('');
    }
  }

  async function handleManualAssign(bookingId: string) {
    if (!selectedDriverForAssign) return;
    setActionMessage('');
    setDashboardError('');
    try {
      const res = await adminFetch(`/admin/dispatch/${encodeURIComponent(bookingId)}/assign`, {
        method: 'POST',
        body: JSON.stringify({ driverId: selectedDriverForAssign }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Assignment failed');
      }
      setActionMessage('Manual dispatch assignment confirmed successfully.');
      await loadDashboard();
    } catch (err: any) {
      setDashboardError(`Assignment failed: ${err.message}`);
    }
  }

  function handleSaveAdminKey(e: React.FormEvent) {
    e.preventDefault();
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(ADMIN_KEY_STORAGE, adminKey.trim());
    }
    void loadDashboard();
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
  const drivers = data?.drivers || [];
  const pendingDrivers = drivers.filter((d: any) => d.status === 'PENDING');
  const approvedDrivers = drivers.filter(
    (d: any) => d.status === 'APPROVED' && (!d.vehicleStatus || d.vehicleStatus === 'ACTIVE'),
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-squircle-lg p-6 sm:p-7 border border-slate-200/80 shadow-card-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5500] animate-ping" />
            <span className="text-xs font-extrabold text-[#FF5500] uppercase tracking-wider">
              CENTRAL OPERATIONS COMMAND · {data?.dataSource || 'CONNECTED'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0B0F19] mt-1">
            Delhi NCR Real-Time Operations Desk
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Fleet approvals, active bookings, and dispatch overview, refreshed every eight seconds.
          </p>
        </div>

        <button
          onClick={() => void loadDashboard()}
          className="tap-scale flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-all shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#FF5500]" />
          <span>Refresh Dashboard</span>
        </button>
      </div>

      {requiresKey && (
        <form
          onSubmit={handleSaveAdminKey}
          className="bg-white rounded-2xl border border-amber-300 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shadow-sm"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>Operator API key required:</span>
          </div>
          <input
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="Enter ADMIN_API_KEY"
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#0B0F19]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#0B0F19] text-white text-xs font-bold"
          >
            Unlock Desk
          </button>
        </form>
      )}

      {actionMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {dashboardError && (
        <div role="alert" className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>Could not complete request: {dashboardError}</span>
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
            Pending Review: {overview.pendingDriversCount || 0} · Vehicles: {overview.totalVehiclesCount || 0}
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

      {/* Pending Driver & Vehicle Approvals */}
      {pendingDrivers.length > 0 && (
        <div className="bg-white p-6 sm:p-7 rounded-squircle-lg border border-amber-300 shadow-card-soft space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#0B0F19] flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Pending Driver &amp; Vehicle Approvals ({pendingDrivers.length})</span>
            </h2>
            <span className="text-xs text-amber-800 font-semibold">
              Required before drivers can go online
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {pendingDrivers.map((d: any) => (
              <div
                key={d.id}
                className="p-4 rounded-squircle-sm bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-[#0B0F19] text-sm">{d.name}</p>
                    <p className="text-slate-600 font-mono text-[11px]">
                      {d.phone} {d.email ? `· ${d.email}` : ''}
                    </p>
                  </div>
                  <StatusPill status={d.status} />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-bold text-[#FF5500]">{d.vehicle}</span>
                  <StatusPill status={d.vehicleStatus} />
                  {d.licenseRef ? (
                    <span className="text-slate-600 font-mono">DL: {d.licenseRef}</span>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyDriverId === d.id}
                    onClick={() => void handleReviewDriver(d.id, d.name, 'approve')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{busyDriverId === d.id ? 'Saving…' : 'Approve Driver & Vehicle'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyDriverId === d.id}
                    onClick={() => void handleReviewDriver(d.id, d.name, 'reject')}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-[11px] disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
                            {approvedDrivers.length === 0 ? (
                              <option value="">No approved drivers</option>
                            ) : (
                              approvedDrivers.map((d: any) => (
                                <option key={d.id} value={d.id}>
                                  {d.name} ({d.vehicle})
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            disabled={!selectedDriverForAssign}
                            onClick={() => void handleManualAssign(trip.id)}
                            className="tap-scale px-3 py-1 bg-[#0B0F19] hover:bg-slate-800 text-white font-bold text-[11px] rounded-full disabled:opacity-50"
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
          <span>Registered Fleet Drivers &amp; Verification State</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {drivers.map((d: any) => (
            <div
              key={d.id}
              className="p-4 rounded-squircle-sm bg-slate-50 border border-slate-200 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#0B0F19] truncate">{d.name}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <StatusPill status={d.status} />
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
              </div>
              <p className="text-slate-500 font-mono text-[11px]">{d.phone}</p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[#FF5500] font-bold text-[11px] truncate">{d.vehicle}</p>
                <StatusPill status={d.vehicleStatus} />
              </div>
              {d.lastLocationAt ? (
                <p className="text-[10px] text-slate-400">
                  Last GPS: {new Date(d.lastLocationAt).toLocaleString()}
                </p>
              ) : (
                <p className="text-[10px] text-slate-400">No GPS ping recorded yet</p>
              )}

              <div className="flex items-center gap-1.5 pt-1">
                {d.status !== 'APPROVED' ? (
                  <button
                    type="button"
                    disabled={busyDriverId === d.id}
                    onClick={() => void handleReviewDriver(d.id, d.name, 'approve')}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] disabled:opacity-50"
                  >
                    Approve
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyDriverId === d.id}
                    onClick={() => void handleReviewDriver(d.id, d.name, 'suspend')}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-[10px] disabled:opacity-50"
                  >
                    <ShieldAlert className="w-3 h-3" />
                    <span>Suspend</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

