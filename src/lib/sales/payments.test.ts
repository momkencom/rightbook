import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCustomerPaymentJournalLines,
  buildVendorPaymentJournalLines,
  validatePaymentAllocations,
} from "./payments";

test("customer receipt debits cash and credits receivables", () => {
  assert.deepEqual(buildCustomerPaymentJournalLines({
    amount: "125.0000", cashAccountId: "bank", receivableAccountId: "ar",
  }), [
    { accountId: "bank", description: "Customer receipt", debit: "125.0000", credit: "0.0000" },
    { accountId: "ar", description: "Accounts receivable", debit: "0.0000", credit: "125.0000" },
  ]);
});

test("vendor payment debits payables and credits cash", () => {
  assert.deepEqual(buildVendorPaymentJournalLines({
    amount: "75.5000", cashAccountId: "bank", payableAccountId: "ap",
  }), [
    { accountId: "ap", description: "Accounts payable", debit: "75.5000", credit: "0.0000" },
    { accountId: "bank", description: "Vendor payment", debit: "0.0000", credit: "75.5000" },
  ]);
});

test("allocations must exactly equal the payment amount", () => {
  assert.throws(() => validatePaymentAllocations({
    paymentAmount: "100.0000",
    allocations: [{ documentId: "invoice-1", amount: "60.0000", outstanding: "100.0000" }],
  }), /must equal the payment amount/);
});

test("allocations reject overpayment of an individual invoice", () => {
  assert.throws(() => validatePaymentAllocations({
    paymentAmount: "120.0000",
    allocations: [{ documentId: "invoice-1", amount: "120.0000", outstanding: "100.0000" }],
  }), /exceeds the document outstanding balance/);
});

test("allocations reject duplicate documents and zero values", () => {
  assert.throws(() => validatePaymentAllocations({
    paymentAmount: "100.0000",
    allocations: [
      { documentId: "invoice-1", amount: "50.0000", outstanding: "100.0000" },
      { documentId: "invoice-1", amount: "50.0000", outstanding: "100.0000" },
    ],
  }), /only be allocated once/);
  assert.throws(() => validatePaymentAllocations({
    paymentAmount: "100.0000",
    allocations: [{ documentId: "invoice-1", amount: "0.0000", outstanding: "100.0000" }],
  }), /must be positive/);
});
