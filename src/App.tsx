import { useEffect, useMemo, useState } from 'react';
import {
  buildISODate,
  computeDualClocks,
  DEFAULT_INPUT,
  formatDate,
  formatMiles,
  isFutureDate,
  parseISODate,
  resolveModel,
  STORAGE_KEY,
  toISODateString,
  today,
  VEHICLE_MODELS,
  yearsSincePurchase,
  type DualClockStatus,
  type VehicleInput,
} from './data/warranty';

function loadInput(): VehicleInput {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INPUT };
    const parsed = JSON.parse(raw) as Partial<VehicleInput>;
    const merged: VehicleInput = { ...DEFAULT_INPUT, ...parsed };
    if (!parseISODate(merged.purchaseDate)) {
      merged.purchaseDate = DEFAULT_INPUT.purchaseDate;
    } else if (isFutureDate(merged.purchaseDate)) {
      merged.purchaseDate = toISODateString(today());
    }
    if (!Number.isFinite(merged.currentMiles) || merged.currentMiles < 0) {
      merged.currentMiles = DEFAULT_INPUT.currentMiles;
    }
    if (!Number.isFinite(merged.milesPerYear) || merged.milesPerYear < 0) {
      merged.milesPerYear = DEFAULT_INPUT.milesPerYear;
    }
    return merged;
  } catch {
    return { ...DEFAULT_INPUT };
  }
}

function splitDate(iso: string): { y: number; m: number; d: number } {
  const p = parseISODate(iso);
  if (!p) {
    const now = new Date();
    return {
      y: now.getFullYear() - 1,
      m: now.getMonth() + 1,
      d: now.getDate(),
    };
  }
  return { y: p.getFullYear(), m: p.getMonth() + 1, d: p.getDate() };
}

