import { validateJournalLines, type JournalLineInput } from "../accounting/balance";

function toUnits(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid payment amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function positiveAmount(value: string, label: string): bigint {
  const parsed = toUnits(value);
  if (parsed <= 0n) throw new Error(label + " must be positive.");
  return parsed;
}

export function validatePaymentAllocations(input: {
  paymentAmount: string;
  allocations: Array<{ documentId: string; amount: string; outstanding: string }>;
}): { allocatedAmount: string; allocationCount: number } {
  const paymentAmount = positiveAmount(input.paymentAmount, "Payment amount");
  if (input.allocations.length === 0) throw new Error("A payment must be allocated to at least one open document.");
  const seen = new Set<string>();
  let allocated = 0n;
  for (const allocation of input.allocations) {
    if (seen.has(allocation.documentId)) throw new Error("A document may only be allocated once per payment.");
    seen.add(allocation.documentId);
    const amount = positiveAmount(allocation.amount, "Allocation amount");
    const outstanding = toUnits(allocation.outstanding);
    if (outstanding <= 0n) throw new Error("The document has no outstanding balance.");
    if (amount > outstanding) throw new Error("Allocation exceeds the document outstanding balance.");
    allocated += amount;
  }
  if (allocated !== paymentAmount) throw new Error("Allocated total must equal the payment amount.");
  return { allocatedAmount: format(allocated), allocationCount: input.allocations.length };
}

export function buildCustomerPaymentJournalLines(input: {
  amount: string; cashAccountId: string; receivableAccountId: string;
}): JournalLineInput[] {
  if (input.cashAccountId === input.receivableAccountId) throw new Error("Cash and receivable accounts must be different.");
  const amount = positiveAmount(input.amount, "Payment amount");
  const lines = [
    { accountId: input.cashAccountId, description: "Customer receipt", debit: format(amount), credit: "0.0000" },
    { accountId: input.receivableAccountId, description: "Accounts receivable", debit: "0.0000", credit: format(amount) },
  ];
  validateJournalLines(lines);
  return lines;
}

export function buildVendorPaymentJournalLines(input: {
  amount: string; cashAccountId: string; payableAccountId: string;
}): JournalLineInput[] {
  if (input.cashAccountId === input.payableAccountId) throw new Error("Cash and payable accounts must be different.");
  const amount = positiveAmount(input.amount, "Payment amount");
  const lines = [
    { accountId: input.payableAccountId, description: "Accounts payable", debit: format(amount), credit: "0.0000" },
    { accountId: input.cashAccountId, description: "Vendor payment", debit: "0.0000", credit: format(amount) },
  ];
  validateJournalLines(lines);
  return lines;
}
