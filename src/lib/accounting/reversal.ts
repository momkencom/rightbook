import { validateJournalLines, type JournalLineInput } from "./balance";

export function buildReversalJournalLines(lines: JournalLineInput[]): JournalLineInput[] {
  validateJournalLines(lines);
  const reversed = lines.map((line) => ({
    accountId: line.accountId,
    description: line.description ? "Reversal: " + line.description : "Reversal",
    debit: line.credit,
    credit: line.debit,
  }));
  validateJournalLines(reversed);
  return reversed;
}
