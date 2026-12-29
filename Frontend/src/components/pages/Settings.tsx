
import { useEffect, useState } from "react";
import {
  FiBriefcase,
  FiSave,
  FiPercent,
  FiFileText,
  FiCheckCircle,
  FiAlertCircle,
  FiLoader,
} from "react-icons/fi";

import {
  DEFAULT_BUSINESS_SETTINGS,
  getSettingsApi,
  saveSettingsApi,
} from "../../../api/settingsApi";

import type { BusinessSettings } from "../../../api/settingsApi";

const inputClass =
  "w-full rounded-lg border border-[#2a2a2a] bg-[#0f0f0f] px-4 py-3 text-sm text-[#f0ece4] outline-none transition-colors placeholder:text-[#555] focus:border-[#F4B400]";

const labelClass =
  "mb-2 block font-mono text-xs uppercase tracking-wider text-[#888]";

export default function Settings() {
  const [settings, setSettings] = useState<BusinessSettings>(
    DEFAULT_BUSINESS_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const saved = await getSettingsApi();

        if (active) {
          setSettings(saved);
        }
      } catch (err) {
        console.error("Unable to load settings:", err);

        if (active) {
          setError(
            "Unable to load settings from the server. You can still edit and retry when connected."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  const updateField = <K extends keyof BusinessSettings>(
    key: K,
    value: BusinessSettings[K]
  ) => {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));

    setMessage("");
    setError("");
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!settings.businessName.trim()) {
      setError("Business name is required.");
      return;
    }

    if (
      !Number.isFinite(settings.cgstPct) ||
      !Number.isFinite(settings.sgstPct) ||
      settings.cgstPct < 0 ||
      settings.cgstPct > 28 ||
      settings.sgstPct < 0 ||
      settings.sgstPct > 28
    ) {
      setError("Tax percentages must be between 0 and 28.");
      return;
    }

    setSaving(true);

    try {
      const saved = await saveSettingsApi(settings);
      setSettings(saved);
      setMessage("Settings saved successfully.");
    } catch (err: any) {
      console.error("Unable to save settings:", err);

      setError(
        err?.response?.data?.message ||
          "Unable to save settings. Please check your connection and try again."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f0f0f] text-[#F4B400]">
        <FiLoader className="mr-3 animate-spin" size={22} />
        <span className="font-mono text-sm">LOADING SETTINGS...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] px-4 pb-16 pt-6 text-[#f0ece4]">
      <div className="mx-auto max-w-8xl">
        <div className="mb-8 border-b border-[#292929] pb-6">
          
          <h1 className="text-3xl font-semibold tracking-tight">
            Business Settings
          </h1>

          <p className="mt-2 text-sm text-[#777]">
            Manage the information automatically displayed on your invoices.
          </p>
        </div>

        {message && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 rounded-lg border border-green-900 bg-green-950/30 p-4 text-sm text-green-400"
          >
            <FiCheckCircle size={18} />
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-3 rounded-lg border border-red-900 bg-red-950/30 p-4 text-sm text-red-400"
          >
            <FiAlertCircle size={18} />
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* BUSINESS DETAILS */}
          <section className="rounded-xl border border-[#252525] bg-[#161616] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-[#292929] pb-4">
              <div className="rounded-lg bg-[#F4B400]/10 p-3 text-[#F4B400]">
                <FiBriefcase size={20} />
              </div>

              <div>
                <h2 className="font-semibold">Business Details</h2>
                <p className="mt-1 text-xs text-[#666]">
                  Information printed in the invoice header.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass}>Business Name *</label>
                <input
                  required
                  maxLength={150}
                  value={settings.businessName}
                  onChange={(e) =>
                    updateField("businessName", e.target.value)
                  }
                  placeholder="Business Name"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Sub Unit / Description</label>
                <input
                  maxLength={200}
                  value={settings.subUnit}
                  onChange={(e) =>
                    updateField("subUnit", e.target.value)
                  }
                  placeholder="Sub Unit / Description"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Owner Name</label>
                <input
                  maxLength={150}
                  value={settings.ownerName}
                  onChange={(e) =>
                    updateField("ownerName", e.target.value)
                  }
                  placeholder="Owner Name"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Contact Number</label>
                <input
                  maxLength={30}
                  value={settings.contact}
                  onChange={(e) =>
                    updateField("contact", e.target.value)
                  }
                  placeholder="+91 XXXXX XXXXX"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>GSTIN</label>
                <input
                  maxLength={20}
                  value={settings.gstin}
                  onChange={(e) =>
                    updateField("gstin", e.target.value.toUpperCase())
                  }
                  placeholder="Enter GSTIN"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* TAX SETTINGS */}
          <section className="rounded-xl border border-[#252525] bg-[#161616] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-[#292929] pb-4">
              <div className="rounded-lg bg-[#F4B400]/10 p-3 text-[#F4B400]">
                <FiPercent size={20} />
              </div>

              <div>
                <h2 className="font-semibold">Tax Settings</h2>
                <p className="mt-1 text-xs text-[#666]">
                  Tax percentages applied automatically to invoices.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>CGST Percentage (%)</label>
                <input
                  type="number"
                  min="0"
                  max="28"
                  step="0.01"
                  value={settings.cgstPct}
                  onChange={(e) =>
                    updateField("cgstPct", Number(e.target.value))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>SGST Percentage (%)</label>
                <input
                  type="number"
                  min="0"
                  max="28"
                  step="0.01"
                  value={settings.sgstPct}
                  onChange={(e) =>
                    updateField("sgstPct", Number(e.target.value))
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-5 rounded-lg border border-[#292929] bg-[#0f0f0f] p-4">
              <div className="flex justify-between text-sm">
                <span className="text-[#888]">Total GST Rate</span>
                <span className="font-mono font-semibold text-[#F4B400]">
                  {(settings.cgstPct + settings.sgstPct).toFixed(2)}%
                </span>
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <section className="rounded-xl border border-[#252525] bg-[#161616] p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-[#292929] pb-4">
              <div className="rounded-lg bg-[#F4B400]/10 p-3 text-[#F4B400]">
                <FiFileText size={20} />
              </div>

              <div>
                <h2 className="font-semibold">Invoice Footer</h2>
                <p className="mt-1 text-xs text-[#666]">
                  Customize the message displayed at the bottom of receipts.
                </p>
              </div>
            </div>

            <label className={labelClass}>Footer Note</label>
            <textarea
              rows={3}
              maxLength={500}
              value={settings.footerNote}
              onChange={(e) =>
                updateField("footerNote", e.target.value)
              }
              placeholder="Thank You Visit Again !!"
              className={`${inputClass} resize-y`}
            />

            <p className="mt-2 text-right text-xs text-[#555]">
              {settings.footerNote.length}/500
            </p>
          </section>

          {/* SAVE */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="rounded-lg border border-[#333] px-6 py-3 font-mono text-xs uppercase tracking-wider text-[#aaa] transition-colors hover:border-[#F4B400] hover:text-[#F4B400]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-3 rounded-lg bg-[#F4B400] px-7 py-3 font-mono text-xs font-bold uppercase tracking-wider text-black transition-colors hover:bg-[#ffd04a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <FiLoader className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <FiSave size={16} />
                  Save Settings
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
