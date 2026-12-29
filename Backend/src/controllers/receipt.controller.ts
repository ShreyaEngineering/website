
import type { Request, Response } from "express";
import { z } from "zod";

import {
  listReceipts,
  syncReceipt,
  verifyReceipt,
} from "../services/receipt.service.js";

const itemSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string().trim().min(1).max(250),
  qty: z.number().finite().positive(),
  rate: z.number().finite().min(0),
});

const receiptSchema = z.object({
  id: z.string().uuid(),
  idempotency_key: z.string().min(8).max(200),
  invoice_no: z.string().trim().min(1).max(80),
  receipt_date: z.string().datetime({ offset: true }),

  customer_name: z.string().max(200).default(""),
  customer_phone: z.string().max(40).default(""),
  business_name: z.string().trim().min(1).max(200),
  owner_name: z.string().max(200).default(""),
  gstin: z.string().max(30).default(""),
  business_contact: z.string().max(50).default(""),
  sub_unit: z.string().max(250).default(""),
  note: z.string().max(1000).default(""),

  receipt_status: z.enum(["issued", "void"]).default("issued"),
  items: z.array(itemSchema).min(1).max(100),

  subtotal: z.number().finite().min(0),
  cgst_pct: z.number().finite().min(0).max(100).default(0),
  sgst_pct: z.number().finite().min(0).max(100).default(0),
  cgst_amount: z.number().finite().min(0).default(0),
  sgst_amount: z.number().finite().min(0).default(0),
  total_amount: z.number().finite().min(0),

  deleted_at: z.string().datetime({ offset: true }).nullable().default(null),
  updated_at: z.string().datetime({ offset: true }),
});

export const sync = async (req: Request, res: Response) => {
  const validation = receiptSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message:
        validation.error.issues[0]?.message ??
        "Invalid receipt payload.",
    });
    return;
  }

  const receipt = await syncReceipt(
    res.locals.admin.id,
    validation.data
  );

  res.status(200).json({
    success: true,
    message: "Receipt synchronized successfully.",
    receipt,
  });
};

export const history = async (req: Request, res: Response) => {
  const requestedLimit = Number(req.query.limit ?? 500);

  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.trunc(requestedLimit), 1), 500)
    : 500;

  const receipts = await listReceipts(
    res.locals.admin.id,
    limit
  );

  res.status(200).json({
    success: true,
    receipts,
  });
};

export const publicVerify = async (
  req: Request,
  res: Response
) => {
  const validation = z.string().uuid().safeParse(req.params.id);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid receipt ID.",
    });
    return;
  }

  const receipt = await verifyReceipt(validation.data);

  if (!receipt) {
    res.status(404).json({
      success: false,
      message: "Receipt not found.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    receipt,
  });
};
