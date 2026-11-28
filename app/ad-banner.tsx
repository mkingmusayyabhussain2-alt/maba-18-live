"use client";

import { useEffect, useRef } from "react";

const ZONE_ID = "6112808";
const PROVIDER_SRC = "https://a.magsrv.com/ad-provider.js";

/**
 * ExoClick 300x250 banner (zone 6112808, site maba-18-live).
 * React does not run <script> tags from innerHTML, so the provider script
 * and the <ins> slot are injected in an effect. One <AdBanner /> per page.
 */
export default function AdBanner() {
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot || slot.querySelector("ins")) return;

    const ins = document.createElement("ins");
    ins.className = "eas6a97888e2";
    ins.setAttribute("data-zoneid", ZONE_ID);
    slot.appendChild(ins);

    const serve = () => {
      const w = window as unknown as {
        AdProvider?: Array<Record<string, unknown>>;
      };
      w.AdProvider = w.AdProvider || [];
      w.AdProvider.push({ serve: {} });
    };

    // Provider already loaded (e.g. navigated from another page) — serve now.
    if (document.querySelector(`script[src="${PROVIDER_SRC}"]`)) {
      serve();
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.type = "application/javascript";
    script.src = PROVIDER_SRC;
    script.onload = serve;
    document.head.appendChild(script);
  }, []);

  return (
    <div className="mt-8 flex justify-center">
      <div ref={slotRef} className="min-h-[250px] w-[300px] max-w-full" />
    </div>
  );
}
