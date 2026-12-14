"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Flame, User, AtSign, Mail, Lock, Loader2, ArrowLeft } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, email, password }),
      });
      const json = await res.json();

      if (!json.success) {
        setError(json.error || "Gagal mendaftar.");
        return;
      }

      // Langsung login otomatis setelah daftar berhasil
      await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      router.push("/profile");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-4 py-12">
      <Link
        href="/"
        className="absolute left-4 top-4 sm:left-8 sm:top-8 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-300 hover:border-violet-500"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Beranda
      </Link>

      <div className="w-full max-w-md space-y-6 rounded-3xl border border-white/10 bg-[#18181B] p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 shadow-[0_0_20px_rgba(124,58,237,0.5)]">
            <Flame className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-xl font-extrabold text-white">
            Buat Akun Kultivator
          </h1>
          <p className="text-xs text-zinc-400">
            Gratis 1 Border Avatar eksklusif langsung setelah akun dibuat!
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-center text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-3.5">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Tampilan (Display Name)"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="relative">
            <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))}
              placeholder="Username (huruf, angka, _)"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min. 6 karakter)"
              className="w-full rounded-xl border border-white/10 bg-[#09090B] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.4)] hover:bg-violet-500 disabled:opacity-50 transition"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Daftar & Klaim Border Gratis
          </button>
        </form>

        <p className="text-center text-xs text-zinc-400">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-bold text-violet-400 hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}