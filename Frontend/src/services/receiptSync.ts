
import api from "../../api/axios";

import {
  getPendingReceipts,
  getReceipts,
  putReceipt,
  deleteLocalReceipt,
  type ReceiptRecord,
} from "./offlineReceipts";

let running = false;

export async function syncReceipts(): Promise<void> {
  if (running || !navigator.onLine) return;

  running = true;

  try {
    const pending = await getPendingReceipts();

    for (const receipt of pending) {
      const syncingReceipt: ReceiptRecord = {
        ...receipt,
        sync_state: "syncing",
        sync_started_at: new Date().toISOString(),
      };

      await putReceipt(syncingReceipt);

      const payload = {
        id: receipt.id,
        idempotency_key: receipt.idempotency_key,
        invoice_no: receipt.invoice_no,
        receipt_date: receipt.receipt_date,
        customer_name: receipt.customer_name,
        customer_phone: receipt.customer_phone,
        business_name: receipt.business_name,
        owner_name: receipt.owner_name,
        gstin: receipt.gstin,
        business_contact: receipt.business_contact,
        sub_unit: receipt.sub_unit,
        note: receipt.note,
        receipt_status: receipt.receipt_status,
        items: receipt.items,
        subtotal: receipt.subtotal,
        cgst_pct: receipt.cgst_pct,
        sgst_pct: receipt.sgst_pct,
        cgst_amount: receipt.cgst_amount,
        sgst_amount: receipt.sgst_amount,
        total_amount: receipt.total_amount,
        deleted_at: receipt.deleted_at,
        updated_at: receipt.updated_at,
      };

      try {
        await api.post("/receipts/sync", payload);

        await putReceipt({
          ...receipt,
          sync_state: "synced",
          sync_started_at: undefined,
        });
      } catch (error: any) {
        const status = error?.response?.status;

        await putReceipt({
          ...receipt,
          sync_state: status === 409 ? "conflict" : "failed",
          sync_started_at: undefined,
        });

        console.error(
          `Receipt synchronization failed for ${receipt.invoice_no}:`,
          error
        );

        // Stop processing if authentication failed.
        if (status === 401 || status === 403) break;
      }
    }
  } catch (error) {
    console.error("Receipt synchronization failed:", error);
  } finally {
    running = false;
  }
}

export async function loadReceiptHistory(): Promise<ReceiptRecord[]> {
  const local = await getReceipts();

  if (!navigator.onLine) {
    return local.filter(receipt => !receipt.deleted_at);
  }

  try {
    const response = await api.get("/receipts");

    const remote = (response.data.receipts ?? []) as Omit<
      ReceiptRecord,
      "sync_state"
    >[];

    const synced: ReceiptRecord[] = remote.map(receipt => ({
      ...receipt,
      sync_state: "synced",
    }));

    const remoteIds = new Set(remote.map(receipt => receipt.id));

    // Update local records with the latest server data.
    for (const receipt of synced) {
      await putReceipt(receipt);
    }

    // Remove stale cached records that were previously synchronized
    // but are no longer returned by the server.
    for (const receipt of local) {
      if (
        receipt.sync_state === "synced" &&
        !remoteIds.has(receipt.id)
      ) {
        await deleteLocalReceipt(receipt.id);
      }
    }

    // Preserve genuinely unsynchronized local receipts.
    const localOnly = local.filter(
      receipt =>
        receipt.sync_state !== "synced" &&
        !receipt.deleted_at &&
        !remoteIds.has(receipt.id)
    );

    return [...synced, ...localOnly].sort(
      (a, b) =>
        new Date(b.receipt_date).getTime() -
        new Date(a.receipt_date).getTime()
    );
  } catch (error) {
    console.error("Unable to load server receipt history:", error);

    // Keep local history available if the API is temporarily unavailable.
    return local.filter(receipt => !receipt.deleted_at);
  }
}

export async function queueDeleteReceipt(
  receipt: ReceiptRecord
): Promise<void> {
  const now = new Date().toISOString();

  const updated: ReceiptRecord = {
    ...receipt,
    deleted_at: now,
    updated_at: now,
    sync_state: "pending",
    sync_started_at: undefined,
  };

  // Save the deletion locally first.
  await putReceipt(updated);

  if (!navigator.onLine) {
    return;
  }

  // Attempt to synchronize the deletion with the backend.
  await syncReceipts();

  // Verify that the server no longer returns the deleted receipt.
  const response = await api.get("/receipts");

  const remote = (response.data.receipts ?? []) as ReceiptRecord[];

  const stillExists = remote.some(
    item => item.id === receipt.id
  );

  if (stillExists) {
    throw new Error(
      "Receipt deletion has not been synchronized with the server."
    );
  }

  // Mark the local deletion as synchronized.
  await putReceipt({
    ...updated,
    sync_state: "synced",
    sync_started_at: undefined,
  });
}
