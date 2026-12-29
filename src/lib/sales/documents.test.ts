import assert from "node:assert/strict";
import test from "node:test";
import { calculateDocumentLines, calculateDocumentTotals, validateDocumentDraft, type DocumentLineInput } from "./documents";

const balancedLines: DocumentLineInput[] = [
  { description: "Consulting", quantity: "2", unitPrice: "125.5000", taxRate: "15" },
  { description: "Support", quantity: "1.5", unitPrice: "80", taxRate: "0" },
];

test("calculates subtotal, line tax and total with fixed-point arithmetic", () => {
  assert.deepEqual(calculateDocumentTotals(balancedLines), {
    subtotal: "371.0000",
    taxTotal: "37.6500",
    total: "408.6500",
  });
});

test("returns line-level amounts for document snapshots", () => {\n  assert.deepEqual(calculateDocumentLines([\n    { description: "Service", quantity: "2", unitPrice: "50", taxRate: "5" },\n  ]), {\n    lines: [{ lineSubtotal: "100.0000", taxAmount: "5.0000", lineTotal: "105.0000" }],\n    totals: { subtotal: "100.0000", taxTotal: "5.0000", total: "105.0000" },\n  });\n});\n\ntest("returns line-level amounts for document snapshots", () => {\n  assert.deepEqual(calculateDocumentLines([\n    { description: "Service", quantity: "2", unitPrice: "50", taxRate: "5" },\n  ]), {\n    lines: [{ lineSubtotal: "100.0000", taxAmount: "5.0000", lineTotal: "105.0000" }],\n    totals: { subtotal: "100.0000", taxTotal: "5.0000", total: "105.0000" },\n  });\n});\n\ntest("rounds tax to four decimal places using half-up rounding", () => {
  assert.deepEqual(calculateDocumentTotals([
    { description: "Fractional", quantity: "1", unitPrice: "0.0003", taxRate: "15" },
  ]), { subtotal: "0.0003", taxTotal: "0.0000", total: "0.0003" });
});

test("rejects empty documents and zero or negative quantities", () => {
  assert.throws(() => validateDocumentDraft({ currency: "USD", issueDate: "2026-01-01", dueDate: "2026-01-31", lines: [] }), /at least one line/);
  assert.throws(() => calculateDocumentTotals([{ description: "Invalid", quantity: "0", unitPrice: "10", taxRate: "0" }]), /quantity must be greater than zero/);
  assert.throws(() => calculateDocumentTotals([{ description: "Invalid", quantity: "-1", unitPrice: "10", taxRate: "0" }]), /Invalid monetary amount/);
});

test("rejects invalid money precision and negative tax rates", () => {
  assert.throws(() => calculateDocumentTotals([{ description: "Invalid", quantity: "1.00001", unitPrice: "10", taxRate: "0" }]), /Invalid monetary amount/);
  assert.throws(() => calculateDocumentTotals([{ description: "Invalid", quantity: "1", unitPrice: "10", taxRate: "-1" }]), /Invalid monetary amount/);
});

test("requires ISO currency code and a due date on or after issue date", () => {
  assert.throws(() => validateDocumentDraft({ currency: "US", issueDate: "2026-01-01", dueDate: "2026-01-31", lines: balancedLines }), /three-letter ISO currency/);
  assert.throws(() => validateDocumentDraft({ currency: "USD", issueDate: "2026-02-01", dueDate: "2026-01-31", lines: balancedLines }), /due date cannot precede issue date/);
});
