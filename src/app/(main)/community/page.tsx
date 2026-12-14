"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Hash,
  Megaphone,
  Lock,
  Unlock,
  Send,
  ImagePlus,
  X,
  Pin,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import { ChatBubble, ChatMessageItem } from "@/components/community/ChatBubble";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { UserBadge } from "@/components/profile/UserBadge";
import { compressChatImage } from "@/lib/image-compress";

interface ChannelItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  adminOnly: boolean;
  isLocked: boolean;
}

interface MentionUserItem {
  id: string;
  name: string | null;
  username: string | null;
  image: string | null;
  role: "USER" | "ADMIN";
  activeBorder: string;
}

function CommunityContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const isAdmin = session?.user?.role === "ADMIN";

  const queryChannelId = searchParams.get("channel");
  const queryMessageId = searchParams.get("msg");

  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string>("");
  const [isCommunityLocked, setIsCommunityLocked] = useState(false);
  const [allowImages, setAllowImages] = useState(true);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [pinnedMessage, setPinnedMessage] = useState<ChatMessageItem | null>(null);
  const [loadingChat, setLoadingChat] = useState(true);

  // State Input, Reply, Edit, Gambar, & Mention @username
  const [text, setText] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessageItem | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessageItem | null>(null);
  const [sending, setSending] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionResults, setMentionResults] = useState<MentionUserItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const jumpedRef = useRef<string | null>(null);

  const activeChannel = channels.find((c) => c.id === activeChannelId);

  const loadChannels = useCallback(async () => {
    const res = await fetch("/api/community/channels");
    const json = await res.json();
    if (json.success) {
      setChannels(json.channels);
      setIsCommunityLocked(json.isCommunityLocked);
      setAllowImages(json.allowImages);
      setActiveChannelId((prev) => queryChannelId || prev || json.channels[0]?.id || "");
    }
  }, [queryChannelId]);

  const handleJumpToMessage = useCallback((messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-violet-500");
      setTimeout(() => el.classList.remove("ring-2", "ring-violet-500"), 1800);
    }
  }, []);

  const loadMessages = useCallback(
    async (chId: string, silent = false) => {
      if (!chId) return;
      if (!silent) setLoadingChat(true);
      try {
        const res = await fetch(`/api/community/messages?channelId=${encodeURIComponent(chId)}`);
        const json = await res.json();
        if (json.success) {
          setMessages(json.messages);
          setPinnedMessage(json.pinnedMessage);

          // Lompat otomatis ke pesan jika datang dari klik notifikasi
          if (queryMessageId && jumpedRef.current !== queryMessageId) {
            jumpedRef.current = queryMessageId;
            setTimeout(() => handleJumpToMessage(queryMessageId), 250);
          }
        }
      } finally {
        if (!silent) setLoadingChat(false);
      }
    },
    [queryMessageId, handleJumpToMessage]
  );

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  useEffect(() => {
    if (queryChannelId) {
      setActiveChannelId(queryChannelId);
    }
  }, [queryChannelId]);

  useEffect(() => {
    if (!activeChannelId) return;
    loadMessages(activeChannelId);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadMessages(activeChannelId, true);
      }
    }, 3500);

    return () => clearInterval(interval);
  }, [activeChannelId, loadMessages]);

  // Deteksi ketikan @username untuk popup mention ala WhatsApp
  const handleTextChange = async (val: string) => {
    setText(val);
    const match = val.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (match) {
      const q = match[1];
      setMentionQuery(q);
      try {
        const res = await fetch(`/api/users/mention?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        if (json.success) setMentionResults(json.data);
      } catch {
        setMentionResults([]);
      }
    } else {
      setMentionQuery(null);
      setMentionResults([]);
    }
  };

  const handlePickMention = (username: string) => {
    setText((prev) =>
      prev.replace(
        /(?:^|\s)@[a-zA-Z0-9_]*$/,
        (m) => `${m.startsWith(" ") ? " " : ""}@${username} `
      )
    );
    setMentionQuery(null);
    setMentionResults([]);
  };

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressChatImage(file, 1080);
      setSelectedImage(compressed);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal memproses gambar.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user || sending) return;

    if (editingMsg) {
      if (!text.trim()) return;
      setSending(true);
      try {
        const res = await fetch("/api/community/messages", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messageId: editingMsg.id,
            content: text.trim(),
          }),
        });
        const json = await res.json();
        if (json.success) {
          setMessages((prev) =>
            prev.map((m) => (m.id === json.message.id ? json.message : m))
          );
          setEditingMsg(null);
          setText("");
          setMentionQuery(null);
        }
      } finally {
        setSending(false);
      }
      return;
    }

    if (!text.trim() && !selectedImage) return;
    setSending(true);
    try {
      const res = await fetch("/api/community/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelId: activeChannelId,
          content: text.trim() || undefined,
          imageUrl: selectedImage || undefined,
          replyToId: replyingTo?.id || null,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setMessages((prev) => [...prev, json.message]);
        setText("");
        setSelectedImage(null);
        setReplyingTo(null);
        setMentionQuery(null);
        setTimeout(() => {
          bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 100);
      } else {
        alert(json.error || "Gagal mengirim pesan.");
      }
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId: string, type: "LIKE" | "DISLIKE") => {
    if (!session?.user) return;
    const res = await fetch("/api/community/react", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, type }),
    });
    const json = await res.json();
    if (json.success) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions: json.reactions } : m))
      );
    }
  };

  const handleDelete = async (messageId: string) => {
    const res = await fetch(`/api/community/messages?id=${encodeURIComponent(messageId)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (json.success) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, isDeleted: true, isPinned: false, content: null, imageUrl: null }
            : m
        )
      );
      if (pinnedMessage?.id === messageId) setPinnedMessage(null);
    }
  };

  const handlePin = async (messageId: string, nextPinned: boolean) => {
    const res = await fetch("/api/community/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, isPinned: nextPinned }),
    });
    const json = await res.json();
    if (json.success) {
      loadMessages(activeChannelId, true);
    }
  };

  const handleToggleCommunityLock = async () => {
    const nextState = !isCommunityLocked;
    const res = await fetch("/api/community/channels", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCommunityLocked: nextState }),
    });
    const json = await res.json();
    if (json.success) {
      setIsCommunityLocked(nextState);
    }
  };

  const isBlockedForUser =
    !isAdmin &&
    (isCommunityLocked || activeChannel?.isLocked || activeChannel?.adminOnly);

  return (
    <div className="mx-auto flex h-[calc(100vh-8.5rem)] md:h-[calc(100vh-4.5rem)] max-w-5xl flex-col px-3 py-3 sm:px-6">
      {/* Header Komunitas & Kontrol Cepat Admin */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
            Aula Komunitas XianStream
            {isCommunityLocked && (
              <span className="rounded-full bg-rose-500/20 border border-rose-500/40 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
                DITUTUP ADMIN
              </span>
            )}
          </h1>
          {activeChannel?.description && (
            <p className="text-[11px] text-zinc-400">{activeChannel.description}</p>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={handleToggleCommunityLock}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              isCommunityLocked
                ? "bg-emerald-600 text-white hover:bg-emerald-500"
                : "bg-rose-600/20 border border-rose-500/40 text-rose-300 hover:bg-rose-600/30"
            }`}
          >
            {isCommunityLocked ? (
              <>
                <Unlock className="h-3.5 w-3.5" /> Buka Komunitas
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" /> Tutup Komunitas
              </>
            )}
          </button>
        )}
      </div>

      {/* Daftar Channel Discord-Style */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 border-b border-white/[0.06]">
        {channels.map((ch) => {
          const active = ch.id === activeChannelId;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setActiveChannelId(ch.id);
                setReplyingTo(null);
                setEditingMsg(null);
                setMentionQuery(null);
              }}
              className={`inline-flex items-center gap-1.5 shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? "bg-violet-600 text-white shadow-[0_0_15px_rgba(124,58,237,0.4)]"
                  : "bg-[#18181B] text-zinc-400 border border-white/10 hover:text-white"
              }`}
            >
              {ch.adminOnly ? (
                <Megaphone className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <Hash className="h-3.5 w-3.5" />
              )}
              <span>{ch.name}</span>
              {ch.adminOnly && (
                <span
                  className={`ml-1 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                    active
                      ? "bg-black/30 text-amber-200"
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                  }`}
                >
                  KHUSUS ADMIN
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Banner Pinned Message */}
      {pinnedMessage && (
        <button
          type="button"
          onClick={() => handleJumpToMessage(pinnedMessage.id)}
          className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-violet-500/30 bg-violet-950/30 px-3.5 py-2 text-left text-xs text-violet-200 hover:bg-violet-950/50 transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Pin className="h-3.5 w-3.5 shrink-0 text-violet-400" />
            <span className="font-bold shrink-0">Info Disematkan:</span>
            <span className="truncate text-zinc-300">
              {pinnedMessage.content || "[Pengumuman Gambar]"}
            </span>
          </div>
          <span className="text-[10px] font-semibold text-violet-400 shrink-0">
            Lihat
          </span>
        </button>
      )}

      {/* Area Feed Pesan Chat */}
      <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
        {loadingChat ? (
          <div className="flex h-full items-center justify-center text-zinc-500">
            <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
          </div>
        ) : messages.length > 0 ? (
          messages.map((msg) => (
            <ChatBubble
              key={msg.id}
              message={msg}
              currentUserId={session?.user?.id}
              currentUsername={session?.user?.username}
              isCurrentUserAdmin={isAdmin}
              onReply={(target) => {
                setEditingMsg(null);
                setReplyingTo(target);
              }}
              onEdit={(target) => {
                setReplyingTo(null);
                setEditingMsg(target);
                setText(target.content || "");
              }}
              onDelete={handleDelete}
              onPin={handlePin}
              onReact={handleReact}
              onPreviewImage={(url) => setPreviewImageUrl(url)}
              onJumpToMessage={handleJumpToMessage}
            />
          ))
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-zinc-500">
            <p>Belum ada percakapan di #{activeChannel?.name}.</p>
            <p className="mt-1">Mulai sapa para kultivator lainnya!</p>
          </div>
        )}
        <div ref={bottomAnchorRef} />
      </div>

      {/* Area Input Bawah */}
      <div className="relative pt-2">
        {!session?.user ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-500/30 bg-[#18181B] px-4 py-3 select-none">
            <div className="flex items-center gap-2.5 text-xs text-zinc-300">
              <Lock className="h-4 w-4 text-violet-400 shrink-0" />
              <span>Chat dikunci. Login terlebih dahulu untuk ikut mengobrol.</span>
            </div>
            <Link
              href="/login?callbackUrl=/community"
              className="shrink-0 rounded-full bg-violet-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-violet-500 transition"
            >
              Login
            </Link>
          </div>
        ) : isBlockedForUser ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/25 bg-[#18181B] px-4 py-3.5 text-xs font-semibold text-amber-300 select-none">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              {isCommunityLocked
                ? "Ruang komunitas sedang ditutup sementara oleh Admin."
                : "Channel ini bertanda KHUSUS ADMIN. Hanya Admin yang dapat mengirim pesan."}
            </span>
          </div>
        ) : (
          <div className="relative rounded-2xl border border-white/10 bg-[#18181B] p-2.5 space-y-2">
            {/* Popup Autocomplete Tag @username ala WhatsApp */}
            {mentionQuery !== null && mentionResults.length > 0 && (
              <div className="absolute bottom-full left-0 right-0 mb-2 z-30 rounded-2xl border border-white/15 bg-[#18181B] p-1.5 shadow-2xl">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Tag Kultivator
                </p>
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {mentionResults.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => u.username && handlePickMention(u.username)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left hover:bg-violet-600/20 transition"
                    >
                      <UserAvatar
                        src={u.image}
                        name={u.name}
                        borderId={u.activeBorder}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-white">
                            {u.name || u.username}
                          </span>
                          <UserBadge role={u.role} />
                        </div>
                        <span className="text-[11px] text-violet-400">
                          @{u.username}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Banner Status Reply atau Edit */}
            {(replyingTo || editingMsg) && (
              <div className="flex items-center justify-between rounded-xl bg-black/50 px-3 py-1.5 text-xs">
                <span className="truncate text-violet-300">
                  {editingMsg
                    ? "Mengedit pesan..."
                    : `Membalas @${replyingTo?.user.name || replyingTo?.user.username}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(null);
                    setEditingMsg(null);
                    setText("");
                  }}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Pratinjau Gambar Sebelum Dikirim */}
            {selectedImage && (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedImage}
                  alt="Preview"
                  className="h-20 w-auto rounded-xl border border-white/15 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedImage(null)}
                  className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              {!editingMsg && (isAdmin || allowImages) && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSelectImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Kirim Gambar"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#09090B] border border-white/10 text-zinc-300 hover:border-violet-500 hover:text-violet-400 transition"
                  >
                    <ImagePlus className="h-4 w-4" />
                  </button>
                </>
              )}

              <input
                type="text"
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                placeholder={`Kirim pesan ke #${activeChannel?.name || "komunitas"} (ketik @ untuk tag)...`}
                className="flex-1 rounded-xl border border-white/10 bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
              />

              <button
                type="submit"
                disabled={sending || (!text.trim() && !selectedImage)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-40 transition"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Modal Lightbox Preview Gambar Fullscreen */}
      {previewImageUrl && (
        <div
          onClick={() => setPreviewImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setPreviewImageUrl(null)}
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImageUrl}
            alt="Fullscreen preview"
            className="max-h-[88vh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
        </div>
      }
    >
      <CommunityContent />
    </Suspense>
  );
}