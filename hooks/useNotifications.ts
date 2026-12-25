"use client";

import { useSyncExternalStore } from "react";
import {
  dismiss,
  getServerShown,
  getShown,
  holdNotice,
  releaseNotice,
  runAction,
  subscribeNotices,
} from "@/lib/os/notify";

/** The notice on the screen, live. Posting is `notify()` in lib/os/notify. */
export function useNotifications() {
  const notice = useSyncExternalStore(subscribeNotices, getShown, getServerShown);
  return { notice, dismiss, runAction, hold: holdNotice, release: releaseNotice };
}
