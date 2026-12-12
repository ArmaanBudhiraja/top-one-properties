import { AreaUnit } from './enums';

export interface AreaUnitInfo {
  unit: AreaUnit;
  label: string;
  shortLabel: string;
  sqFtMultiplier: number;
}

/**
 * Indian property measurement units tailored for Ambala / Haryana real estate.
 */
export const AREA_UNITS: Record<AreaUnit, AreaUnitInfo> = {
  [AreaUnit.SQ_FT]: {
    unit: AreaUnit.SQ_FT,
    label: 'Square Feet',
    shortLabel: 'Sq. Ft.',
    sqFtMultiplier: 1,
  },
  [AreaUnit.SQ_YD]: {
    unit: AreaUnit.SQ_YD,
    label: 'Square Yards (Gaj)',
    shortLabel: 'Sq. Yd. (Gaj)',
    sqFtMultiplier: 9,
  },
  [AreaUnit.MARLA]: {
    unit: AreaUnit.MARLA,
    label: 'Marla',
    shortLabel: 'Marla',
    sqFtMultiplier: 272.25,
  },
  [AreaUnit.KANAL]: {
    unit: AreaUnit.KANAL,
    label: 'Kanal',
    shortLabel: 'Kanal',
    sqFtMultiplier: 5445,
  },
  [AreaUnit.ACRE]: {
    unit: AreaUnit.ACRE,
    label: 'Acre',
    shortLabel: 'Acre',
    sqFtMultiplier: 43560,
  },
  [AreaUnit.HECTARE]: {
    unit: AreaUnit.HECTARE,
    label: 'Hectare',
    shortLabel: 'Hectare',
    sqFtMultiplier: 107639.104,
  },
};

export function toSquareFeet(value: number, unit: AreaUnit): number {
  return Number((value * AREA_UNITS[unit].sqFtMultiplier).toFixed(2));
}

export function formatArea(value: number, unit: AreaUnit): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted} ${AREA_UNITS[unit].shortLabel}`;
}

export function formatInrPrice(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2)} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2)} Lakh`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

