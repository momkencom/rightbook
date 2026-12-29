type AgingInput = {
  id: string;
  partyId: string;
  partyName?: string;
  documentNumber: string;
  dueDate: Date | string;
  total: string;
  amountPaid: string;
};

type AgingBucket = "current" | "days1To30" | "days31To60" | "days61To90" | "over90";

export type AgingRow = {
  id: string;
  partyId: string;
  partyName?: string;
  documentNumber: string;
  dueDate: string;
  daysPastDue: number;
  outstanding: string;
  bucket: AgingBucket;
};

export type AgingReport = {
  asOfDate: string;
  rows: AgingRow[];
  totals: Record<AgingBucket | "total", string>;
};

function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid aging amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function utcDay(value: Date | string): number {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Aging dates must be valid date values.");
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function bucketFor(daysPastDue: number): AgingBucket {
  if (daysPastDue <= 0) return "current";
  if (daysPastDue <= 30) return "days1To30";
  if (daysPastDue <= 60) return "days31To60";
  if (daysPastDue <= 90) return "days61To90";
  return "over90";
}

export function buildAgingReport(documents: AgingInput[], asOfDate: Date | string): AgingReport {
  const asOf = utcDay(asOfDate);
  const buckets: Record<AgingBucket, bigint> = {
    current: 0n, days1To30: 0n, days31To60: 0n, days61To90: 0n, over90: 0n,
  };
  const rows: AgingRow[] = [];
  for (const document of documents) {
    const total = units(document.total);
    const paid = units(document.amountPaid);
    if (paid > total) throw new Error("Paid amount cannot exceed the document total.");
    const outstanding = total - paid;
    if (outstanding === 0n) continue;
    const due = utcDay(document.dueDate);
    const daysPastDue = Math.floor((asOf - due) / 86_400_000);
    const bucket = bucketFor(daysPastDue);
    buckets[bucket] += outstanding;
    rows.push({
      id: document.id, partyId: document.partyId, partyName: document.partyName, documentNumber: document.documentNumber,
      dueDate: new Date(due).toISOString().slice(0, 10), daysPastDue,
      outstanding: format(outstanding), bucket,
    });
  }
  const total = Object.values(buckets).reduce((sum, value) => sum + value, 0n);
  return {
    asOfDate: new Date(asOf).toISOString().slice(0, 10),
    rows: rows.sort((a, b) => b.daysPastDue - a.daysPastDue || a.dueDate.localeCompare(b.dueDate)),
    totals: {
      current: format(buckets.current), days1To30: format(buckets.days1To30),
      days31To60: format(buckets.days31To60), days61To90: format(buckets.days61To90),
      over90: format(buckets.over90), total: format(total),
    },
  };
}
