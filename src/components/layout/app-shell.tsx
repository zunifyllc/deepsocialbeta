import {AdvertisingConsentNotice} from "@/components/ads/advertising-consent-notice";
import {usePlatformSettings} from "@/hooks/use-platform-settings";
import {useMessagePresence} from "@/hooks/use-message-presence";
import { type ReactNode } from "react";
import { LegalLinks } from "@/components/layout/legal-links";
import { Sidebar } from "./sidebar";
import { RightSidebar } from "./right-sidebar";
import { MobileNav } from "./mobile-nav";

interface AppShellProps {
  children: ReactNode;
  hideRightSidebar?: boolean;
}

export function AppShell({ children, hideRightSidebar = false }: AppShellProps) {
  useMessagePresence();
  const settings=usePlatformSettings();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1280px]">
        {/* The desktop rail occupies its own flex column. Never offset main
            again with margin-left: that used to double-count the sidebar. */}
        <header className="fixed bottom-0 left-0 z-50 w-full shrink-0 md:sticky md:top-0 md:h-screen md:w-20 xl:w-[270px]">
          <Sidebar />
          <MobileNav />
        </header>

        <main id="main-content" className={`min-w-0 flex-1 border-x border-border bg-background pb-16 md:pb-0 ${hideRightSidebar?"":"xl:max-w-[600px]"}`}>
          {settings.announcement&&<div role="status" className="border-b border-border bg-accent px-4 py-3 text-sm break-words">{settings.announcement}</div>}
          <AdvertisingConsentNotice />
          {children}
          <LegalLinks />
        </main>

        {!hideRightSidebar && (
          <aside className="sticky top-0 hidden h-screen w-[350px] shrink-0 overflow-y-auto px-4 py-2 lg:block 2xl:w-[380px]">
            <RightSidebar />
          </aside>
        )}
      </div>
    </div>
  );
}
