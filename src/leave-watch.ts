/** A glance away shorter than this is not "rời tab" (25/12/2026). */
export const LEAVE_GRACE_MS = 2000;

/**
 * Tells when the student really left the page. A hidden page (other tab, other
 * app, screen off) counts at once. Losing only the focus also happens without
 * leaving: Chrome reports blur, then focus a millisecond later, when its own
 * "Nộp bài?" box closes, and a notification or the address bar does the same.
 * So a visible page must stay without focus for LEAVE_GRACE_MS.
 */
export function watchLeaving(onLeave: () => void, onReturn: () => void) {
  let away = false,
    timer: number | undefined;
  const leave = () => {
    window.clearTimeout(timer);
    timer = undefined;
    if (away) return;
    away = true;
    onLeave();
  };
  const wait = () => {
    const from = performance.now();
    timer = window.setTimeout(() => {
      timer = undefined;
      if (document.hidden) leave();
      else if (!document.hasFocus()) {
        // An open browser box stops the page: start the wait again.
        if (performance.now() - from > LEAVE_GRACE_MS + 1000) wait();
        else leave();
      }
    }, LEAVE_GRACE_MS);
  };
  const change = () => {
    if (document.hidden) leave();
    else if (!document.hasFocus()) {
      if (!away && timer === undefined) wait();
    } else {
      window.clearTimeout(timer);
      timer = undefined;
      away = false;
      onReturn();
    }
  };
  document.addEventListener("visibilitychange", change);
  window.addEventListener("blur", change);
  window.addEventListener("focus", change);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", change);
    window.removeEventListener("blur", change);
    window.removeEventListener("focus", change);
  };
}
