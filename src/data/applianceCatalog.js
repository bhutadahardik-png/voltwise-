// Typical rated wattage / usage presets are only form suggestions; the user always enters actual values.
export const APPLIANCE_CATEGORIES = [
  { id: 'ac', label: 'Air Conditioner', watts: 1500, hours: 6, days: 25 },
  { id: 'refrigerator', label: 'Refrigerator', watts: 150, hours: 8, days: 30 },
  { id: 'tv', label: 'Television', watts: 100, hours: 4, days: 30 },
  { id: 'fan', label: 'Ceiling Fan', watts: 70, hours: 10, days: 30 },
  { id: 'washing', label: 'Washing Machine', watts: 500, hours: 1, days: 12 },
  { id: 'heater', label: 'Water Heater', watts: 2000, hours: 0.5, days: 30 },
  { id: 'microwave', label: 'Microwave', watts: 1200, hours: 0.25, days: 25 },
  { id: 'iron', label: 'Electric Iron', watts: 1000, hours: 0.3, days: 10 },
  { id: 'pump', label: 'Water Pump', watts: 750, hours: 0.5, days: 30 },
  { id: 'desktop', label: 'Desktop Computer', watts: 250, hours: 5, days: 26 },
  { id: 'laptop', label: 'Laptop', watts: 60, hours: 6, days: 26 },
  { id: 'lighting', label: 'Lighting', watts: 12, hours: 6, days: 30 },
  { id: 'other', label: 'Other', watts: 100, hours: 2, days: 30 },
]

export const categoryLabel = (id) => APPLIANCE_CATEGORIES.find((c) => c.id === id)?.label || 'Other'
