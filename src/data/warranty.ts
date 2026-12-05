/**
 * Tesla new-vehicle limited warranty (U.S.) — illustrative dual clocks.
 * Terms vary by model year, region, and delivery docs. Demo only.
 */

export type WarrantyBlock = {
  id: string;
  name: string;
  shortName: string;
  years: number;
  /** Mileage limit, or null when the block has no mileage limit (time only) */
  miles: number | null;
  description: string;
  color: string;
};

export type VehicleModel = {
  id: string;
  name: string;
  /** Battery & drive unit miles limit (years usually 8) */
  batteryDriveMiles: number;
  batteryDriveYears: number;
  note?: string;
};

/** Common U.S. new Tesla battery/drive-unit limits */
export const VEHICLE_MODELS: VehicleModel[] = [
  {
    id: 'y-lr',
    name: 'Model Y Long Range / Performance',
    batteryDriveMiles: 120_000,
    batteryDriveYears: 8,
  },
  {
    id: 'y-rwd',
    name: 'Model Y RWD',
    batteryDriveMiles: 100_000,
    batteryDriveYears: 8,
    note: 'Some RWD trims are 8 yr / 100k mi — confirm your window sticker.',
  },
  {
    id: '3-lr',
    name: 'Model 3 Long Range / Performance',
    batteryDriveMiles: 120_000,
    batteryDriveYears: 8,
  },
  {
    id: '3-rwd',
    name: 'Model 3 RWD / Standard',
    batteryDriveMiles: 100_000,
    batteryDriveYears: 8,
  },
  {
    id: 's',
    name: 'Model S',
    batteryDriveMiles: 150_000,
    batteryDriveYears: 8,
  },
  {
    id: 'x',
    name: 'Model X',
    batteryDriveMiles: 150_000,
    batteryDriveYears: 8,
  },
  {
    id: 'ct',
    name: 'Cybertruck',
    batteryDriveMiles: 150_000,
    batteryDriveYears: 8,
    note: 'Confirm exact battery/drive unit terms on your delivery documents.',
  },
  {
    id: 'custom',
    name: 'Custom (enter miles below)',
    batteryDriveMiles: 120_000,
    batteryDriveYears: 8,
  },
];

export function blocksForModel(model: VehicleModel): WarrantyBlock[] {
  return [
    {
      id: 'basic',
      name: 'Basic Vehicle Limited Warranty',
      shortName: 'Basic vehicle',
      years: 4,
      miles: 50_000,
      description:
        'New vehicle limited warranty covering defects in materials or workmanship (parts & labor under Tesla terms). Ends at 4 years or 50,000 miles, whichever comes first.',
      color: 'sky',
    },
    {
      id: 'restraint',
      name: 'Supplemental Restraint System',
      shortName: 'Airbags / SRS',
      years: 5,
      miles: 60_000,
      description:
        'Often listed separately: 5 years or 60,000 miles, whichever first.',
      color: 'violet',
    },
    {
      id: 'battery-drive',
      name: 'Battery & Drive Unit',
      shortName: 'Powertrain (HV + drive)',
      years: model.batteryDriveYears,
      miles: model.batteryDriveMiles,
      description: `High voltage battery and drive unit coverage — commonly ${model.batteryDriveYears} years or ${model.batteryDriveMiles.toLocaleString()} miles, whichever first. Retention of capacity is subject to Tesla’s published terms.`,
      color: 'red',
    },
    {
      id: 'body-rust',
      name: 'Body Rust Limited Warranty',
      shortName: 'Body rust-through',
      years: 12,
      miles: null,
      description:
        'Covers rust-through (perforation) of body panels for 12 years with no mileage limit, so it always ends on the calendar date. Paint defects are covered under the Basic Vehicle Limited Warranty, not here.',
      color: 'amber',
    },
  ];
}

export type VehicleInput = {
  purchaseDate: string; // ISO date
  currentMiles: number;
  /** Expected miles driven per year (for projections) */
  milesPerYear: number;
  modelId: string;
  customBatteryMiles: number;
};

export type DualClockStatus = {
  block: WarrantyBlock;
  /** Calendar end date */
  calendarEnd: Date;
  /** Miles remaining until mile limit (negative if over; Infinity if no mile limit) */
  milesRemaining: number;
  /** Days remaining until calendar end (can be negative) */
  daysRemaining: number;
  /** Which limit hits first if continuing at milesPerYear */
  firstLimit: 'calendar' | 'miles' | 'tied' | 'expired';
  firstLimitLabel: string;
  /** Date when mile limit is projected to hit at current pace (null if no mile limit, 0 mi/yr, or already past) */
  milesEndProjected: Date | null;
  /** Whichever-first end date; null when it ended on miles on an unknown past date */
  expiresOn: Date | null;
  /** Which clock ended the block, if expired */
  endedBy: 'miles' | 'calendar' | null;
  /** 0–100 remaining on the tighter limit */
  percentRemaining: number;
  /** Miles per year that would make both clocks expire together */
  balanceMilesPerYear: number | null;
  /** Status chip */
  status: 'active' | 'expiring' | 'expired';
  /** Human-readable insight */
  insight: string;
};

