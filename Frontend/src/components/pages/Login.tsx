
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { FiEye, FiEyeOff, FiLock, FiMail, FiArrowRight } from "react-icons/fi";

import { loginApi } from "../../../api/authApi";
import { useAuth } from "../../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { checkAuth } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      setError("");
      setLoading(true);

      await loginApi(email.trim(), password);
      await checkAuth();

      navigate("/invoice", { replace: true });
    } catch (error: unknown) {
      if (isAxiosError(error)) {
        setError(
          error.response?.data?.message ||
            "Invalid credentials. Please try again."
        );
      } else {
        setError("Unable to connect to the server. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#09090B] px-4 py-24 sm:px-6">

      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-20 h-72 w-72 rounded-full bg-[#F4B400]/5 blur-[100px]" />
        <div className="absolute -right-32 bottom-10 h-80 w-80 rounded-full bg-[#F4B400]/5 blur-[110px]" />

        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)",
            backgroundSize: "45px 45px",
          }}
        />
      </div>

      {/* Login Card */}
      <div className="relative z-10 w-full max-w-md">

        <div className="overflow-hidden rounded-xl border border-[#29292D] bg-[#141416] shadow-[0_25px_80px_rgba(0,0,0,0.55)]">

         

          <form onSubmit={handleSubmit} className="p-6 sm:p-9">

            {/* Header */}
            <div className="mb-9 text-center">

             

              <h1 className="mt-6 font-mono text-2xl font-bold uppercase tracking-[0.13em] text-[#EDEDED] sm:text-3xl">
                Admin Access
              </h1>


              <div className="mx-auto mt-5 flex w-fit items-center gap-2 rounded-full border border-[#D9483A]/20 bg-[#D9483A]/5 px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#D9483A]" />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-[#D98A83]">
                  Authorized Personnel Only
                </span>
              </div>
            </div>

            {/* Form Fields */}
            <div className="space-y-5">

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-[#B0B0B4]"
                >
                  Email Address
                </label>

                <div className="relative">
                  <FiMail
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#77777D]"
                  />

                  <input
                    id="email"
                    type="email"
                    required
                    placeholder="name@company.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    className="w-full rounded-lg border border-[#353539] bg-[#0C0C0E] py-3.5 pl-11 pr-4 text-sm text-[#EDEDED] outline-none transition-all placeholder:text-[#5D5D63] hover:border-[#55555A] focus:border-[#F4B400] focus:ring-2 focus:ring-[#F4B400]/10 disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-[#B0B0B4]"
                  >
                    Password
                  </label>
                </div>

                <div className="relative">
                  <FiLock
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#77777D]"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="w-full rounded-lg border border-[#353539] bg-[#0C0C0E] py-3.5 pl-11 pr-12 text-sm text-[#EDEDED] outline-none transition-all placeholder:text-[#5D5D63] hover:border-[#55555A] focus:border-[#F4B400] focus:ring-2 focus:ring-[#F4B400]/10 disabled:opacity-50"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    disabled={loading}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0 top-0 flex h-full items-center px-4 text-[#77777D] transition-colors hover:text-[#F4B400]"
                  >
                    {showPassword ? (
                      <FiEyeOff size={18} />
                    ) : (
                      <FiEye size={18} />
                    )}
                  </button>
                </div>

                <div className="mt-3 text-right">
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-[#F4B400] transition-colors hover:text-[#FFD45C]"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#D9483A]/30 bg-[#D9483A]/10 px-4 py-3 text-sm text-[#E8695D]"
                >
                  <span className="mt-0.5">!</span>
                  <p>{error}</p>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-3 rounded-lg bg-[#F4B400] py-3.5 font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#101010] shadow-[0_5px_20px_rgba(244,180,0,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFD04A] hover:shadow-[0_8px_25px_rgba(244,180,0,0.2)] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#101010]/30 border-t-[#101010]" />
                    Verifying Credentials...
                  </>
                ) : (
                  <>
                    Sign In to Dashboard
                    <FiArrowRight
                      size={17}
                      className="transition-transform duration-200 group-hover:translate-x-1"
                    />
                  </>
                )}
              </button>
            </div>

            {/* Security note */}
            <div className="mt-7 flex items-center justify-center gap-2 border-t border-[#29292D] pt-5">
              <FiLock size={12} className="text-[#77777D]" />
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#68686D]">
                Management Portal
              </p>
            </div>
          </form>
        </div>

        
      </div>
    </div>
  );
}
