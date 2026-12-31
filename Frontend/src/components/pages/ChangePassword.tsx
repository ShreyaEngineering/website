
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  FiEye,
  FiEyeOff,
  FiCheckCircle,
  FiLock,
  FiShield,
} from "react-icons/fi";

import { changePasswordApi } from "../../../api/authApi";
import { useAuth } from "../../context/AuthContext";

type FieldErrors = {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
};

const inputClass =
  "h-12 w-full rounded-xl border border-[#303034] bg-[#19191c] pl-4 pr-12 text-base text-[#EDEDED] outline-none transition-all duration-200 placeholder:text-[#66666d] focus:border-[#F4B400] focus:bg-[#1d1d20] focus:ring-2 focus:ring-[#F4B400]/10 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm";

const primaryButtonClass =
  "flex h-12 w-full items-center justify-center rounded-xl bg-[#F4B400] px-5 text-sm font-bold text-[#101010] shadow-lg shadow-[#F4B400]/10 transition-all duration-200 hover:bg-[#ffca28] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

const footerClass =
  "sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 mt-auto bg-[#0B0B0C]/95 pb-3 pt-4 backdrop-blur-xl md:static md:mt-6 md:bg-transparent md:pb-0 md:pt-0";

export default function ChangePassword() {
  const navigate = useNavigate();
  const { checkAuth } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const validateFields = (): boolean => {
    const errors: FieldErrors = {};

    if (!currentPassword.trim()) {
      errors.currentPassword = "Please enter your current password.";
    }

    if (!newPassword) {
      errors.newPassword = "Please enter a new password.";
    } else if (newPassword.length < 8) {
      errors.newPassword = "Password must contain at least 8 characters.";
    } else if (newPassword === currentPassword) {
      errors.newPassword =
        "New password must be different from current password.";
    }

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCurrentPasswordChange = (value: string) => {
    setCurrentPassword(value);
    setError("");

    setFieldErrors((prev) => ({
      ...prev,
      currentPassword: value.trim()
        ? undefined
        : prev.currentPassword,
      newPassword:
        newPassword && value === newPassword
          ? "New password must be different from current password."
          : undefined,
    }));
  };

  const handleNewPasswordChange = (value: string) => {
    setNewPassword(value);
    setError("");

    setFieldErrors((prev) => ({
      ...prev,
      newPassword: !value
        ? prev.newPassword
        : value.length < 8
          ? "Password must contain at least 8 characters."
          : value === currentPassword
            ? "New password must be different from current password."
            : undefined,
      confirmPassword:
        confirmPassword && value !== confirmPassword
          ? "Passwords do not match."
          : undefined,
    }));
  };

  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);
    setError("");

    setFieldErrors((prev) => ({
      ...prev,
      confirmPassword: !value
        ? prev.confirmPassword
        : value !== newPassword
          ? "Passwords do not match."
          : undefined,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!validateFields()) return;

    try {
      setLoading(true);
      await changePasswordApi(currentPassword, newPassword);

      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFieldErrors({});
    } catch (err: unknown) {
      if (isAxiosError(err)) {
        const status = err.response?.status;

        if (!err.response) {
          setError("Unable to connect to the server. Check your connection.");
        } else if (status === 401) {
          setError("Your session has expired. Please log in again.");
        } else {
          setError(
            err.response.data?.message ||
              "Unable to change password. Please try again."
          );
        }
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = async () => {
    await checkAuth();
    navigate("/login", { replace: true });
  };

  const renderPasswordInput = (
    id: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    visible: boolean,
    toggleVisibility: () => void,
    autoComplete: string,
    fieldError?: string,
    minLength?: number
  ) => (
    <div className="min-w-0 space-y-2">
      <label
        htmlFor={id}
        className="block text-[13px] font-medium tracking-wide text-[#B5B5BA]"
      >
        {label}
      </label>

      <div className="group relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          minLength={minLength}
          required
          disabled={loading || success}
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? `${id}-error` : undefined}
          className={`${inputClass} ${
            fieldError
              ? "border-red-500/60 focus:border-red-400 focus:ring-red-500/10"
              : ""
          }`}
        />

        <button
          type="button"
          onClick={toggleVisibility}
          disabled={loading || success}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center rounded-r-xl text-[#85858A] transition-colors hover:text-[#F4B400] active:text-[#F4B400] disabled:opacity-40"
        >
          {visible ? <FiEyeOff size={19} /> : <FiEye size={19} />}
        </button>
      </div>

      {fieldError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-1.5 break-words text-xs leading-5 text-red-400"
        >
          <span className="mt-0.5 shrink-0">!</span>
          <span>{fieldError}</span>
        </p>
      )}
    </div>
  );

  return (
    <main className="flex min-h-[calc(100dvh-7.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col bg-[#0B0B0C] px-4 pb-4 pt-5 text-[#EDEDED] sm:px-6 md:min-h-screen md:px-8 md:pt-8">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        <header className="mb-6 hidden md:block">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#F4B400]">
            Account security
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Change Password
          </h1>
          <p className="mt-2 text-sm text-[#85858A]">
            Update your password to keep your account secure.
          </p>
        </header>

        {success ? (
          <section className="flex flex-1 flex-col">
            <div className="rounded-2xl border border-green-500/20 bg-[#151a16] px-5 py-9 text-center shadow-xl shadow-black/10">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-green-400/20 bg-green-400/10">
                <FiCheckCircle size={34} className="text-green-400" />
              </div>

              <h2 className="mt-5 text-xl font-bold text-[#EDEDED]">
                Password updated
              </h2>

              <p className="mx-auto mt-3 max-w-sm break-words px-1 text-[13px] leading-6 text-[#A0A0A5] sm:text-sm">
                Your previous login session has been invalidated. Please log
                in again using your new password.
              </p>
            </div>

            <div className={footerClass}>
              <button
                type="button"
                onClick={handleContinue}
                className={primaryButtonClass}
              >
                Continue to Login
              </button>
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
            <section className="overflow-hidden rounded-2xl border border-[#29292d] bg-[#141416] shadow-xl shadow-black/10">
              <div className="border-b border-[#29292d] px-4 py-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F4B400]/20 bg-[#F4B400]/10 text-[#F4B400]">
                    <FiLock size={19} />
                  </div>

                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#EDEDED]">
                      Password settings
                    </h2>
                    <p className="mt-0.5 text-xs text-[#85858A]">
                      Choose a strong, secure password.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-5 px-4 py-5 sm:px-5">
                {renderPasswordInput(
                  "currentPassword",
                  "Current password",
                  currentPassword,
                  handleCurrentPasswordChange,
                  showCurrentPassword,
                  () => setShowCurrentPassword((prev) => !prev),
                  "current-password",
                  fieldErrors.currentPassword
                )}

                <div className="border-t border-[#29292d]" />

                {renderPasswordInput(
                  "newPassword",
                  "New password",
                  newPassword,
                  handleNewPasswordChange,
                  showNewPassword,
                  () => setShowNewPassword((prev) => !prev),
                  "new-password",
                  fieldErrors.newPassword,
                  8
                )}

                {renderPasswordInput(
                  "confirmPassword",
                  "Confirm new password",
                  confirmPassword,
                  handleConfirmPasswordChange,
                  showConfirmPassword,
                  () => setShowConfirmPassword((prev) => !prev),
                  "new-password",
                  fieldErrors.confirmPassword,
                  8
                )}
              </div>
            </section>

            <section className="mt-4 rounded-xl border border-[#29292d] bg-[#141416] p-4">
              <div className="flex items-center gap-2">
                <FiShield className="shrink-0 text-[#F4B400]" size={16} />
                <p className="text-xs font-semibold text-[#D6D6D8]">
                  Password requirements
                </p>
              </div>

              <div className="mt-3 space-y-2">
                <p
                  className={`flex items-center gap-2 text-xs ${
                    newPassword.length >= 8
                      ? "text-green-400"
                      : "text-[#85858A]"
                  }`}
                >
                  <FiCheckCircle size={14} />
                  At least 8 characters
                </p>

                {confirmPassword && (
                  <p
                    className={`flex items-center gap-2 text-xs ${
                      newPassword === confirmPassword
                        ? "text-green-400"
                        : "text-red-400"
                    }`}
                  >
                    <FiCheckCircle size={14} />
                    {newPassword === confirmPassword
                      ? "Passwords match"
                      : "Passwords do not match"}
                  </p>
                )}
              </div>
            </section>

            {error && (
              <div
                role="alert"
                className="mt-4 w-full break-words rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-3 text-[13px] leading-5 text-red-300 sm:px-4 sm:text-sm"
              >
                {error}
              </div>
            )}

            <div className={footerClass}>
              <button
                type="submit"
                disabled={loading}
                className={primaryButtonClass}
              >
                {loading ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
