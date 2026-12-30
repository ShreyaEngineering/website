import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { resetPasswordApi } from "../../../api/authApi";

// text-base stops iOS zooming into inputs
const inputClass =
  "w-full h-12 rounded-xl border border-[#2a2a2d] bg-[#161618] px-4 text-base text-[#EDEDED] outline-none transition-colors focus:border-[#F4B400]";
const labelClass = "mb-1.5 block text-sm text-[#9A9A9E]";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Password reset token is missing.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      await resetPasswordApi(token, password);
      navigate("/login", { replace: true });
    } catch (err: unknown) {
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Invalid or expired reset link."
          : "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    // Phones: full screen, covering the public navbar. Desktop: centered card.
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#0B0B0C] md:static md:z-auto md:flex md:min-h-screen md:items-start md:justify-center md:px-4 md:pt-24 md:pb-10">
      <div className="flex min-h-full w-full flex-col md:block md:min-h-0 md:max-w-md md:overflow-hidden md:rounded-2xl md:border md:border-[#232326] md:bg-[#101012]">
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col px-5 pt-[calc(0.25rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-8"
        >
          <Link
            to="/login"
            className="-ml-2 flex h-11 items-center self-start px-2 text-sm font-medium text-[#F4B400]"
          >
            ‹ Back to login
          </Link>

          <span className="mt-2 flex h-14 w-14 items-center justify-center border-2 border-[#F4B400] font-mono text-sm font-bold text-[#F4B400]">
            SEW
          </span>

          <h1 className="mt-4 text-2xl font-semibold text-[#EDEDED]">
            Reset password
          </h1>

          <p className="mt-2 text-sm text-[#8A8A8E]">
            Create a new password for your admin account.
          </p>

          <label className={`mt-6 ${labelClass}`}>New password</label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />

          <label className={`mt-4 ${labelClass}`}>Confirm new password</label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={inputClass}
          />

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-[#D9483A]/40 bg-[#D9483A]/10 p-3 text-sm text-[#E8695D]"
            >
              {error}
            </p>
          )}

          {/* Sits at the bottom of the screen on phones, within thumb reach */}
          <div className="mt-auto pt-6 md:mt-0">
            <button
              type="submit"
              disabled={loading || !token}
              className="h-12 w-full rounded-xl bg-[#F4B400] text-sm font-bold text-[#0B0B0C] transition-transform active:scale-95 disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
