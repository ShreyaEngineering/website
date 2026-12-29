
import { useEffect, useState } from "react";

export default function PwaUpdatePrompt() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const checkForUpdate = () => {
      const registration = window.__sewRegistration;

      if (registration?.waiting && navigator.serviceWorker.controller) {
        setWaiting(registration.waiting);
      }
    };

    window.addEventListener("pwa:update-available", checkForUpdate);

    // Handle an update that was detected before this component mounted.
    checkForUpdate();

    return () => {
      window.removeEventListener("pwa:update-available", checkForUpdate);
    };
  }, []);

  const applyUpdate = () => {
    if (!waiting || updating) return;

    setUpdating(true);

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        window.location.reload();
      },
      { once: true }
    );

    waiting.postMessage({ type: "SKIP_WAITING" });
  };

  if (!waiting) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[100] mx-auto flex max-w-xl items-center justify-between gap-3 border border-amber-400 bg-[#161616] p-3 shadow-xl">
      <p className="text-xs text-[#eee]">
        {updating ? "Updating application..." : "A new update is available."}
      </p>

      <button
        onClick={applyUpdate}
        disabled={updating}
        className="bg-amber-400 px-4 py-2 text-xs font-bold text-black disabled:opacity-60"
      >
        {updating ? "UPDATING..." : "REFRESH"}
      </button>
    </div>
  );
}
