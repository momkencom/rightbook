export type JournalLineInput = {
  accountId: string;
  description?: string;
  debit: string;
  credit: string;
};

export class AccountingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountingValidationError";
  }
}

function toMinorUnits(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) {
    throw new AccountingValidationError(`Invalid monetary amount: ${value}`);
  }
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

export function validateJournalLines(lines: JournalLineInput[]): { debitTotal: string; creditTotal: string } {
  if (lines.length < 2) throw new AccountingValidationError("A journal entry requires at least two lines.");

  let debit = 0n;
  let credit = 0n;
  for (const line of lines) {
    const lineDebit = toMinorUnits(line.debit);
    const lineCredit = toMinorUnits(line.credit);
    if ((lineDebit === 0n) === (lineCredit === 0n)) {
      throw new AccountingValidationError("Each journal line must contain a positive debit or a positive credit, but not both.");
    }
    debit += lineDebit;
    credit += lineCredit;
  }

  if (debit !== credit) throw new AccountingValidationError("Journal entry is not balanced: total debits must equal total credits.");
  const format = (value: bigint) => {
    const whole = value / 10_000n;
    const fraction = (value % 10_000n).toString().padStart(4, "0");
    return `${whole}.${fraction}`;
  };
  return { debitTotal: format(debit), creditTotal: format(credit) };
}
