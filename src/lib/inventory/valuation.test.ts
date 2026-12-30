import assert from "node:assert/strict";
import test from "node:test";
import { applyInventoryMovement, reconcileInventoryCount, transferInventory } from "./valuation";

test("receipts calculate moving weighted average cost with fixed precision", () => {
  const first = applyInventoryMovement({ quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" }, {
    direction: "in", quantity: "10.0000", unitCost: "2.5000",
  });
  const second = applyInventoryMovement(first.balance, {
    direction: "in", quantity: "10.0000", unitCost: "3.5000",
  });
  assert.deepEqual(second.balance, { quantityOnHand: "20.0000", averageUnitCost: "3.0000", inventoryValue: "60.0000" });
});

test("issues use the current average cost and reduce quantity and value", () => {
  const result = applyInventoryMovement({ quantityOnHand: "20.0000", averageUnitCost: "3.0000", inventoryValue: "60.0000" }, {
    direction: "out", quantity: "5.0000",
  });
  assert.equal(result.movementUnitCost, "3.0000");
  assert.equal(result.movementValue, "15.0000");
  assert.deepEqual(result.balance, { quantityOnHand: "15.0000", averageUnitCost: "3.0000", inventoryValue: "45.0000" });
});

test("issues cannot create negative inventory", () => {
  assert.throws(() => applyInventoryMovement({ quantityOnHand: "2.0000", averageUnitCost: "1.0000", inventoryValue: "2.0000" }, {
    direction: "out", quantity: "3.0000",
  }), /[Ii]nsufficient stock/);
});

test("zero stock resets average cost and malformed values are rejected", () => {
  const result = applyInventoryMovement({ quantityOnHand: "2.0000", averageUnitCost: "1.2500", inventoryValue: "2.5000" }, {
    direction: "out", quantity: "2.0000",
  });
  assert.deepEqual(result.balance, { quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" });
  assert.throws(() => applyInventoryMovement({ quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" }, {
    direction: "in", quantity: "-1", unitCost: "2",
  }), /positive/);
});


test("warehouse transfer preserves quantity and carrying value at source average cost", () => {
  const result = transferInventory(
    { quantityOnHand: "12.0000", averageUnitCost: "4.0000", inventoryValue: "48.0000" },
    { quantityOnHand: "3.0000", averageUnitCost: "2.0000", inventoryValue: "6.0000" },
    "5.0000",
  );
  assert.deepEqual(result.source, {
    quantityOnHand: "7.0000", averageUnitCost: "4.0000", inventoryValue: "28.0000",
  });
  assert.deepEqual(result.destination, {
    quantityOnHand: "8.0000", averageUnitCost: "3.2500", inventoryValue: "26.0000",
  });
  assert.equal(result.totalCost, "20.0000");
});

test("warehouse transfer rejects a quantity above source stock", () => {
  assert.throws(() => transferInventory(
    { quantityOnHand: "1.0000", averageUnitCost: "4.0000", inventoryValue: "4.0000" },
    { quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" },
    "2.0000",
  ), /Insufficient stock/);
});


test("stock count shortage reduces quantity and value at the current average cost", () => {
  const result = reconcileInventoryCount(
    { quantityOnHand: "12.0000", averageUnitCost: "4.0000", inventoryValue: "48.0000" },
    "9.0000",
  );
  assert.equal(result.direction, "out");
  assert.equal(result.deltaQuantity, "3.0000");
  assert.equal(result.movementValue, "12.0000");
  assert.deepEqual(result.balance, {
    quantityOnHand: "9.0000", averageUnitCost: "4.0000", inventoryValue: "36.0000",
  });
});

test("stock count surplus increases quantity at the current average cost", () => {
  const result = reconcileInventoryCount(
    { quantityOnHand: "5.0000", averageUnitCost: "2.5000", inventoryValue: "12.5000" },
    "8.0000",
  );
  assert.equal(result.direction, "in");
  assert.equal(result.deltaQuantity, "3.0000");
  assert.equal(result.movementValue, "7.5000");
  assert.equal(result.balance.inventoryValue, "20.0000");
});

test("stock count into an empty balance requires an explicit valuation cost", () => {
  const empty = { quantityOnHand: "0.0000", averageUnitCost: "0.0000", inventoryValue: "0.0000" };
  assert.throws(() => reconcileInventoryCount(empty, "2.0000"), /unit cost is required/);
  const result = reconcileInventoryCount(empty, "2.0000", "3.2500");
  assert.equal(result.movementValue, "6.5000");
  assert.equal(result.balance.averageUnitCost, "3.2500");
});

test("unchanged stock count creates no quantity or value adjustment", () => {
  const current = { quantityOnHand: "2.0000", averageUnitCost: "3.0000", inventoryValue: "6.0000" };
  const result = reconcileInventoryCount(current, "2.0000");
  assert.equal(result.direction, "none");
  assert.equal(result.movementValue, "0.0000");
  assert.deepEqual(result.balance, current);
});
