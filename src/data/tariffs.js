// ILLUSTRATIVE SAMPLE TARIFFS ONLY. These are NOT official current rates.
// Users can edit every value on the Tariff Comparison page to match their real bill.
export const SAMPLE_TARIFFS = [
  {
    id: 'tar_adani', name: 'Adani Electricity (sample)', provider: 'Adani Electricity', sample: true,
    fixedCharge: 120, fuelPerUnit: 0.45, dutyPercent: 16, otherFlat: 0,
    slabs: [{ upTo: 100, rate: 3.5 }, { upTo: 300, rate: 6.8 }, { upTo: 500, rate: 10.5 }, { upTo: null, rate: 12.5 }],
  },
  {
    id: 'tar_tata', name: 'Tata Power (sample)', provider: 'Tata Power', sample: true,
    fixedCharge: 110, fuelPerUnit: 0.4, dutyPercent: 16, otherFlat: 0,
    slabs: [{ upTo: 100, rate: 3.0 }, { upTo: 300, rate: 6.2 }, { upTo: 500, rate: 9.8 }, { upTo: null, rate: 11.8 }],
  },
  {
    id: 'tar_best', name: 'BEST (sample)', provider: 'BEST', sample: true,
    fixedCharge: 90, fuelPerUnit: 0.5, dutyPercent: 16, otherFlat: 0,
    slabs: [{ upTo: 100, rate: 4.0 }, { upTo: 300, rate: 6.5 }, { upTo: 500, rate: 9.5 }, { upTo: null, rate: 11.0 }],
  },
  {
    id: 'tar_msedcl', name: 'MSEDCL (sample)', provider: 'MSEDCL', sample: true,
    fixedCharge: 130, fuelPerUnit: 0.6, dutyPercent: 16, otherFlat: 0,
    slabs: [{ upTo: 100, rate: 5.0 }, { upTo: 300, rate: 9.0 }, { upTo: 500, rate: 12.5 }, { upTo: null, rate: 14.5 }],
  },
]
