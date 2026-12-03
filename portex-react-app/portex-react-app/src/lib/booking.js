export function getLocalDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getServiceModeLabel(categoryId) {
  switch (categoryId) {
    case 'ride':
      return 'Passenger ride';
    case 'city-logistics':
      return 'In-city delivery';
    case 'outstation':
      return 'Outstation ride';
    case 'outstation-logistics':
      return 'Outstation freight';
    default:
      throw new Error(`Unknown Portex service category: ${categoryId}`);
  }
}

export function buildBookingSummary({ category, vehicle, pickup, drop, scheduled, date, time }) {
  if (!pickup.trim() || !drop.trim()) {
    throw new Error('Enter both pickup and drop locations to continue.');
  }

  if (scheduled && (!date || !time)) {
    throw new Error('Choose a pickup date and time to continue.');
  }

  if (!category || !vehicle) {
    throw new Error('Choose a service and vehicle to continue.');
  }

  return {
    category: getServiceModeLabel(category.id),
    vehicle: vehicle.name,
    pickup: pickup.trim(),
    drop: drop.trim(),
    pickupWindow: scheduled ? `${date} at ${time}` : 'As soon as possible',
  };
}
