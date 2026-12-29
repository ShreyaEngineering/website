
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import api from "../../../api/axios";
import { getReceipts } from "../../services/offlineReceipts";

interface ReceiptInfo {
  invoice_no: string;
  business_name: string;
  receipt_date: string;
  total_amount: number;
}

export default function VerifyReceipt() {
  const { id } = useParams();

  const [status, setStatus] = useState<
    "loading" | "valid" | "invalid" | "offline"
  >("loading");

  const [info, setInfo] = useState<ReceiptInfo | null>(null);

  useEffect(() => {
    let active = true;

    const run = async () => {
      if (!id) {
        setStatus("invalid");
        return;
      }

      if (!navigator.onLine) {
        try {
          const local = await getReceipts();
          const found = local.find(
            receipt => receipt.id === id && !receipt.deleted_at
          );

          if (!active) return;

          if (found) {
            setInfo({
              invoice_no: found.invoice_no,
              business_name: found.business_name,
              receipt_date: found.receipt_date,
              total_amount: found.total_amount,
            });
          }

          setStatus("offline");
        } catch {
          if (active) setStatus("offline");
        }

        return;
      }

      try {
        const response = await api.get(`/receipts/verify/${id}`);

        if (!active) return;

        if (response.data.success && response.data.receipt) {
          setInfo(response.data.receipt);
          setStatus("valid");
        } else {
          setStatus("invalid");
        }
      } catch (error: any) {
        if (!active) return;

        if (!error?.response) {
          setStatus("offline");
        } else {
          setStatus("invalid");
        }
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [id]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0f0f0f] px-4 text-[#f0ece4]">
      <section className="w-full max-w-md border border-[#292929] bg-[#161616] p-6 text-center">
        <p className="mono text-xs tracking-widest text-amber-400">
          SEW / RECEIPT VERIFICATION
        </p>

        <h1 className="my-5 text-2xl font-semibold">
          {status === "loading"
            ? "Checking receipt…"
            : status === "valid"
              ? "Authentic receipt"
              : status === "offline"
                ? "Offline copy — not verified"
                : "Receipt not verified"}
        </h1>

        {info && (
          <div className="space-y-2 text-sm text-[#aaa]">
            <p>{info.invoice_no}</p>
            <p>{info.business_name}</p>
            <p>{new Date(info.receipt_date).toLocaleString("en-IN")}</p>

            <p className="text-xl font-semibold text-white">
              ₹{Number(info.total_amount).toLocaleString("en-IN")}
            </p>
          </div>
        )}

        {status === "offline" && (
          <p className="mt-4 text-sm text-[#999]">
            This device is offline. A locally saved copy may be shown,
            but authenticity cannot be confirmed until the database
            is reachable.
          </p>
        )}
      </section>
    </main>
  );
}
