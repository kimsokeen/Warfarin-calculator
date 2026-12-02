import { useEffect, useState } from "react";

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
        onClick={() => setOpen(true)}
        aria-label="How to add this app to your home screen"
        title="Add to Home Screen"
        style={cornerBtn}
      >
        {/* plus-in-a-square, like the iPhone "Add to Home Screen" icon */}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={() => setOpen(false)} style={backdrop}>
          {/* stopPropagation: clicks inside the sheet must not close it */}
          <div onClick={(e) => e.stopPropagation()} style={sheet}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 id="install-title" style={{ margin: 0, fontSize: "20px" }}>Add to Home Screen</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" style={closeBtn}>×</button>
            </div>
            <p style={{ margin: "4px 0 16px", fontSize: "14px", color: "#5F5E5A" }}>
              Open the calculator like an app, with one tap from your home screen.
            </p>

            <h3 style={platformHeading}>iPhone</h3>
            <Step n="1–2" text={<><b>Press and hold</b> the address bar, then tap <b>Share</b>.</>} />
            <img src="/install-help/step1-share.webp" alt="Press and hold the address bar, then tap Share" style={shot} loading="lazy" />
            <Step n="3" text={<>Scroll down, tap <b>Add to Home Screen</b>, then tap <b>Add</b>.</>} />
            <img src="/install-help/step2-add.webp" alt="Tap Add to Home Screen in the share menu" style={shot} loading="lazy" />

            <h3 style={platformHeading}>Android (Chrome)</h3>
            <Step n="1" text={<>Tap the <b>⋮</b> menu at the top right.</>} />
            <Step n="2" text={<>Tap <b>Add to home screen</b>, then <b>Add</b>.</>} />

            <button type="button" onClick={() => setOpen(false)} style={doneBtn}>Got it</button>
          </div>
        </div>
      )}
    </>
  );
}

function Step({ n, text }: { n: string; text: React.ReactNode }) {
  return (
    <div style={{ display: "flex", gap: "10px", alignItems: "flex-start", margin: "10px 0 8px", fontSize: "15px" }}>
      <span style={stepBadge}>{n}</span>
      <span>{text}</span>
    </div>
  );
}

const cornerBtn: React.CSSProperties = {
  width: "40px",
  height: "40px",
  flexShrink: 0,
  borderRadius: "50%",
  border: "1.5px solid #D3D1C7",
  background: "#fff",
  color: "#185FA5",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  padding: 0,
};

const backdrop: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.45)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  zIndex: 10,
};

const sheet: React.CSSProperties = {
  background: "#fff",
  width: "100%",
  maxWidth: "480px",
  maxHeight: "92dvh",
  overflowY: "auto",
  borderRadius: "18px 18px 0 0",
  padding: "18px 16px calc(18px + env(safe-area-inset-bottom))",
};

const platformHeading: React.CSSProperties = {
  fontSize: "12px",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  color: "#888780",
  margin: "18px 0 0",
};

const stepBadge: React.CSSProperties = {
  flexShrink: 0,
  minWidth: "26px",
  height: "26px",
  padding: "0 6px",
  borderRadius: "13px",
  background: "#FF9500",
  color: "#fff",
  fontSize: "13px",
  fontWeight: 700,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const shot: React.CSSProperties = {
  display: "block",
  width: "100%",
  maxWidth: "300px",
  margin: "0 auto 6px",
  borderRadius: "14px",
  border: "1px solid #D3D1C7",
};

const closeBtn: React.CSSProperties = {
  width: "36px",
  height: "36px",
  borderRadius: "50%",
  border: "none",
  background: "#F1EFE8",
  fontSize: "22px",
  lineHeight: 1,
  cursor: "pointer",
  color: "#444441",
};

const doneBtn: React.CSSProperties = {
  width: "100%",
  marginTop: "18px",
  padding: "14px",
  background: "#185FA5",
  color: "#fff",
  border: "none",
  borderRadius: "10px",
  fontSize: "16px",
  fontWeight: 600,
  cursor: "pointer",
};
