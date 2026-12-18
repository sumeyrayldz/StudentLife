export type BudgetTransaction = {
  id?: string;
  date: string;
  description: string;
  category: string;
  type: 'income' | 'expense';
  amount: number;
};

export function transactionDescription(value: string | undefined, translate: (key: string) => string) {
  const description = value?.trim();
  // Older records stored the localized fallback as if it were user entered text.
  if (!description || description === '\u0130\u015flem' || description === 'Transaction') return translate('unspecifiedTransaction');
  return description;
}