export default function App() {
  const [input, setInput] = useState<VehicleInput>(loadInput);
  const [selectedId, setSelectedId] = useState('basic');
  const [dateNote, setDateNote] = useState('');
  const parts = splitDate(input.purchaseDate);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
  }, [input]);

  const model = useMemo(() => resolveModel(input), [input]);
  const clocks = useMemo(() => computeDualClocks(input), [input]);
  const selected =
    clocks.find((c) => c.block.id === selectedId) ?? clocks[0];
  const yearsOwned = yearsSincePurchase(input.purchaseDate);

  const set = <K extends keyof VehicleInput>(
    key: K,
    value: VehicleInput[K],
  ) => {
    setInput((prev) => ({ ...prev, [key]: value }));
  };

  const setPurchasePart = (part: 'y' | 'm' | 'd', value: number) => {
    const cur = splitDate(input.purchaseDate);
    const next = {
      y: part === 'y' ? value : cur.y,
      m: part === 'm' ? value : cur.m,
      d: part === 'd' ? value : cur.d,
    };
    const dim = new Date(next.y, next.m, 0).getDate();
    next.d = Math.min(Math.max(1, next.d), dim);
    const iso = buildISODate(next.y, next.m, next.d);
    setPurchaseDate(iso);
  };

  /** Accept a delivery date, clamping future dates to today */
  const setPurchaseDate = (iso: string) => {
    if (!parseISODate(iso)) return;
    if (isFutureDate(iso)) {
      set('purchaseDate', toISODateString(today()));
      setDateNote('Delivery date can’t be in the future — set to today.');
    } else {
      set('purchaseDate', iso);
      setDateNote('');
    }
  };

  const basic = clocks.find((c) => c.block.id === 'basic');
  const powertrain = clocks.find((c) => c.block.id === 'battery-drive');

  const yearOptions = useMemo(() => {
    const now = new Date().getFullYear();
    const years: number[] = [];
    for (let y = now; y >= 2008; y--) years.push(y);
    return years;
  }, []);

  const daysInMonth = new Date(parts.y, parts.m, 0).getDate();

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-50">
        <strong className="font-semibold">Demo only — not a warranty certificate.</strong>{' '}
        Tesla coverage is <em>whichever comes first</em> (years or miles). Confirm
        your Purchase Agreement and New Vehicle Limited Warranty booklet. Not
        affiliated with Tesla, Inc.
      </div>

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-400">
            Tesla · Dual-clock warranty
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Warranty years vs miles
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Enter purchase date and odometer. See whether the{' '}
            <strong className="text-slate-200">4 yr / 50,000 mi</strong> basic
            warranty and the{' '}
            <strong className="text-slate-200">
              {model.batteryDriveYears} yr /{' '}
              {model.batteryDriveMiles.toLocaleString()} mi
            </strong>{' '}
            battery &amp; drive unit warranty burn on time or miles first — and
            what annual mileage would make both clocks line up.
          </p>
        </div>
        <a
          href="/projects"
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
        >
          ← Projects
        </a>
      </header>

      <section className="mb-6 grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-5 lg:grid-cols-2">
        <div className="space-y-3">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Purchase / delivery date
            </span>
            <div className="mt-1 grid grid-cols-3 gap-2">
              <label className="block min-w-0">
                <span className="mb-0.5 block text-[10px] text-slate-500">
                  Month
                </span>
                <select
                  className="input"
                  value={parts.m}
                  onChange={(e) =>
                    setPurchasePart('m', Number(e.target.value))
                  }
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, '0')} —{' '}
                      {new Date(2000, m - 1, 1).toLocaleString('en', {
                        month: 'short',
                      })}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block min-w-0">
                <span className="mb-0.5 block text-[10px] text-slate-500">
                  Day
                </span>
                <select
                  className="input"
                  value={Math.min(parts.d, daysInMonth)}
                  onChange={(e) =>
                    setPurchasePart('d', Number(e.target.value))
                  }
                >
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(
                    (d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="block min-w-0">
                <span className="mb-0.5 block text-[10px] text-slate-500">
                  Year
                </span>
                <select
                  className="input"
                  value={parts.y}
                  onChange={(e) =>
                    setPurchasePart('y', Number(e.target.value))
                  }
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-2 block">
              <span className="mb-0.5 block text-[10px] text-slate-500">
                Or calendar picker
              </span>
              <input
                type="date"
                className="input date-input"
                min="2008-01-01"
                max={toISODateString(new Date())}
                value={
                  parseISODate(input.purchaseDate) ? input.purchaseDate : ''
                }
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) setPurchaseDate(v);
                }}
              />
            </label>
            <p className="mt-1 text-[11px] tabular-nums text-slate-400">
              Selected:{' '}
              <span className="font-medium text-white">
                {parseISODate(input.purchaseDate)
                  ? input.purchaseDate
                  : '— choose month / day / year'}
              </span>
            </p>
            {dateNote && (
              <p className="mt-1 text-[11px] text-amber-200/80">{dateNote}</p>
            )}
          </div>

          <Field label="Current odometer (miles)">
            <input
              type="number"
              min={0}
              inputMode="numeric"
              className="input"
              value={input.currentMiles}
              onChange={(e) => {
                const n =
                  e.target.value === '' ? 0 : Number(e.target.value);
                set(
                  'currentMiles',
                  Number.isFinite(n) ? Math.max(0, n) : 0,
                );
              }}
            />
          </Field>
          <Field label="Expected miles per year (for projections)">
            <input
              type="number"
              min={0}
              inputMode="numeric"
              className="input"
              value={input.milesPerYear}
              onChange={(e) => {
                const n =
                  e.target.value === '' ? 0 : Number(e.target.value);
                set(
                  'milesPerYear',
                  Number.isFinite(n) ? Math.max(0, n) : 0,
                );
              }}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Used to project which limit hits first and the “balance” pace.
              {input.milesPerYear <= 0 && (
                <span className="text-amber-200/80">
                  {' '}
                  Enter a number above 0 to see projections.
                </span>
              )}
            </p>
          </Field>
        </div>

        <div className="space-y-3">
          <Field label="Vehicle (battery / drive unit miles)">
            <select
              className="input"
              value={input.modelId}
              onChange={(e) => set('modelId', e.target.value)}
            >
              {VEHICLE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.batteryDriveYears}y /{' '}
                  {m.batteryDriveMiles.toLocaleString()} mi
                </option>
              ))}
            </select>
            {model.note && (
              <p className="mt-1 text-[11px] text-amber-200/80">{model.note}</p>
            )}
          </Field>
          {input.modelId === 'custom' && (
            <Field label="Custom battery & drive unit miles">
              <input
                type="number"
                min={1000}
                className="input"
                value={input.customBatteryMiles}
                onChange={(e) =>
                  set(
                    'customBatteryMiles',
                    Number(e.target.value) || 120000,
                  )
                }
              />
            </Field>
          )}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <Stat label="Years owned" value={yearsOwned.toFixed(1)} />
            <Stat
              label="Miles so far"
              value={input.currentMiles.toLocaleString()}
            />
            <Stat
              label="Pace"
              value={
                input.milesPerYear > 0
                  ? `${input.milesPerYear.toLocaleString()}/yr`
                  : 'Not set'
              }
            />
          </div>
        </div>
      </section>

      <section className="mb-6 grid gap-4 md:grid-cols-2">
        {basic && (
          <GlanceCard
            title={`${basic.block.years} yr · ${basic.block.miles?.toLocaleString() ?? 'unlimited'} mi`}
            status={basic}
            accent="sky"
          />
        )}
        {powertrain && (
          <GlanceCard
            title={`${model.batteryDriveYears} yr · ${model.batteryDriveMiles.toLocaleString()} mi`}
            status={powertrain}
            accent="red"
          />
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2">
          {clocks.map((c) => (
            <button
              key={c.block.id}
              type="button"
              onClick={() => setSelectedId(c.block.id)}
              className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                selectedId === c.block.id
                  ? 'border-sky-400/50 bg-sky-500/15 ring-1 ring-sky-400/30'
                  : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">
                    {c.block.shortName}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {c.block.miles != null
                      ? `${c.block.years} yr or ${c.block.miles.toLocaleString()} mi`
                      : `${c.block.years} yr · no mileage limit`}
                  </div>
                </div>
                <StatusChip status={c} />
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/40">
                <div
                  className={`h-full rounded-full transition-all ${
                    c.status === 'expired'
                      ? 'bg-red-500'
                      : c.status === 'expiring'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.max(2, c.percentRemaining)}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400">
                {c.firstLimitLabel}
                {c.status !== 'expired' && c.balanceMilesPerYear != null
                  ? ` · align @ ~${c.balanceMilesPerYear.toLocaleString()} mi/yr`
                  : ''}
              </div>
            </button>
          ))}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 p-5 lg:col-span-3">
          {selected && <DetailPanel status={selected} input={input} />}
        </div>
      </div>

      <section className="mt-10 rounded-3xl border border-white/10 bg-gradient-to-br from-red-500/10 to-white/5 p-5">
        <h2 className="font-display text-xl font-semibold text-white">
          Making years and miles “the same point”
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Tesla warranties end at{' '}
          <strong className="text-slate-200">whichever comes first</strong>. If
          you drive more miles than the linear rate (miles limit ÷ years), the
          odometer burns the warranty early. If you drive less, calendar time
          runs out with miles still “left.”
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <FormulaCard
            title="Basic 4 / 50k linear pace"
            body="50,000 ÷ 4 = 12,500 mi/year. At that average, both clocks hit together after 4 years."
          />
          <FormulaCard
            title={`Battery ${model.batteryDriveYears} / ${model.batteryDriveMiles.toLocaleString()} pace`}
            body={`${model.batteryDriveMiles.toLocaleString()} ÷ ${model.batteryDriveYears} ≈ ${Math.round(model.batteryDriveMiles / model.batteryDriveYears).toLocaleString()} mi/year for simultaneous expiry.`}
          />
        </div>
        {basic && basic.balanceMilesPerYear != null && (
          <p className="mt-4 rounded-xl bg-black/30 px-4 py-3 text-sm text-sky-100">
            <strong>Your basic warranty balance pace from today:</strong> ~
            {basic.balanceMilesPerYear.toLocaleString()} mi/year to use the
            remaining miles by {formatDate(basic.calendarEnd)}.
            {powertrain && powertrain.balanceMilesPerYear != null && (
              <>
                {' '}
                For battery &amp; drive unit: ~
                {powertrain.balanceMilesPerYear.toLocaleString()} mi/year until{' '}
                {formatDate(powertrain.calendarEnd)}.
              </>
            )}
          </p>
        )}
      </section>

      <footer className="mt-12 border-t border-white/10 pt-6 text-xs leading-relaxed text-slate-600">
        Portfolio demo for{' '}
        <a
          href="https://bennettwells.net"
          className="underline hover:text-slate-400"
        >
          bennettwells.net
        </a>
        . Illustrative U.S. new-vehicle warranty structure. Always rely on your
        delivery documents and Tesla Service.
      </footer>

      <style>{`
        .input {
          width: 100%;
          margin-top: 0;
          border-radius: 0.75rem;
          border: 1px solid rgba(255,255,255,0.12);
          background: #0f172a;
          padding: 0.55rem 0.75rem;
          font-size: 0.875rem;
          color: #f8fafc;
          outline: none;
          color-scheme: dark;
        }
        .input:focus { border-color: rgba(56, 189, 248, 0.55); }
        .input option { background: #0f172a; color: #f8fafc; }
        .date-input {
          min-height: 2.5rem;
          color-scheme: dark;
        }
        .date-input::-webkit-calendar-picker-indicator {
          filter: invert(1);
          cursor: pointer;
          opacity: 0.85;
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="block">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/30 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="text-lg font-semibold tabular-nums text-white">{value}</div>
    </div>
  );
}

function StatusChip({ status }: { status: DualClockStatus }) {
  const cls =
    status.status === 'expired'
      ? 'bg-red-500/25 text-red-100'
      : status.status === 'expiring'
        ? 'bg-amber-500/25 text-amber-100'
        : 'bg-emerald-500/25 text-emerald-100';
  const label =
    status.status === 'expired'
      ? 'Expired'
      : status.status === 'expiring'
        ? 'Expiring soon'
        : 'Active';
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}
    >
      {label}
    </span>
  );
}

function GlanceCard({
  title,
  status,
  accent,
}: {
  title: string;
  status: DualClockStatus;
  accent: 'sky' | 'red';
}) {
  const ring =
    accent === 'red'
      ? 'border-red-500/30 from-red-500/15'
      : 'border-sky-500/30 from-sky-500/15';
  return (
    <div
      className={`rounded-3xl border bg-gradient-to-b ${ring} to-white/5 p-5`}
    >
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </div>
      <div className="mt-1 flex items-center gap-2">
        <h3 className="font-display text-lg font-semibold text-white">
          {status.block.shortName}
        </h3>
        <StatusChip status={status} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-black/30 px-3 py-2">
          <div className="text-[10px] text-slate-500">Calendar end</div>
          <div className="font-medium tabular-nums text-white">
            {formatDate(status.calendarEnd)}
          </div>
          <div className="text-[11px] text-slate-400">
            {status.endedBy === 'miles'
              ? 'Not reached — ended on miles'
              : status.daysRemaining >= 0
                ? `${Math.round(status.daysRemaining)} days left`
                : `${Math.round(-status.daysRemaining)} days ago`}
          </div>
        </div>
        <div className="rounded-xl bg-black/30 px-3 py-2">
          <div className="text-[10px] text-slate-500">Miles left</div>
          <div className="font-medium tabular-nums text-white">
            {status.block.miles == null
              ? 'No limit'
              : status.milesRemaining > 0
                ? formatMiles(status.milesRemaining)
                : 'Limit reached'}
          </div>
          <div className="text-[11px] text-slate-400">
            {status.block.miles == null
              ? 'time-only coverage'
              : status.milesRemaining > 0
                ? `of ${status.block.miles.toLocaleString()} mi cap`
                : `over by ${Math.round(-status.milesRemaining).toLocaleString()} mi`}
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs font-medium text-slate-200">
        {status.firstLimitLabel}
        {status.status !== 'expired' && status.milesEndProjected && (
          <> · mile clock ~{formatDate(status.milesEndProjected)}</>
        )}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
        {status.insight}
      </p>
    </div>
  );
}

function DetailPanel({
  status,
  input,
}: {
  status: DualClockStatus;
  input: VehicleInput;
}) {
  const { block } = status;
  const linearPace =
    block.miles != null ? Math.round(block.miles / block.years) : null;

  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        Coverage block
      </p>
      <h2 className="mt-1 text-xl font-semibold text-white">{block.name}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">
        {block.description}
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Tile
          label="Limit"
          value={
            block.miles != null
              ? `${block.years} years or ${block.miles.toLocaleString()} mi`
              : `${block.years} years, no mileage limit`
          }
        />
        <Tile
          label="Whichever first ends"
          value={
            status.expiresOn
              ? `${status.status === 'expired' ? 'Ended ' : ''}${formatDate(status.expiresOn)}`
              : 'Ended on miles (date not tracked)'
          }
        />
        <Tile
          label="Calendar remaining"
          value={
            status.endedBy === 'miles'
              ? 'Not applicable — ended on miles'
              : status.daysRemaining >= 0
                ? `${Math.round(status.daysRemaining)} days`
                : 'Past calendar limit'
          }
        />
        <Tile
          label="Miles remaining"
          value={
            block.miles == null
              ? 'No mileage limit'
              : status.milesRemaining > 0
                ? formatMiles(status.milesRemaining)
                : `Over limit by ${formatMiles(-status.milesRemaining)}`
          }
        />
        <Tile
          label="Linear pace (full term)"
          value={
            linearPace != null ? `${linearPace.toLocaleString()} mi/year` : '—'
          }
        />
        <Tile
          label="Your projected pace"
          value={
            input.milesPerYear > 0
              ? `${input.milesPerYear.toLocaleString()} mi/year`
              : 'Not set'
          }
        />
      </div>

      <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Dual clocks (used → limit)
      </h3>
      <div className="mt-3 space-y-3">
        <DualBar
          label="Calendar"
          usedLabel={`${Math.min(block.years, Math.max(0, block.years - status.daysRemaining / 365.25)).toFixed(1)} yr used`}
          remainLabel={
            status.daysRemaining >= 0
              ? `${(status.daysRemaining / 365.25).toFixed(1)} yr left`
              : 'Done'
          }
          pctUsed={Math.min(
            100,
            Math.max(
              0,
              100 - (status.daysRemaining / (block.years * 365.25)) * 100,
            ),
          )}
          color="bg-sky-400"
        />
        {block.miles != null && (
          <DualBar
            label="Miles"
            usedLabel={`${input.currentMiles.toLocaleString()} mi used`}
            remainLabel={
              status.milesRemaining > 0
                ? `${Math.round(status.milesRemaining).toLocaleString()} left`
                : `Over by ${Math.round(-status.milesRemaining).toLocaleString()}`
            }
            pctUsed={Math.min(
              100,
              Math.max(0, (input.currentMiles / block.miles) * 100),
            )}
            color="bg-red-400"
          />
        )}
      </div>

      {status.balanceMilesPerYear != null &&
        status.status !== 'expired' &&
        input.milesPerYear > 0 && (
        <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
            Align both clocks
          </div>
          <p className="mt-1 text-sm text-emerald-50">
            From today, average about{' '}
            <strong className="tabular-nums">
              {status.balanceMilesPerYear.toLocaleString()} miles/year
            </strong>{' '}
            so remaining miles and remaining years run out together (
            {formatDate(status.calendarEnd)}).
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            You’re set to {input.milesPerYear.toLocaleString()} mi/yr —{' '}
            {input.milesPerYear > status.balanceMilesPerYear
              ? `${(input.milesPerYear - status.balanceMilesPerYear).toLocaleString()} mi/yr faster → miles first`
              : input.milesPerYear < status.balanceMilesPerYear
                ? `${(status.balanceMilesPerYear - input.milesPerYear).toLocaleString()} mi/yr slower → calendar first`
                : 'already balanced'}
            .
          </p>
        </div>
      )}

      <p className="mt-4 text-sm text-slate-400">{status.insight}</p>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/30 px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="text-sm font-medium text-slate-100">{value}</div>
    </div>
  );
}

function DualBar({
  label,
  usedLabel,
  remainLabel,
  pctUsed,
  color,
}: {
  label: string;
  usedLabel: string;
  remainLabel: string;
  pctUsed: number;
  color: string;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11px] text-slate-400">
        <span>
          {label}: {usedLabel}
        </span>
        <span>{remainLabel}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-black/40">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${Math.min(100, Math.max(0, pctUsed))}%` }}
        />
      </div>
    </div>
  );
}

function FormulaCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{body}</p>
    </div>
  );
}
