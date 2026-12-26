"use client";

import { useEffect, useState } from "react";
import { MapPin, Bell, Check, X } from "lucide-react";
import { enablePush, getPushStatus } from "@/lib/pushClient";
import { wantsSharing } from "@/lib/useLiveLocation";

const DONE_KEY = "memory-lane:welcomed";

/** Shown once per phone. After that the browser remembers both answers. */
export default function PermissionGate({ live }) {
  const [step, setStep] = useState("hidden"); // hidden | ask | busy | done
  const [result, setResult] = useState({});

  useEffect(() => {
    let alive = true;
    (async () => {
      if (localStorage.getItem(DONE_KEY)) return;
      const push = await getPushStatus().catch(() => "unsupported");
      if (wantsSharing() && push === "subscribed") return localStorage.setItem(DONE_KEY, "1");
      if (alive) setStep("ask");
    })();
    return () => {
      alive = false;
    };
  }, []);

  function finish() {
    localStorage.setItem(DONE_KEY, "1");
    setStep("hidden");
  }

  async function allowBoth() {
    setStep("busy");
    // One after the other: two popups at once and the browser drops one.
    const push = await enablePush().catch(() => "error");
    setResult({ push });
    const location = await live.start();
    setResult({ push, location });
    setStep("done");
    if (push === "subscribed" && location === "on") setTimeout(finish, 1200);
  }

  if (step === "hidden") return null;

  const rows = [
    { Icon: Bell, title: "Notifications", text: "Know the moment there's a new memory, letter or heart.", state: result.push, ok: "subscribed" },
    { Icon: MapPin, title: "Location", text: "Shows both of you on your map and the distance between.", state: result.location, ok: "on" },
  ];
  const why = {
    denied: "Blocked. Tap the lock icon next to the address to allow it.",
    "gps-off": "Allowed! Now switch on your phone's location.",
    unconfigured: "Not set up on the site yet.",
    unsupported: "This browser can't do it.",
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-ink/40 backdrop-blur-sm p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="gate-title" className="w-full max-w-sm bg-paper rounded-2xl border border-blush p-6 shadow-[6px_8px_0_rgba(74,53,64,0.15)] animate-[rise-in_0.25s_ease-out]">
        <h2 id="gate-title" className="font-hand text-4xl text-ink text-center">Stay close</h2>
        <p className="font-ui text-sm text-ink/70 text-center mt-1 mb-5">Two quick yeses, and we won&rsquo;t ask again.</p>
        <ul className="space-y-3 mb-5">
          {rows.map(({ Icon, title, text, state, ok }) => (
            <li key={title} className="flex gap-3 rounded-xl bg-white/60 border border-blush p-3">
              <Icon size={20} className="text-rose shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-ui text-sm font-semibold text-ink">{title}</p>
                <p className="font-ui text-xs text-ink/70">{state && state !== ok ? why[state] || "That didn't work, try again later." : text}</p>
              </div>
              {state && (state === ok ? <Check size={18} className="text-green-600" /> : <X size={18} className="text-rose" />)}
            </li>
          ))}
        </ul>
        {step === "done" ? (
          <button onClick={finish} className="w-full font-ui text-sm font-semibold bg-rose text-paper py-3 rounded-full">Continue</button>
        ) : (
          <>
            <button onClick={allowBoth} disabled={step === "busy"} className="w-full font-ui text-sm font-semibold bg-rose text-paper py-3 rounded-full disabled:opacity-60">
              {step === "busy" ? "Waiting for your answer…" : "Allow both"}
            </button>
            <button onClick={finish} className="w-full font-ui text-xs text-ink/60 pt-3">Not now</button>
          </>
        )}
      </div>
    </div>
  );
}
