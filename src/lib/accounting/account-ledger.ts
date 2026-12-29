export type AccountLedgerMovement = {
  entryDate: Date | string;
  entryNumber: string;
  description: string;
  debit: string;
  credit: string;
};

function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid ledger amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  const absolute = value < 0n ? -value : value;
  return (value < 0n ? "-" : "") + String(absolute / 10_000n) + "." + (absolute % 10_000n).toString().padStart(4, "0");
}

function dateValue(value: Date | string): number {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Ledger movement must have a valid date.");
  return date.getTime();
}

export function buildAccountLedger(
  normalBalance: "debit" | "credit",
  movements: AccountLedgerMovement[],
  startDate?: Date | string,
) {
  const sorted = movements.map((movement) => ({ movement, timestamp: dateValue(movement.entryDate) }))
    .sort((a, b) => a.timestamp - b.timestamp || a.movement.entryNumber.localeCompare(b.movement.entryNumber));
  const startTimestamp = startDate === undefined ? Number.NEGATIVE_INFINITY : dateValue(startDate);
  let running = 0n;
  let openingBalance = 0n;
  let debitTotal = 0n;
  let creditTotal = 0n;
  const rows = sorted.flatMap(({ movement, timestamp }) => {
    const debit = units(movement.debit);
    const credit = units(movement.credit);
    if ((debit === 0n) === (credit === 0n)) throw new Error("Each ledger movement must have exactly one positive debit or credit.");
    running += normalBalance === "debit" ? debit - credit : credit - debit;
    if (timestamp < startTimestamp) {
      openingBalance = running;
      return [];
    }
    debitTotal += debit;
    creditTotal += credit;
    return [{
      entryDate: new Date(timestamp).toISOString(),
      entryNumber: movement.entryNumber,
      description: movement.description,
      debit: format(debit),
      credit: format(credit),
      runningBalance: format(running),
    }];
  });
  return {
    rows,
    openingBalance: format(openingBalance),
    debitTotal: format(debitTotal),
    creditTotal: format(creditTotal),
    endingBalance: format(running),
  };
}
