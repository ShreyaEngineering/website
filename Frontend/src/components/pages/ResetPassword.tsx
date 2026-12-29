
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { resetPasswordApi } from "../../../api/authApi";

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
    <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C] px-4 py-10">
      <div className="w-full max-w-md border border-[#232326] bg-[#141416]">
        <div className="h-[3px] w-full bg-[#F4B400]" />

        <form onSubmit={handleSubmit} className="p-6 sm:p-8">
          <h1 className="font-mono text-xl font-semibold uppercase tracking-widest text-[#EDEDED]">
            Reset password
          </h1>

          <p className="mt-2 text-sm text-[#8A8A8E]">
            Create a new password for your admin account.
          </p>

          <label className="mt-6 mb-2 block font-mono text-xs uppercase tracking-widest text-[#9A9A9E]">
            New password
          </label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-[#3A3A3D] bg-[#0B0B0C] px-4 py-3 text-sm text-[#EDEDED] outline-none focus:border-[#F4B400]"
          />

          <label className="mt-5 mb-2 block font-mono text-xs uppercase tracking-widest text-[#9A9A9E]">
            Confirm new password
          </label>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full border border-[#3A3A3D] bg-[#0B0B0C] px-4 py-3 text-sm text-[#EDEDED] outline-none focus:border-[#F4B400]"
          />

          {error && (
            <p className="mt-4 border border-[#D9483A]/40 bg-[#D9483A]/10 p-3 text-sm text-[#E8695D]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !token}
            className="mt-6 w-full bg-[#F4B400] py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#0B0B0C] disabled:opacity-50"
          >
            {loading ? "Updating..." : "Update password"}
          </button>

          <Link
            to="/login"
            className="mt-6 block text-center font-mono text-xs text-[#F4B400] hover:text-[#EDEDED]"
          >
            Back to login
          </Link>
        </form>
      </div>
    </div>
  );
}
