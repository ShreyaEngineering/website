import { useEffect, useState } from "react";

export default function PwaUpdatePrompt() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkForUpdate = () => {
      const registration = window.__sewRegistration;

      if (registration?.waiting && navigator.serviceWorker.controller) {
        setWaiting(registration.waiting);
        setUpdateAvailable(true);
      }
    };

    const checkBuildVersion = async () => {
      try {
        const response = await fetch(`/version.json?t=${Date.now()}`, {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data: { version?: string } = await response.json();

        if (mounted && data.version && data.version !== __APP_VERSION__) {
          setUpdateAvailable(true);
        }
      } catch (error) {
        console.warn("Could not check application version:", error);
      }
    };

    window.addEventListener("pwa:update-available", checkForUpdate);

    checkForUpdate();
    void checkBuildVersion();

    // Check for a new deployment every 60 seconds.
    const interval = window.setInterval(() => {
      void checkBuildVersion();
    }, 60 * 1000);

    return () => {
      mounted = false;
      window.removeEventListener("pwa:update-available", checkForUpdate);
      window.clearInterval(interval);
    };
  }, []);

  const applyUpdate = () => {
    if (updating) return;

    setUpdating(true);

    // A new service worker is waiting.
    if (waiting) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          window.location.reload();
        },
        { once: true }
      );

      waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }

    // Only the frontend build changed.
    window.location.reload();
  };

  if (!updateAvailable) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[100] mx-auto flex max-w-xl items-center justify-between gap-3 border border-amber-400 bg-[#161616] p-3 shadow-xl">
      <p className="text-xs text-[#eee]">
        {updating
          ? "Updating application..."
          : "A new update is available."}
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