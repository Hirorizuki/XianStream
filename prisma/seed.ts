import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const channels = [
    {
      slug: "pengumuman",
      name: "pengumuman",
      description: "Informasi resmi, jadwal libur, & update server XianStream.",
      adminOnly: true,
      order: 1,
    },
    {
      slug: "general-chat",
      name: "general-chat",
      description: "Obrolan santai sesama kultivator & penggemar donghua.",
      adminOnly: false,
      order: 2,
    },
    {
      slug: "diskusi-episode",
      name: "diskusi-episode",
      description: "Bahas episode terbaru, teori kultivasi, & adegan epic.",
      adminOnly: false,
      order: 3,
    },
    {
      slug: "request-donghua",
      name: "request-donghua",
      description: "Minta judul donghua baru atau laporkan episode yang belum rilis.",
      adminOnly: false,
      order: 4,
    },
  ];

  for (const ch of channels) {
    await prisma.chatChannel.upsert({
      where: { slug: ch.slug },
      update: {},
      create: ch,
    });
  }

  const defaultSettings = [
    { key: "community_locked", value: "false" },
    { key: "community_allow_images", value: "true" },
    { key: "animexin_url", value: process.env.ANIMEXIN_BASE_URL || "https://animexin.dev" },
    { key: "donghive_url", value: process.env.DONGHIVE_BASE_URL || "https://donghive.vip" },
  ];

  for (const setting of defaultSettings) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  console.log("Seed database XianStream selesai.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });