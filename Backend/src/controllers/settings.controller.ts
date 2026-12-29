import type { Request, Response } from "express";
import { z } from "zod";

import {
  getBusinessSettings,
  updateBusinessSettings,
} from "../services/settings.service.js";

const settingsSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required.").max(150),
  subUnit: z.string().trim().max(200),
  ownerName: z.string().trim().max(150),
  gstin: z.string().trim().max(20),
  contact: z.string().trim().max(30),

  cgstPct: z.number().finite().min(0).max(28),
  sgstPct: z.number().finite().min(0).max(28),

  footerNote: z.string().trim().max(500),
});

export const getSettings = async (_req: Request, res: Response) => {
  const settings = await getBusinessSettings(res.locals.admin.id);

  res.status(200).json({
    success: true,
    settings,
  });
};

export const saveSettings = async (req: Request, res: Response) => {
  const validation = settingsSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message:
        validation.error.issues[0]?.message ||
        "Invalid business settings.",
    });
    return;
  }

  const settings = await updateBusinessSettings(
    res.locals.admin.id,
    validation.data
  );

  res.status(200).json({
    success: true,
    message: "Business settings saved successfully.",
    settings,
  });
};