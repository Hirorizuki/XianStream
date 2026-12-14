"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Flame, Mail, Lock, Loader2, ArrowLeft } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        setError("Email atau password salah, atau akun sedang dibatasi.");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md space-y-6 rounded-3xl border border-white/10 bg-[#18181B] p-6 sm:p-8 shadow-2xl">
      <div className="flex flex-col items-center text-center space-y-2">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-[0_0_20px_rgba(124,58,237,0.5)]">
          <Flame className="h-6 w-6 text-white" />
        </div>
        <h1 className="text-xl font-extrabold text-white">
          Masuk ke XianStream
        </h1>
        <p className="text-xs text-zinc-400">
          Buka kunci komentar, gabung chat komunitas, & kustomisasi border profil.
        </p>
      </div>

      {/* Tombol Continue with Google */}
      <button
        type="button"
        onClick={() => signIn("google", { callbackUrl })}
        className="flex w-full items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white px-4 py-3 text-sm font-bold text-zinc-900 hover:bg-zinc-200 transition"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        Continue with Google
      </button>

      <div className="relative flex items-center justify-center">
        <div className="w-full border-t border-white/10" />
        <span className="bg-[#18181B] px-3 text-[11px] uppercase tracking-wider text-zinc-500">
          atau email
        </span>
        <div className="w-full border-t border-white/10" />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-center text-xs text-rose-300">
          {error}
        </div>
      )}

      <form onSubmit={handleCredentialsLogin} className="space-y-3.5">
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Alamat Email"
            className="w-full rounded-xl border border-white/10 bg-[#09090B] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-xl border border-white/10 bg-[#09090B] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.4)] hover:bg-violet-500 disabled:opacity-50 transition"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Masuk
        </button>
      </form>

      <p className="text-center text-xs text-zinc-400">
        Belum punya akun?{" "}
        <Link href="/register" className="font-bold text-violet-400 hover:underline">
          Daftar Sekarang
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-4 py-12">
      <Link
        href="/"
        className="absolute left-4 top-4 sm:left-8 sm:top-8 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-300 hover:border-violet-500"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Beranda
      </Link>
      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin text-violet-500" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}