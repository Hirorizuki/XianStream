self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Biarkan semua request jaringan berjalan normal agar selalu dapat update terbaru dari Vercel
});
