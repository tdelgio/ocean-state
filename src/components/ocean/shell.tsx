import { AlertBar } from "@/components/ocean/alert-bar";
import { TopNavigation } from "@/components/ocean/top-navigation";
import { LiveDataRefresh } from "@/components/ocean/live-data-refresh";
import { ServiceWorkerRegister } from "@/components/ocean/service-worker-register";
import { InstallAppLink } from "@/components/ocean/install-app-link";
import type { WeatherAlert } from "@/lib/ocean/types";
import { Activity, Coffee } from "lucide-react";
import Link from "next/link";

const SUPPORT_OCEAN_STATE_URL = "https://paypal.me/tdelgio";

export function OceanAppShell({
  active,
  alerts = [],
  children,
}: {
  active: string;
  alerts?: WeatherAlert[];
  children: React.ReactNode;
}) {
  return (
    <main className="ocean-shell relative min-h-screen overflow-x-hidden text-foreground">
      <LiveDataRefresh />
      <ServiceWorkerRegister />
      <div className="ocean-texture-overlay pointer-events-none fixed inset-0" />
      <TopNavigation active={active} />
      <AlertBar alerts={alerts} />
      <div className="relative flex min-h-screen min-w-0">
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <section className={`mx-auto w-full min-w-0 px-3 py-5 sm:px-6 lg:px-8 ${active === "/harbors" || active === "/channels" || active === "/forecast" ? "max-w-5xl" : "max-w-2xl"}`}>{children}</section>
          <footer className={`mx-auto mt-auto w-full px-3 pb-6 pt-5 sm:px-6 lg:px-8 ${active === "/harbors" || active === "/channels" || active === "/forecast" ? "max-w-5xl" : "max-w-2xl"}`}>
            <div className="border-t border-primary/12 pt-4 dark:border-surface/12">
              <p className="max-w-xl text-xs font-medium leading-5 text-muted-foreground dark:text-muted-foreground">
                Ocean State translates NOAA observations and forecasts into a clearer view of ocean conditions. Sources may be delayed.
              </p>
              <p className="mt-1 text-[0.64rem] font-medium leading-4 text-muted-foreground dark:text-muted-foreground">
                Independent presentation of public data — not an official NOAA service.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
                <Link
                  href="/status"
                  className="inline-flex items-center gap-1.5 text-primary underline-offset-4 transition-transform duration-150 hover:underline active:scale-[0.97] dark:text-primary"
                >
                  <Activity className="size-3.5" />
                  Data Health
                </Link>
                <InstallAppLink />
                <a
                  href={SUPPORT_OCEAN_STATE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-primary underline-offset-4 transition-transform duration-150 hover:underline active:scale-[0.97] dark:text-primary"
                >
                  <Coffee className="size-3.5" />
                  Support Ocean State
                </a>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </main>
  );
}
