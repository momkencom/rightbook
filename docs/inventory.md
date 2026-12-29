# Inventory foundation

## Model

- A company can own multiple active warehouses.
- Only active product items can receive stock movements.
- Inventory balances are maintained per company, item and warehouse.
- Every receipt or issue creates an immutable movement record and an audit event.
- Stock quantity, average unit cost and inventory value use four-decimal fixed-point arithmetic.

## Valuation

The current valuation method is moving weighted average. Receipts recalculate the average unit cost from the prior inventory value plus the receipt value. Issues use the current average cost and are rejected when they would create negative stock. Fully issuing the remaining quantity resets the balance value and average cost to zero.

## Concurrency and boundaries

Stock movement operations lock the warehouse row before reading/updating the item/warehouse balance, serializing concurrent movements within that warehouse. The movement, balance update and audit event are committed in one database transaction.

Purchase-order receiving, warehouse transfers, stock counts/adjustments, serial/lot tracking, and automatic inventory/COGS journal posting are not yet implemented. Inventory is therefore operationally tracked but is not yet integrated into the general ledger.
