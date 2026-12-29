import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "./context/AuthContext";

declare global {
  interface Window {
    __sewRegistration?: ServiceWorkerRegistration;
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("/sw.js");

      window.__sewRegistration = registration;

      const notifyUpdate = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(new Event("pwa:update-available"));
        }
      };

      // Detect an update that was already waiting.
      notifyUpdate();

      // Detect a newly installed worker.
      registration.addEventListener("updatefound", () => {
        const installingWorker = registration.installing;

        installingWorker?.addEventListener("statechange", () => {
          if (installingWorker.state === "installed") {
            notifyUpdate();
          }
        });
      });

      // Check for updates every hour.
      window.setInterval(() => {
        if (document.visibilityState === "visible") {
          void registration.update();
        }
      }, 60 * 60 * 1000);

      // Check again when the user returns to the app.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          void registration.update();
        }
      });
    } catch (error) {
      console.warn("Service worker registration failed:", error);
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>
);
