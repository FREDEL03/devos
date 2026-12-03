"use client";

import React, { useEffect, useRef } from "react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

interface ModalProps {
  onClose: () => void;
  labelledBy: string;
  /** Full overlay classes (position, z-index, background...). */
  className: string;
  /** Block Escape/overlay close, e.g. while saving. */
  disableClose?: boolean;
  closeOnOverlay?: boolean;
  children: React.ReactNode;
}

export function Modal({ onClose, labelledBy, className, disableClose = false, closeOnOverlay = true, children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    if (el && !el.contains(document.activeElement)) {
      (el.querySelector<HTMLElement>("input,textarea,select") ?? el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus();
    }
    return () => prev?.focus?.();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && !disableClose) {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "Tab") {
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (items.length === 0) return e.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        if (closeOnOverlay && !disableClose && e.target === e.currentTarget) onClose();
      }}
      className={`${className} outline-none`}
    >
      {children}
    </div>
  );
}
