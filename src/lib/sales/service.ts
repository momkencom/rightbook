import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  auditEvents, companies, customers, items, organizationMembers, purchaseBillLines,
  purchaseBills, salesInvoiceLines, salesInvoices, taxCodes, vendors,
} from "@/db/schema";
import { calculateDocumentLines, validateDocumentDraft, type DocumentLineInput } from "./documents";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type DraftLineInput = Omit<DocumentLineInput, "taxRate"> & {
  itemId?: string;
  taxCodeId?: string;
};

type DraftDocumentInput = {
  companyId: string;
  actorUserId: string;
  documentNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  memo?: string;
  lines: DraftLineInput[];
};

async function assertCompanyMembership(tx: Transaction, companyId: string, actorUserId: string) {
  const [company] = await tx.select({ organizationId: companies.organizationId })
    .from(companies).where(eq(companies.id, companyId));
  if (!company) throw new Error("Company not found.");

  const [member] = await tx.select({ id: organizationMembers.id })
    .from(organizationMembers)
    .where(and(
      eq(organizationMembers.organizationId, company.organizationId),
      eq(organizationMembers.userId, actorUserId),
    ));
  if (!member) throw new Error("Actor is not a member of the owning organization.");
}

async function prepareLines(
  tx: Transaction,
  companyId: string,
  lines: DraftLineInput[],
  operation: "sales" | "purchase",
) {
  if (lines.length === 0) throw new Error("A document requires at least one line.");

  const itemIds = [...new Set(lines.flatMap((line) => line.itemId ? [line.itemId] : []))];
  const taxCodeIds = [...new Set(lines.flatMap((line) => line.taxCodeId ? [line.taxCodeId] : []))];

  const foundItems = itemIds.length
    ? await tx.select({ id: items.id }).from(items).where(and(
        eq(items.companyId, companyId), eq(items.active, true), inArray(items.id, itemIds),
      ))
    : [];
  if (foundItems.length !== itemIds.length) throw new Error("Every selected item must be active and belong to this company.");

  const foundTaxCodes = taxCodeIds.length
    ? await tx.select({
        id: taxCodes.id, rate: taxCodes.rate, appliesTo: taxCodes.appliesTo,
      }).from(taxCodes).where(and(
        eq(taxCodes.companyId, companyId), eq(taxCodes.active, true), inArray(taxCodes.id, taxCodeIds),
      ))
    : [];
  if (foundTaxCodes.length !== taxCodeIds.length) throw new Error("Every selected tax code must be active and belong to this company.");

  const taxCodeById = new Map(foundTaxCodes.map((taxCode) => [taxCode.id, taxCode]));
  const normalizedLines = lines.map((line) => {
    const taxCode = line.taxCodeId ? taxCodeById.get(line.taxCodeId) : undefined;
    if (taxCode && taxCode.appliesTo !== "both" && taxCode.appliesTo !== operation) {
      throw new Error("Tax code " + line.taxCodeId + " is not valid for " + operation + " documents.");
    }
    return { ...line, taxRate: taxCode?.rate ?? "0" };
  });

  const calculated = calculateDocumentLines(normalizedLines);
  return normalizedLines.map((line, index) => ({
    companyId,
    itemId: line.itemId ?? null,
    taxCodeId: line.taxCodeId ?? null,
    description: line.description,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    taxRate: line.taxRate,
    ...calculated.lines[index],
  }));
}

export async function createSalesInvoiceDraft(input: DraftDocumentInput & { customerId: string }) {
  return db.transaction(async (tx) => {
    await assertCompanyMembership(tx, input.companyId, input.actorUserId);
    const [customer] = await tx.select({
      id: customers.id, currency: customers.currency,
    }).from(customers).where(and(
      eq(customers.id, input.customerId),
      eq(customers.companyId, input.companyId),
      eq(customers.status, "active"),
    ));
    if (!customer) throw new Error("Active customer not found for this company.");

    const draftLines = await prepareLines(tx, input.companyId, input.lines, "sales");
    const totals = validateDocumentDraft({
      currency: input.currency, issueDate: input.issueDate, dueDate: input.dueDate,
      lines: draftLines.map((line) => ({
        description: line.description, quantity: line.quantity, unitPrice: line.unitPrice, taxRate: line.taxRate,
      })),
    });
    if (customer.currency !== input.currency) throw new Error("Invoice currency must match the customer's configured currency.");

    const [invoice] = await tx.insert(salesInvoices).values({
      companyId: input.companyId,
      customerId: customer.id,
      invoiceNumber: input.documentNumber,
      issueDate: new Date(input.issueDate),
      dueDate: new Date(input.dueDate),
      currency: input.currency,
      status: "draft",
      ...totals,
      memo: input.memo,
    }).returning({ id: salesInvoices.id, invoiceNumber: salesInvoices.invoiceNumber });

    await tx.insert(salesInvoiceLines).values(draftLines.map((line) => ({ ...line, invoiceId: invoice.id })));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "sales_invoice", entityId: invoice.id, action: "draft_created",
      details: { invoiceNumber: invoice.invoiceNumber, ...totals, lineCount: draftLines.length },
    });
    return { ...invoice, ...totals, status: "draft" as const };
  });
}

export async function createPurchaseBillDraft(input: DraftDocumentInput & { vendorId: string; vendorReference?: string }) {
  return db.transaction(async (tx) => {
    await assertCompanyMembership(tx, input.companyId, input.actorUserId);
    const [vendor] = await tx.select({
      id: vendors.id, currency: vendors.currency,
    }).from(vendors).where(and(
      eq(vendors.id, input.vendorId),
      eq(vendors.companyId, input.companyId),
      eq(vendors.status, "active"),
    ));
    if (!vendor) throw new Error("Active vendor not found for this company.");

    const draftLines = await prepareLines(tx, input.companyId, input.lines, "purchase");
    const totals = validateDocumentDraft({
      currency: input.currency, issueDate: input.issueDate, dueDate: input.dueDate,
      lines: draftLines.map((line) => ({
        description: line.description, quantity: line.quantity, unitPrice: line.unitPrice, taxRate: line.taxRate,
      })),
    });
    if (vendor.currency !== input.currency) throw new Error("Bill currency must match the vendor's configured currency.");

    const [bill] = await tx.insert(purchaseBills).values({
      companyId: input.companyId,
      vendorId: vendor.id,
      billNumber: input.documentNumber,
      vendorReference: input.vendorReference,
      issueDate: new Date(input.issueDate),
      dueDate: new Date(input.dueDate),
      currency: input.currency,
      status: "draft",
      ...totals,
      memo: input.memo,
    }).returning({ id: purchaseBills.id, billNumber: purchaseBills.billNumber });

    await tx.insert(purchaseBillLines).values(draftLines.map((line) => ({ ...line, billId: bill.id })));
    await tx.insert(auditEvents).values({
      companyId: input.companyId, actorUserId: input.actorUserId,
      entityType: "purchase_bill", entityId: bill.id, action: "draft_created",
      details: { billNumber: bill.billNumber, ...totals, lineCount: draftLines.length },
    });
    return { ...bill, ...totals, status: "draft" as const };
  });
}
