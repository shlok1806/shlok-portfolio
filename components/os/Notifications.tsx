"use client";
// Adapted from opensourceui.in components/notifications/system-alert-banner.tsx and toast-notification-banner.tsx (MIT). See THIRD_PARTY_NOTICES.md.

import { useEffect, useRef, useState } from "react";
import { useApplePlatform } from "@/hooks/useApplePlatform";
import { useNotifications } from "@/hooks/useNotifications";
import { PixelIcon, type IconName } from "@/lib/os/icons";
import type { Notice } from "@/lib/os/notify";
import { ariaShortcut, keyLabel, shortcutFor } from "@/lib/os/shortcuts";
import { addSample, catchReturn, flung, offsetTransform, returnToRest, speed, type Sample } from "@/lib/os/swipe";
import { playSfx } from "@/lib/sfx";

const ICON: Record<Notice["kind"], IconName> = {
  info: "bell",
  ok: "check",
  warn: "warn",
};

interface Drag {
  pointerId: number;
  startX: number;
  /** where it was caught, which is not zero when it was grabbed on its way back */
  base: number;
  at: number;
  samples: Sample[];
}

function NoticeCard({
  notice,
  onDismiss,
  onAction,
  onHold,
  onRelease,
  touch,
}: {
  notice: Notice;
  onDismiss: () => void;
  onAction: () => void;
  onHold: () => void;
  onRelease: () => void;
  touch: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  // Undo answers to a key as well; a keyboard is told which, the way a title button is
  const apple = useApplePlatform();
  const keys = notice.action?.shortcut && !touch ? shortcutFor(notice.action.shortcut)?.keys : undefined;
  const returning = useRef<Animation | null>(null);

  /*
   * Its clock stops while it is being read: a pointer moving over it, a
   * finger on it, or keyboard focus inside it - so an Undo is never snatched
   * away from someone on their way to it. Movement, not mere arrival: a
   * notice that appears under a resting mouse is not being read, and holding
   * it for that kept it up for as long as the mouse stayed still.
   */
  const reading = useRef(false);
  const read = () => {
    if (reading.current) return;
    reading.current = true;
    onHold();
  };
  const unread = () => {
    if (!reading.current) return;
    reading.current = false;
    onRelease();
  };

  /*
   * A finger can push a notice off to either side, the way a phone clears
   * one. It follows the finger, goes if pushed far enough or thrown, and
   * otherwise steps back - from wherever it is, so one caught on its way
   * back is picked up there. A mouse has the close box; this is for touch.
   */
  const grab = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType === "mouse" || drag.current) return;
    if ((e.target as Element).closest("button")) return;
    const base = catchReturn(el, "x", returning.current);
    returning.current = null;
    drag.current = { pointerId: e.pointerId, startX: e.clientX, base, at: base, samples: [{ t: e.timeStamp, at: e.clientX }] };
    try {
      // Touch is captured to the card anyway; this makes it so for a pen too
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* a pointer the browser no longer tracks; the card's own events still arrive */
    }
  };
  const follow = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const d = drag.current;
    if (!el || !d || e.pointerId !== d.pointerId) return;
    d.at = d.base + e.clientX - d.startX;
    addSample(d.samples, e.timeStamp, e.clientX);
    el.style.transform = offsetTransform("x", d.at);
  };
  const letGo = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const d = drag.current;
    if (!el || !d || e.pointerId !== d.pointerId) return;
    drag.current = null;
    if (e.type === "pointerup") {
      addSample(d.samples, e.timeStamp, e.clientX);
      const away = Math.sign(d.at);
      if (flung(Math.abs(d.at), el.offsetWidth, away * speed(d.samples, e.timeStamp))) {
        // Gone from where it was let go; notices never animated out, only in
        playSfx("tick");
        onDismiss();
        return;
      }
    }
    returning.current = returnToRest(el, "x", d.at);
  };

  return (
    <div
      ref={ref}
      data-slot="notice"
      data-kind={notice.kind}
      onPointerDown={(e) => {
        read();
        grab(e);
      }}
      onPointerMove={(e) => {
        read();
        follow(e);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onPointerLeave={unread}
      onFocus={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onHold();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onRelease();
      }}
      style={{ touchAction: "none" }}
      className="notice-in bevel-out sheet flex items-start gap-2 bg-secondary p-2.5 text-secondary-foreground"
    >
      <span aria-hidden className="grid h-7 w-6 shrink-0 place-items-center text-accent-ink">
        <PixelIcon name={ICON[notice.kind]} size={16} />
      </span>
      <div className="min-w-0 flex-1 py-[3px]">
        <p data-slot="notice-title" className="break-words text-ui font-bold">
          {notice.title}
        </p>
        {notice.text && <p className="break-words text-ui text-muted-foreground">{notice.text}</p>}
      </div>
      {notice.action && (
        <button
          type="button"
          onClick={() => {
            playSfx("button");
            onAction();
          }}
          aria-label={`${notice.action.label}: ${notice.title}`}
          title={keys ? `${notice.action.label} (${keyLabel(keys, apple)})` : undefined}
          aria-keyshortcuts={keys ? ariaShortcut(keys, apple) : undefined}
          /*
           * Drawn the height of the close box beside it, so the two read as a
           * pair; the press area reaches a full target's height around it
           * without making the card any taller. Only up and down: sideways it
           * would meet the close box's, and a tap on the edge of Undo that
           * dismissed instead would throw the window away.
           */
          className="hit-slop-y bevel-thin grid h-7 shrink-0 place-items-center bg-secondary px-3 text-ui font-bold active:bevel-in"
        >
          {notice.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          playSfx("tick");
          onDismiss();
        }}
        aria-label={`Dismiss: ${notice.title}`}
        // Slopped to 44 under a finger, 8px each side, so it stands clear of an Undo beside it
        className="hit-slop bevel-thin grid h-7 w-7 shrink-0 place-items-center bg-secondary active:bevel-in coarse:ml-1"
      >
        <PixelIcon name="close" size={16} />
      </button>
    </div>
  );
}

/**
 * How far above the bar the title bar of the window in front has to end for a
 * notice to lie there: a notice of three lines and the space round it.
 */
export const NOTICE_REACH = 120;

/**
 * One notice at a time, at the lower right above the bar and below the root
 * menu. A new one takes the place of the last. A notice is a small sheet made
 * like the menus, with no OK button, since it goes away on its own.
 *
 * A window's keys are at its top right, so a notice lies at the foot of the
 * screen: up there it landed under the pointer that had just closed a window.
 * With `high` the window in front has its title bar at the foot, and the notice
 * goes to the head of the screen. It keeps inside the safe area either way.
 */
export function NotificationTray({ touch = false, high = false }: { touch?: boolean; high?: boolean }) {
  const { notice, dismiss, runAction, hold, release } = useNotifications();

  /*
   * Screen readers hear each new notice once, through one live region that
   * is on the page before anything is posted. A card that arrives already
   * holding its text is read out by some readers and not by others, which
   * is the one thing an announcement cannot be.
   */
  const [said, setSaid] = useState("");
  const heard = useRef(0);
  useEffect(() => {
    if (!notice || notice.id <= heard.current) return;
    heard.current = notice.id;
    setSaid(notice.text ? `${notice.title}. ${notice.text}` : notice.title);
  }, [notice]);

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      {notice && (
        <div
          data-slot="notification-tray"
          className={`absolute right-[calc(var(--safe-right)+8px)] z-[84] w-[min(380px,calc(100vw-16px-var(--safe-left)-var(--safe-right)))] ${
            high ? "top-[calc(var(--safe-top)+12px)]" : "bottom-[calc(var(--bar-h)+var(--safe-bottom)+12px)]"
          }`}
        >
          <NoticeCard
            key={notice.id}
            notice={notice}
            onDismiss={() => dismiss(notice.id)}
            onAction={() => runAction(notice.id)}
            onHold={() => hold(notice.id)}
            onRelease={() => release(notice.id)}
            touch={touch}
          />
        </div>
      )}
    </>
  );
}
