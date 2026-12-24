import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldAlert,
  User
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { extractErrorMessage } from "../api/axios.js";

const RegisterPage = () => {
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [accountType, setAccountType] = useState("engineer");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    if (!form.name.trim()) return "Name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return "Please enter a valid email address.";
    }
    if (
      form.password.length < 8 ||
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(form.password)
    ) {
      return "Password must be at least 8 characters and include uppercase, lowercase, and a number.";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      await register(
        {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password
        },
        accountType === "team_head"
      );
      setSuccessMsg("Account created! Signing you in...");
      await login({
        email: form.email.trim(),
        password: form.password
      });
      navigate("/", { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Registration failed."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111114] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.06] bg-[#19191F] p-8 shadow-2xl">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3B5BFF] text-white">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#F5F5F7]">
              IncidentHub
            </h1>
            <p className="text-xs text-[#A3A3AD]">Engineer Onboarding</p>
          </div>
        </div>

        <h2 className="text-2xl font-semibold text-[#F5F5F7]">
          Create your account
        </h2>
        <p className="mt-1 text-sm text-[#A3A3AD]">
          Register as an engineer to report and investigate incidents.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-sm text-[#F43F8E]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-4 py-3 text-sm text-[#22C55E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#A3A3AD]">
              Account role
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.08] bg-[#202027] p-1">
              <button
                type="button"
                onClick={() => setAccountType("engineer")}
                className={`rounded-lg py-1.5 text-xs font-medium transition ${
                  accountType === "engineer"
                    ? "bg-[#3B5BFF] text-white"
                    : "text-[#A3A3AD] hover:text-[#F5F5F7]"
                }`}
              >
                Team Member
              </button>
              <button
                type="button"
                onClick={() => setAccountType("team_head")}
                className={`rounded-lg py-1.5 text-xs font-medium transition ${
                  accountType === "team_head"
                    ? "bg-[#3B5BFF] text-white"
                    : "text-[#A3A3AD] hover:text-[#F5F5F7]"
                }`}
              >
                Team Head
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-name"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Full name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A3A3AD]" />
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Alex Rivera"
                className="w-full rounded-xl border border-white/[0.08] bg-[#202027] py-2.5 pr-4 pl-10 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] transition focus:border-[#3B5BFF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Work email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A3A3AD]" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="alex@incidenthub.com"
                className="w-full rounded-xl border border-white/[0.08] bg-[#202027] py-2.5 pr-4 pl-10 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] transition focus:border-[#3B5BFF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A3A3AD]" />
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 8 chars, A-Z, a-z, 0-9"
                className="w-full rounded-xl border border-white/[0.08] bg-[#202027] py-2.5 pr-10 pl-10 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] transition focus:border-[#3B5BFF] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#A3A3AD] transition hover:text-[#F5F5F7]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#2F4CE6] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Creating account..." : "Create account"}
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#A3A3AD]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-[#3B5BFF] hover:text-[#6680FF]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