function addYears(d: Date, years: number): Date {
  const x = new Date(d);
  x.setFullYear(x.getFullYear() + years);
  return x;
}

function daysBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 86_400_000;
}

function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setTime(x.getTime() + days * 86_400_000);
  return x;
}

/** Projections further out than this are shown as "beyond" rather than a date */
const MAX_PROJECTION_YEARS = 50;

export function resolveModel(input: VehicleInput): VehicleModel {
  const base =
    VEHICLE_MODELS.find((m) => m.id === input.modelId) ?? VEHICLE_MODELS[0];
  if (base.id === 'custom') {
    return {
      ...base,
      batteryDriveMiles: Math.max(1_000, input.customBatteryMiles || 120_000),
    };
  }
  return base;
}

/** Today at local noon, so date math is not thrown off by time of day */
export function today(): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}

/** True when the ISO date is after today */
export function isFutureDate(iso: string): boolean {
  const p = parseISODate(iso);
  return !!p && p.getTime() > today().getTime();
}

export function computeDualClocks(
  input: VehicleInput,
  asOf: Date = today(),
): DualClockStatus[] {
  const purchase =
    parseISODate(input.purchaseDate) ??
    parseISODate(DEFAULT_INPUT.purchaseDate) ??
    asOf;
  const model = resolveModel(input);
  const blocks = blocksForModel(model);
  const milesNow = Math.max(0, Number.isFinite(input.currentMiles) ? input.currentMiles : 0);
  const mpy = Math.max(0, Number.isFinite(input.milesPerYear) ? input.milesPerYear : 0);

  return blocks.map((block) => {
    const calendarEnd = addYears(purchase, block.years);
    const daysRemaining = daysBetween(asOf, calendarEnd);
    const hasMileLimit = block.miles != null;
    const milesRemaining = hasMileLimit ? (block.miles as number) - milesNow : Infinity;

    const calExpired = daysRemaining < 0;
    const miExpired = hasMileLimit && milesRemaining <= 0;
    const expired = calExpired || miExpired;

    // Projected date when odometer hits the mile limit at constant pace
    let milesEndProjected: Date | null = null;
    if (hasMileLimit && !miExpired && mpy > 0) {
      const yearsToMiles = milesRemaining / mpy;
      if (yearsToMiles <= MAX_PROJECTION_YEARS) {
        milesEndProjected = addDays(asOf, yearsToMiles * 365.25);
      }
    }

    // Which clock ended it (if expired)?
    let endedBy: DualClockStatus['endedBy'] = null;
    if (expired) {
      if (miExpired && !calExpired) endedBy = 'miles';
      else if (calExpired && !miExpired) endedBy = 'calendar';
      else {
        // Both past: estimate when the miles ran out using the projected pace
        const daysSinceMiles = mpy > 0 ? ((milesNow - (block.miles as number)) / mpy) * 365.25 : Infinity;
        endedBy = -daysRemaining < daysSinceMiles ? 'miles' : 'calendar';
      }
    }

    // Which hits first going forward?
    let firstLimit: DualClockStatus['firstLimit'] = 'calendar';
    if (expired) {
      firstLimit = 'expired';
    } else if (milesEndProjected) {
      const daysToMiles = daysBetween(asOf, milesEndProjected);
      const delta = daysToMiles - daysRemaining;
      if (Math.abs(delta) < 14) firstLimit = 'tied';
      else if (daysToMiles < daysRemaining) firstLimit = 'miles';
      else firstLimit = 'calendar';
    }

    // Whichever-first expiry
    let expiresOn: Date | null = calendarEnd;
    if (expired) {
      expiresOn = endedBy === 'calendar' ? calendarEnd : null;
    } else if (firstLimit === 'miles' && milesEndProjected) {
      expiresOn = milesEndProjected;
    }

    // % remaining on the tighter limit
    const calPct = Math.max(
      0,
      Math.min(100, (daysRemaining / (block.years * 365.25)) * 100),
    );
    const miPct = hasMileLimit
      ? Math.max(0, Math.min(100, (milesRemaining / (block.miles as number)) * 100))
      : 100;
    const percentRemaining = expired ? 0 : Math.min(calPct, miPct);

    // Miles/year that would make both clocks hit on the calendar end date
    let balanceMilesPerYear: number | null = null;
    if (hasMileLimit && !expired && daysRemaining > 30 && milesRemaining > 0) {
      balanceMilesPerYear = Math.round(milesRemaining / (daysRemaining / 365.25));
    }

    let firstLimitLabel = '';
    if (expired) {
      firstLimitLabel = endedBy === 'miles' ? 'Ended on miles' : 'Ended on calendar';
    } else if (!hasMileLimit) {
      firstLimitLabel = 'No mileage limit · ends on date';
    } else if (mpy <= 0) {
      firstLimitLabel = 'Set miles/year to project';
    } else if (firstLimit === 'miles') {
      firstLimitLabel = 'Miles hit first';
    } else if (firstLimit === 'calendar') {
      firstLimitLabel = 'Calendar hits first';
    } else {
      firstLimitLabel = 'Nearly aligned';
    }

    const mpyText = mpy.toLocaleString();
    let insight = '';
    if (expired) {
      insight =
        endedBy === 'miles'
          ? `This coverage ended when the odometer passed ${(block.miles as number).toLocaleString()} miles, before the ${block.years}-year date.`
          : `This coverage ended on ${toISODateString(calendarEnd)}, the ${block.years}-year date.`;
    } else if (!hasMileLimit) {
      insight = `No mileage limit — coverage runs until ${toISODateString(calendarEnd)} no matter how much you drive.`;
    } else if (mpy <= 0) {
      insight = `Enter your expected miles per year to see which limit hits first. To use all ${Math.round(milesRemaining).toLocaleString()} remaining miles by the calendar end, you would average about ${balanceMilesPerYear?.toLocaleString() ?? '—'} mi/yr.`;
    } else if (firstLimit === 'miles' && milesEndProjected) {
      const moEarly = Math.round(
        (daysRemaining - daysBetween(asOf, milesEndProjected)) / 30.44,
      );
      insight = `At ${mpyText} mi/yr, you burn the mile limit ~${Math.max(0, moEarly)} months before the ${block.years}-year date. Drive less (about ${balanceMilesPerYear?.toLocaleString() ?? '—'} mi/yr) to align both clocks.`;
    } else if (firstLimit === 'calendar') {
      const spare = milesRemaining - (daysRemaining / 365.25) * mpy;
      insight = `At ${mpyText} mi/yr, time expires first — you would have ~${Math.max(0, Math.round(spare)).toLocaleString()} miles “left” unused on this block. Drive more (~${balanceMilesPerYear?.toLocaleString() ?? '—'} mi/yr) to use the mile limit by the calendar end.`;
    } else {
      insight = `Your pace nearly aligns years and miles — both limits land around the same time.`;
    }

    let status: DualClockStatus['status'] = 'active';
    if (expired) status = 'expired';
    else if (
      percentRemaining <= 15 ||
      daysRemaining <= 90 ||
      (hasMileLimit && milesRemaining <= 3000)
    )
      status = 'expiring';

    return {
      block,
      calendarEnd,
      milesRemaining,
      daysRemaining,
      firstLimit,
      firstLimitLabel,
      milesEndProjected,
      expiresOn,
      endedBy,
      percentRemaining,
      balanceMilesPerYear,
      status,
      insight,
    };
  });
}

