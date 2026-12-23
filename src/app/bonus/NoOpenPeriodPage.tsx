/** Shown when no loaded pay period covers `date` (ADR-0019.8). There is no date picker here. */
export function NoOpenPeriodPage({ date }: { date: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-dr3-space px-6 text-center text-dr3-mist">
      <h1 className="text-2xl font-semibold">No open pay period</h1>
      <p className="mt-2 max-w-md text-dr3-mist-dim">
        No bonus pay period covers {date}. The pay calendar needs to be updated before counts can be
        entered for this day. Please contact Bill Barnard.
      </p>
    </main>
  );
}
