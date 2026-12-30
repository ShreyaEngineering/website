import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { FiEye, FiEyeOff, FiCheckCircle } from "react-icons/fi";

import { changePasswordApi } from "../../../api/authApi";
import { useAuth } from "../../context/AuthContext";

// text-base on phones stops iOS zooming into inputs
const inputClass =
  "w-full h-12 rounded-xl border border-[#2a2a2d] bg-[#161618] pl-4 pr-12 text-base md:text-sm text-[#EDEDED] outline-none transition-colors placeholder:text-[#626267] focus:border-[#F4B400] disabled:cursor-not-allowed disabled:opacity-60";

const primaryButtonClass =
  "h-12 w-full rounded-xl bg-[#F4B400] text-sm font-bold text-[#0B0B0C] transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50";

// Holds the main button above the bottom tabs on phones
const footerClass =
  "sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-auto bg-[#0B0B0C] py-3 md:static md:mt-4";

export default function ChangePassword() {
  const navigate = useNavigate();
  const { checkAuth } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please fill in all three password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("New password must be different from current password.");
      return;
    }

    try {
      setLoading(true);

      await changePasswordApi(currentPassword, newPassword);

      // Backend invalidates existing sessions after password change.
      setSuccess(true);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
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
    minLength?: number
  ) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-[#9A9A9E]">
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          minLength={minLength}
          required
          disabled={loading || success}
          className={inputClass}
        />

        <button
          type="button"
          onClick={toggleVisibility}
          disabled={loading || success}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-0 top-0 flex h-full items-center px-4 text-[#85858A] hover:text-[#F4B400]"
        >
          {visible ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100dvh-7.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col bg-[#0B0B0C] px-4 pt-4 md:min-h-screen md:px-6 md:pt-6">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col md:flex-none">
        {/* Phones already show the title in the top bar */}
        <h1 className="mb-6 hidden text-2xl font-semibold text-[#EDEDED] md:block">
          Change Password
        </h1>

        {success ? (
          <div className="flex flex-1 flex-col">
            <div className="py-8 text-center">
              <FiCheckCircle size={48} className="mx-auto text-green-400" />

              <h2 className="mt-4 text-xl font-semibold text-[#EDEDED]">
                Password updated
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-[#A0A0A5]">
                Your previous login session has been invalidated. Please log in
                again using your new password.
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
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
            <div className="space-y-4">
              {renderPasswordInput(
                "currentPassword",
                "Current password",
                currentPassword,
                setCurrentPassword,
                showCurrentPassword,
                () => setShowCurrentPassword((prev) => !prev),
                "current-password"
              )}

              {renderPasswordInput(
                "newPassword",
                "New password",
                newPassword,
                setNewPassword,
                showNewPassword,
                () => setShowNewPassword((prev) => !prev),
                "new-password",
                8
              )}

              {renderPasswordInput(
                "confirmPassword",
                "Confirm new password",
                confirmPassword,
                setConfirmPassword,
                showConfirmPassword,
                () => setShowConfirmPassword((prev) => !prev),
                "new-password",
                8
              )}
            </div>

            {/* Password requirement */}
            <div className="mt-3 space-y-1 px-1 text-xs">
              <p
                className={
                  !newPassword
                    ? "text-[#77777D]"
                    : newPassword.length >= 8
                      ? "text-green-400"
                      : "text-[#E8695D]"
                }
              >
                {newPassword.length >= 8 ? "✓ " : ""}At least 8 characters
              </p>

              {confirmPassword && (
                <p
                  className={
                    newPassword === confirmPassword
                      ? "text-green-400"
                      : "text-[#E8695D]"
                  }
                >
                  {newPassword === confirmPassword
                    ? "✓ Passwords match"
                    : "Passwords do not match"}
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#D9483A]/40 bg-[#D9483A]/10 p-3 text-sm text-[#E8695D]"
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
    </div>
  );
}
