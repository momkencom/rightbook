export type StatementDirection = "receivable" | "payable";
export type StatementSource = {
  id: string;
  number: string;
  date: Date | string;
  kind: "invoice" | "payment";
  amount: string;
};
export type StatementRow = {
  id: string;
  number: string;
  date: string;
  kind: "invoice" | "payment";
  debit: string;
  credit: string;
  balance: string;
};
export type PartyStatement = {
  startDate: string;
  endDate: string;
  openingBalance: string;
  rows: StatementRow[];
  totalDebits: string;
  totalCredits: string;
  closingBalance: string;
};

function toUnits(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid statement amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function fromUnits(value: bigint): string {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  return sign + (absolute / 10_000n).toString() + "." + (absolute % 10_000n).toString().padStart(4, "0");
}

function dateKey(value: Date | string): string {
  if (typeof value === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Statement dates must be valid.");
  const date = value instanceof Date ? value : new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== (typeof value === "string" ? value : date.toISOString().slice(0, 10))) throw new Error("Statement dates must be valid.");
  return date.toISOString().slice(0, 10);
}

export function validateStatementRange(startDateInput: string, endDateInput: string) {
  const startDate = dateKey(startDateInput);
  const endDate = dateKey(endDateInput);
  if (startDate > endDate) throw new Error("Statement start date must be on or before end date.");
  return { startDate, endDate };
}

export function buildPartyStatement(
  source: StatementSource[],
  options: { startDate: string; endDate: string; direction: StatementDirection },
): PartyStatement {
  const { startDate, endDate } = validateStatementRange(options.startDate, options.endDate);

  const events = source.map((item) => ({
    ...item,
    date: dateKey(item.date),
    units: toUnits(item.amount),
  })).sort((a, b) => a.date.localeCompare(b.date) ||
    (a.kind === b.kind ? a.number.localeCompare(b.number) : a.kind === "invoice" ? -1 : 1) ||
    a.id.localeCompare(b.id));

  let balance = 0n;
  let totalDebits = 0n;
  let totalCredits = 0n;
  const periodEvents: typeof events = [];
  for (const event of events) {
    if (event.date < startDate) {
      balance += event.kind === "invoice" ? event.units : -event.units;
    } else if (event.date <= endDate) {
      periodEvents.push(event);
    }
  }
  const openingBalance = balance;
  const rows: StatementRow[] = [];
  for (const event of periodEvents) {
    const increasesBalance = event.kind === "invoice";
    const debit = options.direction === "receivable" ? increasesBalance : !increasesBalance;
    if (debit) totalDebits += event.units;
    else totalCredits += event.units;
    balance += increasesBalance ? event.units : -event.units;
    rows.push({
      id: event.id,
      number: event.number,
      date: event.date,
      kind: event.kind,
      debit: fromUnits(debit ? event.units : 0n),
      credit: fromUnits(debit ? 0n : event.units),
      balance: fromUnits(balance),
    });
  }
  return {
    startDate,
    endDate,
    openingBalance: fromUnits(openingBalance),
    rows,
    totalDebits: fromUnits(totalDebits),
    totalCredits: fromUnits(totalCredits),
    closingBalance: fromUnits(balance),
  };
}
