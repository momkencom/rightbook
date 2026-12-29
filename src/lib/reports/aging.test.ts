import assert from "node:assert/strict";
import test from "node:test";
import { buildAgingReport } from "./aging";

test("classifies balances into current and overdue aging buckets", () => {
  const report = buildAgingReport([
    { id: "a", partyId: "c1", documentNumber: "INV-1", dueDate: "2026-12-29", total: "100.0000", amountPaid: "25.0000" },
    { id: "b", partyId: "c1", documentNumber: "INV-2", dueDate: "2026-11-29", total: "200.0000", amountPaid: "0.0000" },
    { id: "c", partyId: "c2", documentNumber: "INV-3", dueDate: "2026-10-29", total: "300.0000", amountPaid: "50.0000" },
    { id: "d", partyId: "c2", documentNumber: "INV-4", dueDate: "2026-09-29", total: "400.0000", amountPaid: "0.0000" },
    { id: "e", partyId: "c3", documentNumber: "INV-5", dueDate: "2026-06-29", total: "500.0000", amountPaid: "0.0000" },
  ], "2026-12-29");
  assert.deepEqual(report.totals, {
    current: "75.0000",
    days1To30: "200.0000",
    days31To60: "250.0000",
    days61To90: "400.0000",
    over90: "500.0000",
    total: "1425.0000",
  });
});

test("excludes fully settled documents and calculates exact outstanding balances", () => {
  const report = buildAgingReport([
    { id: "a", partyId: "c1", documentNumber: "INV-1", dueDate: "2026-12-01", total: "99.9999", amountPaid: "99.9999" },
    { id: "b", partyId: "c1", documentNumber: "INV-2", dueDate: "2026-12-01", total: "100.0000", amountPaid: "0.0001" },
  ], "2026-12-29");
  assert.equal(report.rows.length, 1);
  assert.equal(report.rows[0].outstanding, "99.9999");
  assert.equal(report.totals.total, "99.9999");
});

test("rejects invalid balances and dates", () => {
  assert.throws(() => buildAgingReport([
    { id: "a", partyId: "c1", documentNumber: "INV-1", dueDate: "not-a-date", total: "10", amountPaid: "0" },
  ], "2026-12-29"), /valid date/);
  assert.throws(() => buildAgingReport([
    { id: "a", partyId: "c1", documentNumber: "INV-1", dueDate: "2026-12-01", total: "10", amountPaid: "11" },
  ], "2026-12-29"), /cannot exceed/);
});
