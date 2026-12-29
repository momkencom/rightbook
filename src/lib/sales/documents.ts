import { AccountingValidationError } from "@/lib/accounting/balance";

export type DocumentLineInput = {
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
};

export type DocumentTotals = {
  subtotal: string;
  taxTotal: string;
  total: string;
};

export type DocumentDraftInput = {
  currency: string;
  issueDate: string;
  dueDate: string;
  lines: DocumentLineInput[];
};

const SCALE = 10_000n;
const RATE_DIVISOR = 1_000_000n;

function parseAmount(value: string): bigint {
  if (!/^(0|[1-9]\d{0,15})(\.\d{1,4})?$/.test(value)) {
    throw new AccountingValidationError(`Invalid monetary amount: ${value}`);
  }
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(4, "0"));
}

function roundDivide(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / 2n) / denominator;
}

function multiplyScaled(left: bigint, right: bigint): bigint {
  return roundDivide(left * right, SCALE);
}

function formatAmount(value: bigint): string {
  return `${value / SCALE}.${(value % SCALE).toString().padStart(4, "0")}`;
}

export function calculateDocumentTotals(lines: DocumentLineInput[]): DocumentTotals {
  if (lines.length === 0) throw new AccountingValidationError("A document requires at least one line.");

  let subtotal = 0n;
  let taxTotal = 0n;

  for (const line of lines) {
    const quantity = parseAmount(line.quantity);
    const unitPrice = parseAmount(line.unitPrice);
    const taxRate = parseAmount(line.taxRate);

    if (quantity === 0n) throw new AccountingValidationError("Line quantity must be greater than zero.");
    if (taxRate > 10_000_000n) throw new AccountingValidationError("Tax rate cannot exceed 1000 percent.");

    const lineSubtotal = multiplyScaled(quantity, unitPrice);
    const lineTax = roundDivide(lineSubtotal * taxRate, RATE_DIVISOR);
    subtotal += lineSubtotal;
    taxTotal += lineTax;
  }

  return {
    subtotal: formatAmount(subtotal),
    taxTotal: formatAmount(taxTotal),
    total: formatAmount(subtotal + taxTotal),
  };
}

export function validateDocumentDraft(input: DocumentDraftInput): DocumentTotals {
  if (!/^[A-Z]{3}$/.test(input.currency)) {
    throw new AccountingValidationError("Currency must be a three-letter ISO currency code.");
  }

  const issueDate = new Date(input.issueDate);
  const dueDate = new Date(input.dueDate);
  if (Number.isNaN(issueDate.getTime()) || Number.isNaN(dueDate.getTime())) {
    throw new AccountingValidationError("Issue date and due date must be valid ISO dates.");
  }
  if (dueDate.getTime() < issueDate.getTime()) {
    throw new AccountingValidationError("Document due date cannot precede issue date.");
  }

  return calculateDocumentTotals(input.lines);
}
