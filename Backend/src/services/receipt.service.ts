import { Prisma } from "@prisma/client";
import prisma from "../config/database.js";

export interface ReceiptSyncInput {
  id: string;
  idempotency_key: string;
  invoice_no: string;
  receipt_date: string;
  customer_name: string;
  customer_phone: string;
  business_name: string;
  owner_name: string;
  gstin: string;
  business_contact: string;
  sub_unit: string;
  note: string;
  receipt_status: "issued" | "void";
  items: Array<{
    id: string;
    name: string;
    qty: number;
    rate: number;
  }>;
  subtotal: number;
  cgst_pct: number;
  sgst_pct: number;
  cgst_amount: number;
  sgst_amount: number;
  total_amount: number;
  deleted_at: string | null;
  updated_at: string;
}

const toClientReceipt = (receipt: any) => ({
  id: receipt.id,
  idempotency_key: receipt.idempotencyKey,
  invoice_no: receipt.invoiceNo,
  receipt_date: receipt.receiptDate.toISOString(),
  customer_name: receipt.customerName,
  customer_phone: receipt.customerPhone,
  business_name: receipt.businessName,
  owner_name: receipt.ownerName,
  gstin: receipt.gstin,
  business_contact: receipt.businessContact,
  sub_unit: receipt.subUnit,
  note: receipt.note,
  receipt_status: receipt.receiptStatus,
  items: receipt.items,
  subtotal: receipt.subtotal,
  cgst_pct: receipt.cgstPct,
  sgst_pct: receipt.sgstPct,
  cgst_amount: receipt.cgstAmount,
  sgst_amount: receipt.sgstAmount,
  total_amount: receipt.totalAmount,
  deleted_at: receipt.deletedAt?.toISOString() ?? null,
  updated_at: receipt.updatedAt.toISOString(),
});

export const syncReceipt = async (
  adminId: string,
  input: ReceiptSyncInput
) => {
  const existing = await prisma.receipt.findUnique({
    where: { id: input.id },
  });

  if (existing && existing.adminId !== adminId) {
    throw Object.assign(
      new Error("Receipt belongs to another account."),
      { statusCode: 409 }
    );
  }

  const existingKey = await prisma.receipt.findUnique({
    where: {
      adminId_idempotencyKey: {
        adminId,
        idempotencyKey: input.idempotency_key,
      },
    },
  });

  if (existingKey && existingKey.id !== input.id) {
    throw Object.assign(
      new Error("Receipt idempotency key already exists."),
      { statusCode: 409 }
    );
  }

  const data = {
    adminId,
    idempotencyKey: input.idempotency_key,
    invoiceNo: input.invoice_no,
    receiptDate: new Date(input.receipt_date),
    customerName: input.customer_name,
    customerPhone: input.customer_phone,
    businessName: input.business_name,
    ownerName: input.owner_name,
    gstin: input.gstin,
    businessContact: input.business_contact,
    subUnit: input.sub_unit,
    note: input.note,
    receiptStatus: input.receipt_status,
    items: input.items as Prisma.InputJsonValue,
    subtotal: input.subtotal,
    cgstPct: input.cgst_pct,
    sgstPct: input.sgst_pct,
    cgstAmount: input.cgst_amount,
    sgstAmount: input.sgst_amount,
    totalAmount: input.total_amount,
    deletedAt: input.deleted_at
      ? new Date(input.deleted_at)
      : null,
    clientUpdatedAt: new Date(input.updated_at),
  };

  try {
    const receipt = existing
      ? await prisma.receipt.update({
          where: { id: input.id },
          data,
        })
      : await prisma.receipt.create({
          data: {
            id: input.id,
            ...data,
          },
        });

    return toClientReceipt(receipt);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw Object.assign(
        new Error("Receipt already exists. Please refresh receipt history."),
        { statusCode: 409 }
      );
    }

    throw error;
  }
};

export const listReceipts = async (
  adminId: string,
  limit: number
) => {
  const receipts = await prisma.receipt.findMany({
    where: {
      adminId,
      deletedAt: null,
    },
    orderBy: [
      { receiptDate: "desc" },
      { createdAt: "desc" },
    ],
    take: limit,
  });

  return receipts.map(toClientReceipt);
};

export const verifyReceipt = async (id: string) => {
  const receipt = await prisma.receipt.findFirst({
    where: {
      id,
      deletedAt: null,
      receiptStatus: "issued",
    },
    select: {
      id: true,
      invoiceNo: true,
      businessName: true,
      receiptDate: true,
      totalAmount: true,
      receiptStatus: true,
    },
  });

  if (!receipt) return null;

  return {
    id: receipt.id,
    invoice_no: receipt.invoiceNo,
    business_name: receipt.businessName,
    receipt_date: receipt.receiptDate.toISOString(),
    total_amount: receipt.totalAmount,
    receipt_status: receipt.receiptStatus,
  };
};
