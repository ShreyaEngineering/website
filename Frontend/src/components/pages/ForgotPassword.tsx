
import { useState } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { forgotPasswordApi } from "../../../api/authApi";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await forgotPasswordApi(email);
      setMessage(
        response.data.message ||
          "If the account exists, password reset instructions have been sent."
      );
    } catch (err: unknown) {
      setError(
        isAxiosError(err)
          ? err.response?.data?.message || "Unable to send reset instructions."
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
            Forgot password
          </h1>

          <p className="mt-2 text-sm text-[#8A8A8E]">
            Enter your admin email address to receive a password reset link.
          </p>

          <label className="mt-6 mb-2 block font-mono text-xs uppercase tracking-widest text-[#9A9A9E]">
            Email address
          </label>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full border border-[#3A3A3D] bg-[#0B0B0C] px-4 py-3 text-sm text-[#EDEDED] outline-none focus:border-[#F4B400]"
          />

          {message && (
            <p className="mt-4 border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-400">
              {message}
            </p>
          )}

          {error && (
            <p className="mt-4 border border-[#D9483A]/40 bg-[#D9483A]/10 p-3 text-sm text-[#E8695D]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 w-full bg-[#F4B400] py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#0B0B0C] disabled:opacity-50"
          >
            {loading ? "Sending..." : "Send reset link"}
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
