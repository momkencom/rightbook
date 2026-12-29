import { validateJournalLines, type JournalLineInput } from "../accounting/balance";

type PostingLine = { accountId: string; description: string; debit: string; credit: string };

function amount(value: string): bigint {
  if (!/^(0|[1-9]\\d*)(\\.\\d{1,4})?$/.test(value)) throw new Error("Invalid posting amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function aggregate(lines: PostingLine[]): PostingLine[] {
  const totals = new Map<string, { debit: bigint; credit: bigint; description: string }>();
  for (const line of lines) {
    const current = totals.get(line.accountId) ?? { debit: 0n, credit: 0n, description: line.description };
    current.debit += amount(line.debit);
    current.credit += amount(line.credit);
    totals.set(line.accountId, current);
  }
  return [...totals.entries()].map(([accountId, value]) => ({
    accountId, description: value.description, debit: format(value.debit), credit: format(value.credit),
  })).filter((line) => amount(line.debit) > 0n || amount(line.credit) > 0n);
}

export function buildSalesInvoiceJournalLines(input: {
  total: string;
  lines: Array<{ description: string; lineSubtotal: string; taxAmount: string; incomeAccountId: string; taxAccountId: string | null }>;
  receivableAccountId: string;
}): JournalLineInput[] {
  const lines: PostingLine[] = [{ accountId: input.receivableAccountId, description: "Accounts receivable", debit: input.total, credit: "0" }];
  for (const line of input.lines) {
    lines.push({ accountId: line.incomeAccountId, description: line.description, debit: "0", credit: line.lineSubtotal });
    if (amount(line.taxAmount) > 0n) {
      if (!line.taxAccountId) throw new Error("A sales tax liability account is required for every taxable invoice line.");
      lines.push({ accountId: line.taxAccountId, description: "Output tax — " + line.description, debit: "0", credit: line.taxAmount });
    }
  }
  const result = aggregate(lines);
  validateJournalLines(result);
  return result;
}

export function buildPurchaseBillJournalLines(input: {
  total: string;
  lines: Array<{ description: string; lineSubtotal: string; taxAmount: string; expenseAccountId: string; taxAccountId: string | null }>;
  payableAccountId: string;
}): JournalLineInput[] {
  const lines: PostingLine[] = [{ accountId: input.payableAccountId, description: "Accounts payable", debit: "0", credit: input.total }];
  for (const line of input.lines) {
    lines.push({ accountId: line.expenseAccountId, description: line.description, debit: line.lineSubtotal, credit: "0" });
    if (amount(line.taxAmount) > 0n) {
      if (!line.taxAccountId) throw new Error("A recoverable purchase tax account is required for every taxable bill line.");
      lines.push({ accountId: line.taxAccountId, description: "Recoverable tax — " + line.description, debit: line.taxAmount, credit: "0" });
    }
  }
  const result = aggregate(lines);
  validateJournalLines(result);
  return result;
}
