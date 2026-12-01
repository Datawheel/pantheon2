// Google's vignette ads (full-screen ads shown when a link is clicked) lock the
// page by setting an inline `top` on <body>, remember the scroll position, and
// put it back when they close. In a client-side navigation the vignette closes
// after Next has already moved to the new page and scrolled it to the top, so
// that restore drops the reader deep into the new page. When the lock is
// released on a different URL, return to where the reader was on the new page:
// normally the top.
export function watchVignetteScroll() {
  const body = document.body;
  const here = () => location.pathname + location.search;
  let lockedAt = null;
  let lastY = window.scrollY;
  const onScroll = () => { lastY = window.scrollY; };
  const observer = new MutationObserver(() => {
    const locked = Boolean(body.style.top);
    if (locked && lockedAt === null) {
      lockedAt = here();
    }
    else if (!locked && lockedAt !== null) {
      const moved = here() !== lockedAt;
      lockedAt = null;
      if (!moved || location.hash) return;
      // Scroll events fire on the next frame, so lastY is still the reader's
      // position, not the one the ad just restored.
      const y = lastY;
      window.scrollTo(0, y);
      // In case the ad restores again in a later task.
      setTimeout(() => window.scrollY !== y && window.scrollTo(0, y), 50);
    }
  });
  observer.observe(body, {attributes: true, attributeFilter: ["style"]});
  window.addEventListener("scroll", onScroll, {passive: true});
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", onScroll);
  };
}
