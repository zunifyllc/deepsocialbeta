import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [ios, setIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [instructions, setInstructions] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const update = () => setInstalled(standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    update();
    standalone.addEventListener("change", update);
    setIos(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    try { setDismissed(sessionStorage.getItem("deepsocial-install-dismissed") === "1"); } catch { /* optional */ }
    const onPrompt = (e: Event) => {
      // Keep the browser's native address-bar installation affordance available.
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator && window.isSecureContext && import.meta.env.PROD) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Installation is optional; a registration failure must not interrupt auth.
      });
    }
    return () => {
      standalone.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const dismiss = () => {
    setDismissed(true);
    try { sessionStorage.setItem("deepsocial-install-dismissed", "1"); } catch { /* optional */ }
  };
  const requestInstall = async () => {
    if (!prompt) { setInstructions(true); return; }
    setBusy(true);
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") setInstalled(true);
      else dismiss();
    } catch { setInstructions(true); }
    finally { setBusy(false); setPrompt(null); }
  };
  if (installed || dismissed || (!prompt && !ios && !instructions)) return null;
  return (
    <aside aria-label="Install DeepSocial" className="fixed bottom-20 right-3 z-40 max-w-[calc(100vw-1.5rem)] rounded-xl border border-border bg-background p-3 shadow-lg sm:bottom-5 sm:right-5 sm:max-w-sm">
      <div className="flex items-center gap-3">
        <button type="button" disabled={busy} onClick={() => void requestInstall()} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          <Download className="h-4 w-4" /> Install DeepSocial
        </button>
        <button type="button" aria-label="Dismiss installation suggestion" onClick={dismiss} className="rounded-full p-2 text-muted-foreground hover:bg-accent"><X className="h-4 w-4" /></button>
      </div>
      {instructions && <p className="mt-2 text-xs text-muted-foreground">{ios ? "In Safari, tap Share, then Add to Home Screen." : "Open your browser menu and choose Install app or Add to Home screen."}</p>}
    </aside>
  );
}
