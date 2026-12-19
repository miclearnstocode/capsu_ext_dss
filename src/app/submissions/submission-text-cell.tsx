"use client";

import { useEffect, useId, useRef } from "react";
import { cellValue } from "./table-labels";

function safeHttpHref(value: string) {
  try {
    const url = new URL(value);
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname &&
      !url.username &&
      !url.password
    ) return url.href;
  } catch {
    return null;
  }
  return null;
}

function FullTextPreview({ excerpt, text }: { excerpt: string; text: string }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelClose() {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  useEffect(() => () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
  }, []);

  function open() {
    cancelClose();
    const anchor = trigger.current;
    const panel = popup.current;
    if (!anchor || !panel || panel.matches(":popover-open")) return;

    const bounds = anchor.getBoundingClientRect();
    panel.showPopover();
    const { width, height } = panel.getBoundingClientRect();
    const left = Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8));
    const below = bounds.bottom + 6;
    const top = below + height <= window.innerHeight - 8 ? below : Math.max(8, bounds.top - height - 6);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }

  function scheduleClose() {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      if (trigger.current?.matches(":focus-visible") || popup.current?.contains(document.activeElement)) return;
      if (popup.current?.matches(":popover-open")) popup.current.hidePopover();
    }, 160);
  }

  return (
    <>
      <button ref={trigger} type="button" aria-describedby={id}
        className="cursor-help text-left underline decoration-slate-400 decoration-dotted underline-offset-4 hover:text-blue-800 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        onMouseEnter={open} onMouseLeave={scheduleClose} onFocus={open} onBlur={scheduleClose} onClick={open}
        onKeyDown={(event) => {
          if (event.key === "Escape" && popup.current?.matches(":popover-open")) {
            event.preventDefault();
            event.stopPropagation();
            popup.current.hidePopover();
          }
        }}>
        {excerpt}
      </button>
      <div ref={popup} id={id} popover="auto" role="tooltip"
        className="fixed inset-auto m-0 max-h-[min(16rem,45dvh)] w-[min(24rem,calc(100vw-1rem))] overflow-auto rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 shadow-lg [overflow-wrap:anywhere]"
        onMouseEnter={cancelClose} onMouseLeave={scheduleClose}>
        {text}
      </div>
    </>
  );
}

export default function SubmissionTextCell({ field, value }: { field: string; value: unknown }) {
  if (field === "support_link" && typeof value === "string") {
    const href = safeHttpHref(value);
    if (href) {
      return <a href={href} target="_blank" rel="noreferrer" className="break-all text-blue-700 underline underline-offset-2">{value}</a>;
    }
  }

  const limit = field === "program_name" ? 64 : field === "description" ? 100 : 0;
  if (!limit || typeof value !== "string") return cellValue(value);

  const short = value.trim().replace(/\s+/g, " ");
  const characters = Array.from(short);
  if (characters.length <= limit) return cellValue(value);
  const excerpt = characters.slice(0, limit).join("").trimEnd() + "…";
  return <FullTextPreview excerpt={excerpt} text={value} />;
}
