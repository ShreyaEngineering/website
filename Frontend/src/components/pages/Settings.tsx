import { useEffect, useState } from "react";
import {
  FiSave,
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

// text-base on phones stops iOS zooming into inputs
const inputClass =
  "w-full min-w-0 min-h-12 rounded-xl border border-[#2a2a2a] bg-[#0f0f0f] px-4 py-3 text-base md:text-sm text-[#f0ece4] outline-none transition-colors placeholder:text-[#555] focus:border-[#F4B400]";

const labelClass = "mb-1.5 block text-xs text-[#9a9a9a]";
const headingClass = "mb-2 px-1 text-sm font-semibold";
const cardClass = "rounded-2xl border border-[#252525] bg-[#161616] p-4 md:p-6";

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
      <div className="flex min-h-[60dvh] items-center justify-center bg-[#0f0f0f] text-[#F4B400]">
        <FiLoader className="mr-3 animate-spin" size={22} />
        <span className="text-sm">Loading settings…</span>
      </div>
    );
  }

  return (
    <div className="bg-[#0f0f0f] px-4 pt-4 text-[#f0ece4] md:min-h-screen md:px-6 md:pt-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6 hidden text-2xl font-semibold md:block">
          Business Settings
        </h1>

        <form onSubmit={handleSave} className="space-y-6">
          <section>
            <h2 className={headingClass}>Business details</h2>
            <div className={`${cardClass} grid grid-cols-1 gap-4 sm:grid-cols-2`}>
              <div className="sm:col-span-2">
                <label className={labelClass}>Business name *</label>
                <input
                  required
                  maxLength={150}
                  value={settings.businessName}
                  onChange={(e) => updateField("businessName", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Sub unit / description</label>
                <input
                  maxLength={200}
                  value={settings.subUnit}
                  onChange={(e) => updateField("subUnit", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Owner name</label>
                <input
                  maxLength={150}
                  value={settings.ownerName}
                  onChange={(e) => updateField("ownerName", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Contact number</label>
                <input
                  type="tel"
                  maxLength={30}
                  value={settings.contact}
                  onChange={(e) => updateField("contact", e.target.value)}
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
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <section>
            <h2 className={headingClass}>Tax</h2>
            <div className={cardClass}>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>CGST (%)</label>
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
                  <label className={labelClass}>SGST (%)</label>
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

              <div className="mt-4 flex justify-between border-t border-[#292929] pt-4 text-sm">
                <span className="text-[#888]">Total GST rate</span>
                <span className="font-semibold text-[#F4B400]">
                  {(settings.cgstPct + settings.sgstPct).toFixed(2)}%
                </span>
              </div>
            </div>
          </section>

          <section>
            <h2 className={headingClass}>Invoice footer</h2>
            <div className={cardClass}>
              <label className={labelClass}>Footer note</label>
              <textarea
                rows={3}
                maxLength={500}
                value={settings.footerNote}
                onChange={(e) => updateField("footerNote", e.target.value)}
                placeholder="Thank You Visit Again !!"
                className={`${inputClass} resize-y`}
              />
              <p className="mt-1 text-right text-xs text-[#666]">
                {settings.footerNote.length}/500
              </p>
            </div>
          </section>

          {/* Stays above the bottom tabs; messages show here so they are seen */}
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t border-[#252528] bg-[#101012] px-4 py-3 md:bottom-0 md:mx-0 md:rounded-t-2xl">
            {message && (
              <p role="status" className="mb-2 flex items-center gap-2 text-sm text-green-400">
                <FiCheckCircle size={16} className="shrink-0" />
                {message}
              </p>
            )}

            {error && (
              <p role="alert" className="mb-2 flex items-center gap-2 text-sm text-red-400">
                <FiAlertCircle size={16} className="shrink-0" />
                {error}
              </p>
            )}

            <div className="grid grid-cols-[1fr_2fr] gap-2 md:flex md:justify-end">
              <button
                type="button"
                onClick={() => window.history.back()}
                className="h-12 rounded-xl border border-[#333] px-6 text-sm font-medium text-[#aaa] transition-transform active:scale-95"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-8 text-sm font-bold text-black transition-transform active:scale-95 disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <FiLoader className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <FiSave size={16} />
                    Save settings
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
