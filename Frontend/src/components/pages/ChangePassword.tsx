import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  FiEye,
  FiEyeOff,
  FiLock,
  FiCheckCircle,
} from "react-icons/fi";

import { changePasswordApi } from "../../../api/authApi";
import { useAuth } from "../../context/AuthContext";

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

  const inputClass =
    "w-full border border-[#3A3A3D] bg-[#0B0B0C] py-3 pl-11 pr-12 text-sm text-[#EDEDED] outline-none transition-colors placeholder:text-[#626267] focus:border-[#F4B400] disabled:cursor-not-allowed disabled:opacity-60";

  const renderPasswordInput = (
    id: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    visible: boolean,
    toggleVisibility: () => void,
    placeholder: string,
    autoComplete: string,
    minLength?: number
  ) => (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block font-mono text-xs font-semibold uppercase tracking-[0.15em] text-[#B0B0B4]"
      >
        {label}
      </label>

      <div className="relative">
        <FiLock
          size={17}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#77777D]"
        />

        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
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
          className="absolute right-0 top-0 flex h-full items-center px-4 text-[#85858A] transition-colors hover:text-[#F4B400]"
        >
          {visible ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C] px-4 py-24 sm:px-6">
      <div className="w-full max-w-md overflow-hidden border border-[#29292D] bg-[#141416] shadow-2xl">
        {/* Top Hazard Stripe */}
        

        <div className="p-6 sm:p-8">
          {/* Page Heading */}
          <div className="mb-7">
            <div className="mb-4 flex h-11 w-11 items-center justify-center border border-[#F4B400]/40 bg-[#F4B400]/10 text-[#F4B400]">
              <FiLock size={21} />
            </div>

            <h1 className="font-mono text-xl font-bold uppercase tracking-[0.12em] text-[#EDEDED] sm:text-2xl">
              Change Password
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-[#89898E]">
              Update your admin account password.
            </p>
          </div>

          {success ? (
            /* Success Message */
            <div>
              <div className="border border-green-500/30 bg-green-500/10 p-5">
                <div className="flex items-center gap-3 text-green-400">
                  <FiCheckCircle size={22} />

                  <h2 className="font-mono text-sm font-bold uppercase tracking-wider">
                    Password Updated
                  </h2>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#C5C5C8]">
                  Your password has been changed successfully.
                  Your previous login session has been invalidated.
                  Please log in again using your new password.
                </p>
              </div>

              <button
                type="button"
                onClick={handleContinue}
                className="mt-6 w-full bg-[#F4B400] py-3 font-mono text-xs font-bold uppercase tracking-[0.15em] text-[#0B0B0C] transition-opacity hover:opacity-90"
              >
                Continue to Login
              </button>
            </div>
          ) : (
            /* Change Password Form */
            <form onSubmit={handleSubmit}>
              <div className="space-y-5">
                {/* Current Password */}
                {renderPasswordInput(
                  "currentPassword",
                  "Current Password",
                  currentPassword,
                  setCurrentPassword,
                  showCurrentPassword,
                  () => setShowCurrentPassword((prev) => !prev),
                  "Enter your current password",
                  "current-password"
                )}

                {/* New Password */}
                {renderPasswordInput(
                  "newPassword",
                  "New Password",
                  newPassword,
                  setNewPassword,
                  showNewPassword,
                  () => setShowNewPassword((prev) => !prev),
                  "Enter your new password",
                  "new-password",
                  8
                )}

                {/* Confirm New Password */}
                {renderPasswordInput(
                  "confirmPassword",
                  "Confirm New Password",
                  confirmPassword,
                  setConfirmPassword,
                  showConfirmPassword,
                  () => setShowConfirmPassword((prev) => !prev),
                  "Re-enter your new password",
                  "new-password",
                  8
                )}
              </div>

              {/* Password Requirement */}
              <div className="mt-5 border border-[#343438] bg-[#0F0F11] p-3">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A0A0A5]">
                  Password Requirement
                </p>

                <p className="mt-1.5 text-xs text-[#77777D]">
                  Your new password must contain at least 8 characters.
                </p>

                {newPassword && (
                  <p
                    className={`mt-2 text-xs ${
                      newPassword.length >= 8
                        ? "text-green-400"
                        : "text-[#E8695D]"
                    }`}
                  >
                    {newPassword.length >= 8
                      ? "✓ Minimum length satisfied"
                      : `${newPassword.length}/8 characters`}
                  </p>
                )}

                {confirmPassword && (
                  <p
                    className={`mt-1 text-xs ${
                      newPassword === confirmPassword
                        ? "text-green-400"
                        : "text-[#E8695D]"
                    }`}
                  >
                    {newPassword === confirmPassword
                      ? "✓ Passwords match"
                      : "Passwords do not match"}
                  </p>
                )}
              </div>

              {/* Error Message */}
              {error && (
                <div
                  role="alert"
                  className="mt-5 border border-[#D9483A]/40 bg-[#D9483A]/10 p-3 text-sm leading-relaxed text-[#E8695D]"
                >
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="mt-6 w-full bg-[#F4B400] py-3 font-mono text-xs font-bold uppercase tracking-[0.15em] text-[#0B0B0C] transition-all hover:-translate-y-0.5 hover:opacity-90 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Updating Password..." : "Update Password"}
              </button>

              {/* Cancel */}
              
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
