import { DocumentDetailScreen } from "@/components/document-detail-screen";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params;
  return <DocumentDetailScreen kind="invoice" documentId={invoiceId} />;
}
