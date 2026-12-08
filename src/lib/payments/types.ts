export type InvoiceInput = {
  amountUsd: number;
  orderId: string;
  description: string;
  ipnUrl: string;
  successUrl: string;
  cancelUrl: string;
  payCurrency?: string;
};

export type InvoiceResult = {
  externalId: string;
  payUrl: string | null;
  address?: string | null;
  memo?: string | null;
  coin?: string | null;
  network?: string | null;
  cryptoAmount?: string | null;
};

export interface PaymentDriver {
  name: string;
  createInvoice(input: InvoiceInput): Promise<InvoiceResult>;
}

export class PaymentConfigError extends Error {}
