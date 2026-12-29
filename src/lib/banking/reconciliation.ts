function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Bank reconciliation amounts must be non-negative with at most four decimal places.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  const absolute = value < 0n ? -value : value;
  return (value < 0n ? "-" : "") + String(absolute / 10_000n) + "." + (absolute % 10_000n).toString().padStart(4, "0");
}

export function calculateBankReconciliation(input: {
  openingBalance: string;
  statementEndingBalance: string;
  transactions: Array<{ direction: "in" | "out"; amount: string }>;
}) {
  let expected = units(input.openingBalance);
  const statement = units(input.statementEndingBalance);
  for (const transaction of input.transactions) {
    const amount = units(transaction.amount);
    if (amount <= 0n) throw new Error("Bank transaction amount must be positive.");
    expected += transaction.direction === "in" ? amount : -amount;
  }
  const difference = expected - statement;
  return {
    expectedEndingBalance: format(expected),
    statementEndingBalance: format(statement),
    difference: format(difference),
    isReconciled: difference === 0n,
  };
}
