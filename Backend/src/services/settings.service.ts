import prisma from "../config/database.js";

export const getBusinessSettings = async (adminId: string) => {
  return prisma.businessSettings.upsert({
    where: { adminId },
    create: { adminId },
    update: {},
  });
};

interface UpdateBusinessSettingsInput {
  businessName: string;
  subUnit: string;
  ownerName: string;
  gstin: string;
  contact: string;
  cgstPct: number;
  sgstPct: number;
  footerNote: string;
}

export const updateBusinessSettings = async (
  adminId: string,
  data: UpdateBusinessSettingsInput
) => {
  return prisma.businessSettings.upsert({
    where: { adminId },
    create: {
      adminId,
      ...data,
    },
    update: data,
  });
};