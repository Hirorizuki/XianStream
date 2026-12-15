export default function GlobalLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6 animate-pulse">
      <div className="h-56 w-full rounded-3xl bg-white/5" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="h-44 rounded-2xl bg-white/5" />
        <div className="h-44 rounded-2xl bg-white/5" />
        <div className="h-44 rounded-2xl bg-white/5" />
        <div className="h-44 rounded-2xl bg-white/5" />
      </div>
    </div>
  );
}
