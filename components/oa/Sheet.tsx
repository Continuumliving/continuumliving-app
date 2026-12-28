"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Bottom sheet with the photo and the details of one class or event. */
export function Sheet({ image, onClose, children }: { image: string; onClose: () => void; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  if (!ready) return null;
  return createPortal(
    <div className="ty-sheet" role="dialog" aria-modal="true">
      <div className="ty-scrim" onClick={onClose} />
      <div className="ty-panel">
        <button className="ty-x" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" />
        <div className="ty-in">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
