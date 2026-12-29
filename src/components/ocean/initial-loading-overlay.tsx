import { MapPin, Waves } from "lucide-react";

export function InitialLoadingOverlay() {
  return (
    <main className="ocean-loading fixed inset-0 z-50 grid min-h-dvh place-items-center px-6 text-foreground" aria-busy="true" aria-label="Loading live ocean conditions">
      <div className="ocean-texture-overlay pointer-events-none fixed inset-0" />
      <section className="relative w-full max-w-sm rounded-[1.6rem] border border-primary/10 bg-surface/70 p-6 text-center shadow-card backdrop-blur-xl dark:border-surface/12 dark:bg-card/72">
        <div className="relative mx-auto grid size-16 place-items-center rounded-full border border-primary/12 bg-surface/75 text-primary shadow-card dark:border-surface/14 dark:bg-surface dark:text-primary">
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent dark:border-t-accent" aria-hidden />
          <Waves className="size-8" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Ocean State</h1>
        <p className="mt-2 inline-flex items-center justify-center gap-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary dark:text-primary">
          <MapPin className="size-3.5" />
          Maui
        </p>
        <p className="mt-5 text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
          Loading live ocean conditions...
        </p>
      </section>
    </main>
  );
}
