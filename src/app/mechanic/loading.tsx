export default function MechanicLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-7 w-44 rounded-lg bg-muted" />
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-border bg-card p-4"
          >
            <div className="h-4 w-32 rounded bg-muted" />
            <div className="mt-3 h-3.5 w-52 rounded bg-muted/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