/** Parse yyyy-mm-dd (or Date) safely; returns null if invalid */
export function parseISODate(value: string | null | undefined): Date | null {
  if (!value || typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const dt = new Date(y, mo - 1, d, 12, 0, 0, 0);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== mo - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function toISODateString(d: Date): string {
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

export function yearsSincePurchase(purchaseDate: string, asOf = today()): number {
  const p = parseISODate(purchaseDate);
  if (!p) return 0;
  return Math.max(0, daysBetween(p, asOf) / 365.25);
}

export function formatDate(d: Date | null): string {
  if (!d || Number.isNaN(d.getTime())) return '—';
  return toISODateString(d);
}

export function buildISODate(year: number, month: number, day: number): string {
  return toISODateString(new Date(year, month - 1, day, 12, 0, 0, 0));
}

export function formatMiles(n: number): string {
  return Math.round(n).toLocaleString() + ' mi';
}

export const STORAGE_KEY = 'tesla-warranty-planner-v1';

function defaultPurchaseDate(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return toISODateString(d);
}

export const DEFAULT_INPUT: VehicleInput = {
  purchaseDate: defaultPurchaseDate(),
  currentMiles: 12_000,
  milesPerYear: 12_000,
  modelId: 'y-lr',
  customBatteryMiles: 120_000,
};
