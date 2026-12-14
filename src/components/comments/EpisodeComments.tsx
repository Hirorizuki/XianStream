"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { MessageSquare, Lock, Send, Trash2 } from "lucide-react";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { UserBadge } from "@/components/profile/UserBadge";

interface CommentItem {
  id: string;
  content: string;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    username: string | null;
    image: string | null;
    role: "USER" | "ADMIN";
    activeBorder: string;
  };
}

export function EpisodeComments({
  episodeId,
  callbackPath,
}: {
  episodeId: string;
  callbackPath: string;
}) {
  const { data: session } = useSession();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    const res = await fetch(`/api/comments?episodeId=${encodeURIComponent(episodeId)}`);
    const json = await res.json();
    if (json.success) setComments(json.data);
  }, [episodeId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user || !text.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ episodeId, content: text.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        setComments((prev) => [json.data, ...prev]);
        setText("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/comments?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (json.success) {
      setComments((prev) => prev.filter((c) => c.id !== id));
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#18181B] p-4 sm:p-6 space-y-5">
      <div className="flex items-center gap-2">
        <MessageSquare className="h-5 w-5 text-violet-400" />
        <h3 className="text-base font-bold text-white">
          Komentar Episode ({comments.length})
        </h3>
      </div>

      {/* Kotak Input: Terkunci rapat (tanpa input aktif) jika belum login */}
      {session?.user ? (
        <form onSubmit={handleSubmit} className="flex items-start gap-3">
          <UserAvatar
            src={session.user.image}
            name={session.user.name}
            borderId={session.user.activeBorder}
            size="md"
          />
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tulis pendapatmu tentang episode ini..."
              className="flex-1 rounded-xl border border-white/10 bg-[#09090B] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-50 transition"
            >
              <Send className="h-4 w-4" />
              Kirim
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-violet-500/25 bg-[#09090B] p-4 select-none">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
            <Lock className="h-4 w-4 text-violet-400 shrink-0" />
            <span>Komentar dikunci. Login terlebih dahulu untuk menulis komentar.</span>
          </div>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(callbackPath)}`}
            className="shrink-0 rounded-full bg-violet-600 px-5 py-2 text-xs font-bold text-white hover:bg-violet-500 transition"
          >
            Login Sekarang
          </Link>
        </div>
      )}

      {/* Daftar Komentar */}
      <div className="space-y-4 pt-2">
        {comments.length > 0 ? (
          comments.map((item) => {
            const canDelete =
              session?.user?.id === item.user.id || session?.user?.role === "ADMIN";
            return (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-[#09090B]/70 p-3.5"
              >
                <UserAvatar
                  src={item.user.image}
                  name={item.user.name}
                  borderId={item.user.activeBorder}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-zinc-100">
                        {item.user.name || item.user.username}
                      </span>
                      <UserBadge role={item.user.role} />
                      <span className="text-[10px] text-zinc-500">
                        {new Date(item.createdAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        title="Hapus Komentar"
                        className="text-zinc-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-zinc-300 break-words">
                    {item.content}
                  </p>
                </div>
              </div>
            );
          })
        ) : (
          <p className="text-center text-xs text-zinc-500 py-4">
            Belum ada komentar. Jadilah kultivator pertama yang berkomentar!
          </p>
        )}
      </div>
    </div>
  );
}