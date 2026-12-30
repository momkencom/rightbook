import { DocumentDetailScreen } from "@/components/document-detail-screen";

export default async function BillDetailPage({ params }: { params: Promise<{ billId: string }> }) {
  const { billId } = await params;
  return <DocumentDetailScreen kind="bill" documentId={billId} />;
}
