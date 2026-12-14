"use client";

import React from "react";
import {
  Reply,
  Pencil,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Pin,
  CornerUpLeft,
} from "lucide-react";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { UserBadge } from "@/components/profile/UserBadge";

export interface ChatMessageItem {
  id: string;
  channelId: string;
  content: string | null;
  imageUrl: string | null;
  isEdited: boolean;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    username: string | null;
    image: string | null;
    role: "USER" | "ADMIN";
    activeBorder: string;
  };
  replyTo: {
    id: string;
    content: string | null;
    imageUrl: string | null;
    isDeleted: boolean;
    user: {
      name: string | null;
      username: string | null;
    };
  } | null;
  reactions: {
    userId: string;
    type: "LIKE" | "DISLIKE";
  }[];
}

interface ChatBubbleProps {
  message: ChatMessageItem;
  currentUserId?: string;
  currentUsername?: string | null;
  isCurrentUserAdmin: boolean;
  onReply: (msg: ChatMessageItem) => void;
  onEdit: (msg: ChatMessageItem) => void;
  onDelete: (messageId: string) => void;
  onPin: (messageId: string, nextPinned: boolean) => void;
  onReact: (messageId: string, type: "LIKE" | "DISLIKE") => void;
  onPreviewImage: (imageUrl: string) => void;
  onJumpToMessage: (messageId: string) => void;
}

function renderFormattedContent(text: string) {
  const parts = text.split(/(@[a-zA-Z0-9_]{3,20})/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z0-9_]{3,20}$/.test(part)) {
      return (
        <span
          key={idx}
          className="rounded bg-violet-500/20 px-1 py-0.5 font-bold text-violet-300"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function ChatBubble({
  message,
  currentUserId,
  currentUsername,
  isCurrentUserAdmin,
  onReply,
  onEdit,
  onDelete,
  onPin,
  onReact,
  onPreviewImage,
  onJumpToMessage,
}: ChatBubbleProps) {
  const isOwner = currentUserId === message.user.id;
  const canDelete = isOwner || isCurrentUserAdmin;

  const isMentionedMe =
    !!currentUsername &&
    !!message.content &&
    new RegExp(`@${currentUsername}\\b`, "i").test(message.content);

  const likesCount = message.reactions.filter((r) => r.type === "LIKE").length;
  const dislikesCount = message.reactions.filter((r) => r.type === "DISLIKE").length;
  const myReaction = message.reactions.find((r) => r.userId === currentUserId)?.type;

  const timeString = new Date(message.createdAt).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (message.isDeleted) {
    return (
      <div
        id={`msg-${message.id}`}
        className="flex items-center gap-3 px-3 py-2 text-xs italic text-zinc-600"
      >
        <span>Pesan ini telah dihapus.</span>
      </div>
    );
  }

  return (
    <div
      id={`msg-${message.id}`}
      className={`group relative rounded-2xl border p-3.5 transition-colors ${
        message.isPinned
          ? "border-violet-500/40 bg-violet-950/20"
          : isMentionedMe
          ? "border-amber-500/40 bg-amber-500/[0.06]"
          : "border-white/[0.05] bg-[#18181B]/80 hover:border-white/10"
      }`}
    >
      {/* Kutipan Reply */}
      {message.replyTo && (
        <button
          type="button"
          onClick={() => onJumpToMessage(message.replyTo!.id)}
          className="mb-2 flex w-full items-center gap-1.5 rounded-lg bg-black/40 px-2.5 py-1 text-left text-[11px] text-zinc-400 hover:text-violet-300 transition"
        >
          <CornerUpLeft className="h-3 w-3 shrink-0 text-violet-400" />
          <span className="font-bold text-zinc-300 shrink-0">
            @{message.replyTo.user.name || message.replyTo.user.username}:
          </span>
          <span className="truncate">
            {message.replyTo.isDeleted
              ? "Pesan dihapus"
              : message.replyTo.content || "[Lampiran Gambar]"}
          </span>
        </button>
      )}

      <div className="flex items-start gap-3">
        <UserAvatar
          src={message.user.image}
          name={message.user.name}
          borderId={message.user.activeBorder}
          size="md"
        />

        <div className="flex-1 min-w-0">
          {/* Header Nama + Badge + Waktu */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-xs sm:text-sm font-bold ${
                  message.user.role === "ADMIN" ? "text-violet-300" : "text-zinc-100"
                }`}
              >
                {message.user.name || message.user.username}
              </span>
              {message.user.username && (
                <span className="text-[10px] text-zinc-500">
                  @{message.user.username}
                </span>
              )}
              <UserBadge role={message.user.role} />
              <span className="text-[10px] text-zinc-500">{timeString}</span>
              {message.isPinned && (
                <span className="inline-flex items-center gap-1 rounded bg-violet-600/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">
                  <Pin className="h-2.5 w-2.5" /> Disematkan
                </span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1">
              {currentUserId && (
                <button
                  type="button"
                  onClick={() => onReply(message)}
                  title="Balas pesan"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
                >
                  <Reply className="h-3.5 w-3.5" />
                </button>
              )}

              {isOwner && message.content && (
                <button
                  type="button"
                  onClick={() => onEdit(message)}
                  title="Edit pesan"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-amber-300 transition"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}

              {isCurrentUserAdmin && (
                <button
                  type="button"
                  onClick={() => onPin(message.id, !message.isPinned)}
                  title={message.isPinned ? "Lepas Pin" : "Sematkan di Atas"}
                  className={`rounded-lg p-1.5 transition ${
                    message.isPinned
                      ? "text-violet-400 bg-violet-600/20"
                      : "text-zinc-400 hover:bg-white/10 hover:text-violet-300"
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
              )}

              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(message.id)}
                  title="Hapus pesan"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-400 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Isi Teks Pesan + Highlight @username */}
          {message.content && (
            <p className="mt-1 whitespace-pre-wrap break-words text-xs sm:text-sm leading-relaxed text-zinc-200">
              {renderFormattedContent(message.content)}
              {message.isEdited && (
                <span className="ml-1.5 text-[10px] italic text-zinc-500">
                  (diedit)
                </span>
              )}
            </p>
          )}

          {/* Lampiran Gambar */}
          {message.imageUrl && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => onPreviewImage(message.imageUrl!)}
                className="overflow-hidden rounded-xl border border-white/10 bg-black/40 hover:border-violet-500/50 transition"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={message.imageUrl}
                  alt="Lampiran chat"
                  className="max-h-64 w-auto object-contain"
                />
              </button>
            </div>
          )}

          {/* Tombol Like & Dislike */}
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              disabled={!currentUserId}
              onClick={() => onReact(message.id, "LIKE")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition ${
                myReaction === "LIKE"
                  ? "bg-violet-600/25 border-violet-500/50 text-violet-300"
                  : "bg-black/40 border-white/[0.06] text-zinc-400 hover:text-zinc-200 disabled:opacity-60"
              }`}
            >
              <ThumbsUp className="h-3 w-3" />
              <span>{likesCount}</span>
            </button>

            <button
              type="button"
              disabled={!currentUserId}
              onClick={() => onReact(message.id, "DISLIKE")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition ${
                myReaction === "DISLIKE"
                  ? "bg-rose-600/20 border-rose-500/50 text-rose-300"
                  : "bg-black/40 border-white/[0.06] text-zinc-400 hover:text-zinc-200 disabled:opacity-60"
              }`}
            >
              <ThumbsDown className="h-3 w-3" />
              <span>{dislikesCount}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}