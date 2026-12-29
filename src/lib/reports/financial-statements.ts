export type LedgerAccountType = "asset" | "liability" | "equity" | "income" | "expense";
export type LedgerNormalBalance = "debit" | "credit";

export type LedgerBalanceInput = {
  accountId: string;
  code: string;
  name: string;
  type: LedgerAccountType;
  normalBalance: LedgerNormalBalance;
  debit: string;
  credit: string;
};

export type AccountBalance = {
  accountId: string;
  code: string;
  name: string;
  type: LedgerAccountType;
  debitBalance: string;
  creditBalance: string;
};

function units(value: string): bigint {
  if (!/^(0|[1-9]\d*)(\.\d{1,4})?$/.test(value)) throw new Error("Invalid ledger amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
}

function format(value: bigint): string {
  const absolute = value < 0n ? -value : value;
  return (value < 0n ? "-" : "") + String(absolute / 10_000n) + "." + (absolute % 10_000n).toString().padStart(4, "0");
}

function sum(values: bigint[]): bigint {
  return values.reduce((total, value) => total + value, 0n);
}

function accountBalances(lines: LedgerBalanceInput[]): AccountBalance[] {
  const grouped = new Map<string, { first: LedgerBalanceInput; debit: bigint; credit: bigint }>();
  for (const line of lines) {
    const current = grouped.get(line.accountId) ?? { first: line, debit: 0n, credit: 0n };
    current.debit += units(line.debit);
    current.credit += units(line.credit);
    grouped.set(line.accountId, current);
  }
  return [...grouped.values()].map(({ first, debit, credit }) => {
    const net = debit - credit;
    return {
      accountId: first.accountId, code: first.code, name: first.name, type: first.type,
      debitBalance: format(net > 0n ? net : 0n),
      creditBalance: format(net < 0n ? -net : 0n),
    };
  }).filter((row) => units(row.debitBalance) > 0n || units(row.creditBalance) > 0n)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function buildTrialBalance(lines: LedgerBalanceInput[]) {
  const accounts = accountBalances(lines);
  const totalDebits = sum(accounts.map((account) => units(account.debitBalance)));
  const totalCredits = sum(accounts.map((account) => units(account.creditBalance)));
  return {
    accounts,
    totalDebits: format(totalDebits),
    totalCredits: format(totalCredits),
    difference: format(totalDebits - totalCredits),
    isBalanced: totalDebits === totalCredits,
  };
}

export function buildProfitAndLoss(lines: LedgerBalanceInput[]) {
  const balances = accountBalances(lines);
  const incomeAccounts = balances.filter((account) => account.type === "income").map((account) => ({
    ...account, amount: format(units(account.creditBalance) - units(account.debitBalance)),
  }));
  const expenseAccounts = balances.filter((account) => account.type === "expense").map((account) => ({
    ...account, amount: format(units(account.debitBalance) - units(account.creditBalance)),
  }));
  const totalIncome = sum(incomeAccounts.map((account) => units(account.amount)));
  const totalExpenses = sum(expenseAccounts.map((account) => units(account.amount)));
  return {
    income: incomeAccounts,
    expenses: expenseAccounts,
    totalIncome: format(totalIncome),
    totalExpenses: format(totalExpenses),
    netIncome: format(totalIncome - totalExpenses),
  };
}

export function buildBalanceSheet(lines: LedgerBalanceInput[]) {
  const balances = accountBalances(lines);
  const assets = balances.filter((account) => account.type === "asset").map((account) => ({
    ...account, amount: format(units(account.debitBalance) - units(account.creditBalance)),
  }));
  const liabilities = balances.filter((account) => account.type === "liability").map((account) => ({
    ...account, amount: format(units(account.creditBalance) - units(account.debitBalance)),
  }));
  const equity = balances.filter((account) => account.type === "equity").map((account) => ({
    ...account, amount: format(units(account.creditBalance) - units(account.debitBalance)),
  }));
  const totalAssets = sum(assets.map((account) => units(account.amount)));
  const totalLiabilities = sum(liabilities.map((account) => units(account.amount)));
  const totalEquity = sum(equity.map((account) => units(account.amount)));
  const earnings = buildProfitAndLoss(lines).netIncome;
  const currentEarnings = units(earnings);
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity + currentEarnings;
  return {
    assets, liabilities, equity,
    totalAssets: format(totalAssets),
    totalLiabilities: format(totalLiabilities),
    totalEquity: format(totalEquity),
    currentEarnings: format(currentEarnings),
    totalLiabilitiesAndEquity: format(totalLiabilitiesAndEquity),
    difference: format(totalAssets - totalLiabilitiesAndEquity),
    isBalanced: totalAssets === totalLiabilitiesAndEquity,
  };
}
