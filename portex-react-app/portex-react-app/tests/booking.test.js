import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBookingSummary, getLocalDateValue, getServiceModeLabel } from '../src/lib/booking.js';
import { getInitialVehicle, getVehicles, serviceCategories } from '../src/data/fleet.js';

test('all four service categories expose a non-empty fleet', () => {
  assert.equal(serviceCategories.length, 4);
  for (const category of serviceCategories) {
    assert.ok(getVehicles(category.id).length > 0, `${category.id} should have vehicles`);
    assert.ok(getInitialVehicle(category.id), `${category.id} should have a default vehicle`);
  }
});

test('the requested fleet options are represented in each service', () => {
  assert.deepEqual(getVehicles('ride').map(({ name }) => name), ['Bike', 'E-rickshaw', 'Auto', 'Economy', 'Prime', 'SUV']);
  assert.deepEqual(getVehicles('city-logistics').map(({ name }) => name), ['Bike carrier', 'E-rickshaw', 'Auto', 'Tempo', 'Mini truck (ACE)', 'Truck']);
  assert.deepEqual(getVehicles('outstation').map(({ name }) => name), ['Prime', 'SUV', 'Force Traveller']);
  assert.deepEqual(getVehicles('outstation-logistics').map(({ name }) => name), ['Mini truck (ACE)', 'Truck', 'Carrier']);
});

test('outstation bookings require date and time', () => {
  const category = serviceCategories.find(({ id }) => id === 'outstation');
  const vehicle = getInitialVehicle('outstation');
  assert.throws(() => buildBookingSummary({
    category,
    vehicle,
    pickup: 'Delhi',
    drop: 'Jaipur',
    scheduled: true,
    date: '',
    time: '',
  }), /Choose a pickup date and time/);
});

test('booking summary preserves the selected route and scheduled pickup', () => {
  const category = serviceCategories.find(({ id }) => id === 'outstation');
  const vehicle = getInitialVehicle('outstation');
  const summary = buildBookingSummary({
    category,
    vehicle,
    pickup: 'Delhi',
    drop: 'Jaipur',
    scheduled: true,
    date: '2026-12-10',
    time: '08:30',
  });
  assert.equal(summary.category, 'Outstation ride');
  assert.equal(summary.vehicle, 'Prime');
  assert.equal(summary.pickupWindow, '2026-12-10 at 08:30');
});

test('booking summaries reject blank pickup and drop values', () => {
  const category = serviceCategories.find(({ id }) => id === 'ride');
  assert.throws(() => buildBookingSummary({
    category,
    vehicle: getInitialVehicle('ride'),
    pickup: ' ',
    drop: 'Delhi',
    scheduled: false,
    date: '',
    time: '',
  }), /Enter both pickup and drop locations/);
});

test('service labels and local date formatting are stable', () => {
  assert.equal(getServiceModeLabel('outstation-logistics'), 'Outstation freight');
  assert.equal(getLocalDateValue(new Date(2026, 11, 2)), '2026-12-02');
});

test('unknown service identifiers fail explicitly instead of returning an empty fleet', () => {
  assert.throws(() => getVehicles('unknown'), /Unknown Portex service category/);
  assert.throws(() => getServiceModeLabel('unknown'), /Unknown Portex service category/);
});
