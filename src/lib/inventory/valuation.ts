export type InventoryBalance = {
  quantityOnHand: string;
  averageUnitCost: string;
  inventoryValue: string;
};

function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Inventory values must be non-negative with at most four decimal places.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  return String(value / 10_000n) + "." + (value % 10_000n).toString().padStart(4, "0");
}

function roundDivide(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("Inventory quantity must be positive.");
  return (numerator + denominator / 2n) / denominator;
}

function multiply(quantity: bigint, unitCost: bigint): bigint {
  return (quantity * unitCost + 5_000n) / 10_000n;
}

export function applyInventoryMovement(
  current: InventoryBalance,
  movement: { direction: "in"; quantity: string; unitCost: string } | { direction: "out"; quantity: string },
) {
  if (movement.quantity.trim().startsWith("-")) throw new Error("Movement quantity must be positive.");
  const onHand = units(current.quantityOnHand);
  const averageCost = units(current.averageUnitCost);
  const inventoryValue = units(current.inventoryValue);
  const quantity = units(movement.quantity);
  if (quantity <= 0n) throw new Error("Movement quantity must be positive.");
  if (onHand === 0n && (averageCost !== 0n || inventoryValue !== 0n)) {
    throw new Error("Zero-quantity inventory must have zero value and average cost.");
  }
  if (movement.direction === "in") {
    const unitCost = units(movement.unitCost);
    const movementValue = multiply(quantity, unitCost);
    const nextQuantity = onHand + quantity;
    const nextValue = inventoryValue + movementValue;
    const nextAverage = roundDivide(nextValue * 10_000n, nextQuantity);
    return {
      movementUnitCost: format(unitCost),
      movementValue: format(movementValue),
      balance: {
        quantityOnHand: format(nextQuantity),
        averageUnitCost: format(nextAverage),
        inventoryValue: format(nextValue),
      },
    };
  }
  if (quantity > onHand) throw new Error("Insufficient stock for inventory issue.");
  const movementValue = quantity === onHand ? inventoryValue : multiply(quantity, averageCost);
  const nextQuantity = onHand - quantity;
  const nextValue = inventoryValue - movementValue;
  return {
    movementUnitCost: format(averageCost),
    movementValue: format(movementValue),
    balance: {
      quantityOnHand: format(nextQuantity),
      averageUnitCost: nextQuantity === 0n ? "0.0000" : format(averageCost),
      inventoryValue: format(nextValue),
    },
  };
}


export function transferInventory(
  source: InventoryBalance,
  destination: InventoryBalance,
  quantity: string,
) {
  const outgoing = applyInventoryMovement(source, { direction: "out", quantity });
  const incoming = applyInventoryMovement(destination, {
    direction: "in", quantity, unitCost: outgoing.movementUnitCost,
  });
  return {
    source: outgoing.balance,
    destination: incoming.balance,
    quantity,
    unitCost: outgoing.movementUnitCost,
    totalCost: outgoing.movementValue,
  };
}


export function reconcileInventoryCount(
  current: InventoryBalance,
  countedQuantity: string,
  unitCostWhenEmpty?: string,
) {
  const currentQuantity = units(current.quantityOnHand);
  const counted = units(countedQuantity);
  if (counted === currentQuantity) {
    return {
      direction: "none" as const,
      deltaQuantity: "0.0000",
      movementUnitCost: current.averageUnitCost,
      movementValue: "0.0000",
      balance: current,
    };
  }
  if (counted > currentQuantity) {
    const adjustmentQuantity = format(counted - currentQuantity);
    const unitCost = currentQuantity === 0n
      ? unitCostWhenEmpty
      : current.averageUnitCost;
    if (unitCost === undefined) {
      throw new Error("A unit cost is required when counting stock into an empty balance.");
    }
    const result = applyInventoryMovement(current, {
      direction: "in", quantity: adjustmentQuantity, unitCost,
    });
    return {
      direction: "in" as const,
      deltaQuantity: adjustmentQuantity,
      movementUnitCost: result.movementUnitCost,
      movementValue: result.movementValue,
      balance: result.balance,
    };
  }
  const adjustmentQuantity = format(currentQuantity - counted);
  const result = applyInventoryMovement(current, {
    direction: "out", quantity: adjustmentQuantity,
  });
  return {
    direction: "out" as const,
    deltaQuantity: adjustmentQuantity,
    movementUnitCost: result.movementUnitCost,
    movementValue: result.movementValue,
    balance: result.balance,
  };
}
