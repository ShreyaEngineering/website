import api from "./axios";

export interface BusinessSettings {
  id?: string;
  adminId?: string;
  businessName: string;
  subUnit: string;
  ownerName: string;
  gstin: string;
  contact: string;
  cgstPct: number;
  sgstPct: number;
  footerNote: string;
}

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  businessName: "Shreya Engineering Works",
  subUnit: "A Second Unit of Shyam Machine Shop",
  ownerName: "Er. Murari Sharma",
  gstin: "",
  contact: "+91 88263 55698",
  cgstPct: 0,
  sgstPct: 0,
  footerNote: "Thank You Visit Again !!",
};

const SETTINGS_CACHE_KEY = "sew_business_settings";
const PENDING_SETTINGS_KEY = "sew_pending_business_settings";

const normalizeSettings = (value: Partial<BusinessSettings> | null | undefined) => ({
  ...DEFAULT_BUSINESS_SETTINGS,
  ...(value ?? {}),
});

export const getCachedSettings = (): BusinessSettings | null => {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    return normalizeSettings(JSON.parse(raw) as Partial<BusinessSettings>);
  } catch {
    return null;
  }
};

export const cacheSettings = (settings: BusinessSettings): void => {
  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error("Unable to cache business settings:", error);
  }
};

const queueSettingsForSync = (settings: BusinessSettings) => {
  try {
    localStorage.setItem(
      PENDING_SETTINGS_KEY,
      JSON.stringify({ settings, queuedAt: new Date().toISOString() }),
    );
    cacheSettings(settings);
  } catch (error) {
    console.error("Unable to queue business settings:", error);
    throw error;
  }
};

export const isSettingsSyncPending = (): boolean => {
  try {
    return Boolean(localStorage.getItem(PENDING_SETTINGS_KEY));
  } catch {
    return false;
  }
};

export const getSettingsApi = async (): Promise<BusinessSettings> => {
  if (!navigator.onLine) {
    return getCachedSettings() ?? DEFAULT_BUSINESS_SETTINGS;
  }

  try {
    const response = await api.get("/settings");
    const settings = normalizeSettings(response.data?.settings);
    cacheSettings(settings);
    return settings;
  } catch (error) {
    const cached = getCachedSettings();
    if (cached) return cached;
    throw error;
  }
};

export const saveSettingsApi = async (
  settings: BusinessSettings,
): Promise<BusinessSettings> => {
  const payload: BusinessSettings = normalizeSettings(settings);

  if (!navigator.onLine) {
    queueSettingsForSync(payload);
    return payload;
  }

  try {
    const response = await api.put("/settings", payload);
    const savedSettings = normalizeSettings(response.data?.settings);
    cacheSettings(savedSettings);
    localStorage.removeItem(PENDING_SETTINGS_KEY);
    return savedSettings;
  } catch (error: unknown) {
    // Queue only connectivity/server failures. Validation and authorization
    // errors (4xx) should be shown to the admin instead of silently queued.
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (!status || status >= 500) {
      queueSettingsForSync(payload);
      return payload;
    }
    throw error;
  }
};

export const syncPendingSettingsApi = async (): Promise<boolean> => {
  if (!navigator.onLine || !isSettingsSyncPending()) return false;

  let pending: { settings: BusinessSettings } | null = null;
  try {
    const raw = localStorage.getItem(PENDING_SETTINGS_KEY);
    if (!raw) return false;
    pending = JSON.parse(raw) as { settings: BusinessSettings };
  } catch (error) {
    console.error("Unable to read queued business settings:", error);
    return false;
  }

  try {
    const response = await api.put("/settings", pending.settings);
    const savedSettings = normalizeSettings(response.data?.settings);
    cacheSettings(savedSettings);
    localStorage.removeItem(PENDING_SETTINGS_KEY);
    return true;
  } catch (error) {
    console.warn("Business settings are still waiting to sync:", error);
    return false;
  }
};
