export interface AvatarBorderDef {
  id: string;
  name: string;
  tier: "FREE" | "MEMBER" | "ADMIN_EXCLUSIVE";
  description: string;
  ringClass: string;
  glowClass: string;
}

export const AVATAR_BORDERS: AvatarBorderDef[] = [
  {
    id: "qi-condensation",
    name: "Qi Condensation Aura",
    tier: "FREE",
    description: "Border bawaan gratis untuk semua kultivator yang telah membuat akun.",
    ringClass: "p-[2.5px] bg-gradient-to-tr from-violet-600 via-purple-400 to-indigo-600",
    glowClass: "shadow-[0_0_12px_rgba(139,92,246,0.45)]",
  },
  {
    id: "jade-spirit",
    name: "Jade Spirit Meridian",
    tier: "MEMBER",
    description: "Pancaran energi giok zamrud yang menenangkan jiwa.",
    ringClass: "p-[2.5px] bg-gradient-to-tr from-emerald-500 via-teal-300 to-cyan-500",
    glowClass: "shadow-[0_0_12px_rgba(16,185,129,0.45)]",
  },
  {
    id: "crimson-flame",
    name: "Crimson Lotus Flame",
    tier: "MEMBER",
    description: "Aura api teratai merah dari alam pemurnian inti.",
    ringClass: "p-[2.5px] bg-gradient-to-tr from-rose-600 via-orange-400 to-amber-500",
    glowClass: "shadow-[0_0_12px_rgba(244,63,94,0.5)]",
  },
  {
    id: "thunder-tribulation",
    name: "Nine Heavens Thunder",
    tier: "MEMBER",
    description: "Kilatan petir surgawi biru elektrik saat menembus batas alam.",
    ringClass: "p-[2.5px] bg-gradient-to-tr from-blue-600 via-sky-300 to-indigo-500",
    glowClass: "shadow-[0_0_14px_rgba(56,189,248,0.55)]",
  },
  {
    id: "heavenly-sovereign",
    name: "Supreme Heavenly Sovereign",
    tier: "ADMIN_EXCLUSIVE",
    description: "Border eksklusif khusus Penguasa Tertinggi XianStream (Admin).",
    ringClass:
      "p-[3px] bg-[conic-gradient(from_0deg,#f59e0b,#8b5cf6,#ec4899,#fbbf24,#f59e0b)] animate-[spin_6s_linear_infinite]",
    glowClass: "shadow-[0_0_18px_rgba(245,158,11,0.7)]",
  },
];

export const ALL_BORDER_IDS = AVATAR_BORDERS.map((b) => b.id);

export function getBorderById(borderId?: string | null): AvatarBorderDef {
  return (
    AVATAR_BORDERS.find((b) => b.id === borderId) ||
    AVATAR_BORDERS[0]
  );
}