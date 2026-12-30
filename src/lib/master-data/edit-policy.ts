const editableFields = {
  customer: ["displayName", "email", "phone", "taxNumber"],
  vendor: ["displayName", "email", "phone", "taxNumber"],
  item: ["name", "description", "unit", "salesPrice", "purchasePrice"],
  "tax-code": ["name", "rate"],
} as const;

export type EditableMasterDataKind = keyof typeof editableFields;

export function validateEditableFields(kind: string, changes: Record<string, unknown>): {
  valid: boolean;
  allowedFields: readonly string[];
} {
  if (!Object.prototype.hasOwnProperty.call(editableFields, kind)) {
    return { valid: false, allowedFields: [] };
  }
  const allowedFields = editableFields[kind as EditableMasterDataKind] as readonly string[];
  const keys = Object.keys(changes);
  return {
    valid: keys.length > 0 && keys.every((key) => allowedFields.includes(key)),
    allowedFields,
  };
}
