
export type SyncState =
  | "pending"
  | "syncing"
  | "synced"
  | "failed"
  | "conflict";

export interface ReceiptItem {
  id: string;
  name: string;
  qty: number;
  rate: number;
}

export interface ReceiptRecord {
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
  items: ReceiptItem[];

  subtotal: number;
  cgst_pct: number;
  sgst_pct: number;
  cgst_amount: number;
  sgst_amount: number;
  total_amount: number;

  sync_state: SyncState;
  sync_started_at?: string;

  deleted_at: string | null;
  updated_at: string;
}

const DB = "sew-receipts-v1";
const STORE = "receipts";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, {
          keyPath: "id",
        });

        store.createIndex("updated_at", "updated_at");
        store.createIndex("sync_state", "sync_state");
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(
  mode: IDBTransactionMode,
  fn: (
    store: IDBObjectStore,
    resolve: (value: T) => void,
    reject: (error: unknown) => void
  ) => void
): Promise<T> {
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);

    fn(tx.objectStore(STORE), resolve, reject);

    tx.oncomplete = () => db.close();

    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };

    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export const putReceipt = (receipt: ReceiptRecord) =>
  transact<void>("readwrite", (store, resolve, reject) => {
    const request = store.put(receipt);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

export const getReceipts = () =>
  transact<ReceiptRecord[]>("readonly", (store, resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(
        request.result.sort((a, b) =>
          b.updated_at.localeCompare(a.updated_at)
        )
      );
    };

    request.onerror = () => reject(request.error);
  });

export const getPendingReceipts = () =>
  transact<ReceiptRecord[]>("readwrite", (store, resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => {
      const now = Date.now();
      const staleAfter = 2 * 60 * 1000;

      const pending: ReceiptRecord[] = [];

      for (const receipt of request.result as ReceiptRecord[]) {
        if (receipt.sync_state === "syncing") {
          const startedAt = receipt.sync_started_at
            ? new Date(receipt.sync_started_at).getTime()
            : 0;

          if (!startedAt || now - startedAt > staleAfter) {
            const recovered: ReceiptRecord = {
              ...receipt,
              sync_state: "pending",
              sync_started_at: undefined,
            };

            store.put(recovered);
            pending.push(recovered);
          }
        } else if (
          receipt.sync_state === "pending" ||
          receipt.sync_state === "failed"
        ) {
          pending.push(receipt);
        }
      }

      resolve(pending);
    };

    request.onerror = () => reject(request.error);
  });

export const deleteLocalReceipt = (id: string) =>
  transact<void>("readwrite", (store, resolve, reject) => {
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
