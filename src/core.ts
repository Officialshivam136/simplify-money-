export type Transaction = {
  id: string; accountId: string; occurredAt: string; direction: 'debit' | 'credit';
  amountMinor: number; currency: string; merchant: string; category: string | null;
  status: string; updatedAt: string; inrMinor: number | null; ownTransfer: boolean;
  raw: Record<string, unknown>;
};

export function normalize(raw: Record<string, any>): Transaction {
  const legacy = raw.occurred_at == null;
  const amountMinor = legacy ? decimalToMinor(String(raw.amount)) : Number(raw.amount_minor);
  const accountId = legacy ? `acc_${raw.account}` : String(raw.account_id);
  const occurredAt = legacy ? new Date(Number(raw.txn_time) * 1000).toISOString() : String(raw.occurred_at);
  const direction = legacy ? (raw.type === 'CR' ? 'credit' : 'debit') : raw.direction;
  const currency = String(raw.currency ?? 'INR');
  const inrMinor = currency === 'INR' ? amountMinor : (Number.isSafeInteger(raw.fx?.inr_minor) ? raw.fx.inr_minor : null);
  if (!Number.isSafeInteger(amountMinor) || !Number.isFinite(Date.parse(occurredAt)) || !['debit', 'credit'].includes(direction)) {
    throw new Error(`Invalid transaction ${raw.id}`);
  }
  return {
    id: String(raw.id), accountId, occurredAt, direction, amountMinor, currency,
    merchant: String(raw.merchant ?? raw.merchant_name ?? 'Unknown merchant'),
    category: raw.category ?? null, status: String(raw.status ?? 'UNKNOWN'),
    updatedAt: String(raw.updated_at ?? occurredAt), inrMinor,
    ownTransfer: raw.counterparty?.type === 'OWN_ACCOUNT' || (legacy && raw.linked_account != null), raw,
  };
}

export function decimalToMinor(value: string): number {
  const match = /^(-?)(\d+)\.(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid monetary amount ${value}`);
  const minor = Number(match[2]) * 100 + Number(match[3]);
  if (!Number.isSafeInteger(minor)) throw new Error('Unsafe monetary amount');
  return match[1] ? -minor : minor;
}

export function monthKey(iso: string): string {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(date);
  return `${parts.find(x => x.type === 'year')?.value}-${parts.find(x => x.type === 'month')?.value}`;
}

export function totals(rows: Transaction[]) {
  const result: Record<string, { spend: number; income: number; count: number; unconverted: number }> = {};
  for (const row of rows) {
    const month = monthKey(row.occurredAt);
    const item = result[month] ??= { spend: 0, income: 0, count: 0, unconverted: 0 };
    item.count++;
    if (row.ownTransfer || row.status === 'PENDING') continue;
    if (row.inrMinor == null) { item.unconverted++; continue; }
    if (row.direction === 'debit') item.spend += row.inrMinor;
    else item.income += row.inrMinor;
  }
  return result;
}

export function formatMoney(minor: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 2 }).format(minor / 100);
}
