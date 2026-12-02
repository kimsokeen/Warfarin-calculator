import { useEffect, useState } from "react";
import { SquarePlus, X } from "lucide-react";

/** True when the app was opened from the home-screen icon (no need to show the help). */
function isInstalled(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

/** Small corner button that opens step-by-step "Add to Home Screen" instructions. */
export default function InstallHelp() {
  const [open, setOpen] = useState(false);

  // Close with the Escape key while the sheet is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (isInstalled()) return null;

  return (
    <>
      <button
        type="button"
        className="icon-btn"
        onClick={() => setOpen(true)}
        aria-label="How to add this app to your home screen"
        title="Add to Home Screen"
      >
        <SquarePlus size={18} strokeWidth={1.5} aria-hidden />
      </button>

      {open && (
        <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={() => setOpen(false)}>
          {/* stopPropagation: clicks inside the sheet must not close it */}
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2 id="install-title" className="sheet-title">Add to Home Screen</h2>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">
                <X size={18} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
            <p className="subtitle">Open the calculator like an app, with one tap from your home screen</p>

            <h3 className="sheet-platform">iPhone</h3>
            <Step n="1–2" text={<><b>Press and hold</b> the address bar, then tap <b>Share</b></>} />
            <img src="/install-help/step1-share.webp" alt="Press and hold the address bar, then tap Share" className="shot" loading="lazy" />
            <Step n="3" text={<>Scroll down, tap <b>Add to Home Screen</b>, then tap <b>Add</b></>} />
            <img src="/install-help/step2-add.webp" alt="Tap Add to Home Screen in the share menu" className="shot" loading="lazy" />

            <h3 className="sheet-platform">Android, Chrome</h3>
            <Step n="1" text={<>Tap the <b>⋮</b> menu at the top right</>} />
            <Step n="2" text={<>Tap <b>Add to home screen</b>, then <b>Add</b></>} />

            <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>Got it</button>
          </div>
        </div>
      )}
    </>
  );
}

function Step({ n, text }: { n: string; text: React.ReactNode }) {
  return (
    <div className="step">
      <span className="step-badge">{n}</span>
      <span>{text}</span>
    </div>
  );
}
