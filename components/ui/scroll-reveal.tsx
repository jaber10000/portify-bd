"use client";

import { useEffect } from "react";

/**
 * Site-wide motion helper:
 *  1. Scroll reveal — fades/slides sections and grid cards in as they enter the viewport.
 *     Elements can opt in with `data-reveal`, opt out with `data-no-reveal`; main sections
 *     and grid children are tagged automatically (only when they start below the fold, so
 *     nothing flashes on first paint).
 *  2. Navbar state — sets `data-scrolled` on <html> so the sticky header can compact + deepen its glass.
 * Everything is skipped when the visitor prefers reduced motion.
 */
const AUTO_SELECTOR = [
  "main > section",
  "main > div > section",
  "main section > div > [class*='grid'] > *",
  "main [class*='grid'][class*='gap'] > *",
  "footer > div",
].join(",");

export default function ScrollReveal() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    // ---- navbar: compact + stronger glass after scrolling ----
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (window.scrollY > 8) root.setAttribute("data-scrolled", "");
        else root.removeAttribute("data-scrolled");
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    if (!("IntersectionObserver" in window)) {
      return () => window.removeEventListener("scroll", onScroll);
    }
    root.classList.add("portify-reveal-ready");

    const done = (node: HTMLElement) => {
      // Once shown, drop the reveal hooks so hover/lift transitions behave normally.
      node.removeAttribute("data-reveal");
      node.classList.remove("is-revealed");
      node.style.removeProperty("--reveal-delay");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const node = entry.target as HTMLElement;
          observer.unobserve(node);
          node.classList.add("is-revealed");
          const finish = () => done(node);
          node.addEventListener("transitionend", finish, { once: true });
          window.setTimeout(finish, 1600); // safety net
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -36px 0px" }
    );

    const skip = (el: HTMLElement) =>
      el.closest("[data-no-reveal], .portify-theme, .no-print, [class*='fixed'], dialog, [role='dialog']") !== null;

    const autoTag = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>(AUTO_SELECTOR).forEach((el) => {
        if (el.hasAttribute("data-reveal") || skip(el)) return;
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.92) return; // already on screen: leave alone
        const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
        const i = Math.max(0, siblings.indexOf(el));
        el.style.setProperty("--reveal-delay", `${Math.min(i, 6) * 70}ms`);
        el.setAttribute("data-reveal", "");
      });
    };

    const observeAll = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-revealed)").forEach((n) => {
        if (!n.style.getPropertyValue("--reveal-delay") && n.parentElement) {
          const i = Array.from(n.parentElement.children).indexOf(n);
          n.style.setProperty("--reveal-delay", `${Math.min(Math.max(i, 0), 6) * 80}ms`);
        }
        observer.observe(n);
      });
    };

    const scan = (scope: ParentNode) => { autoTag(scope); observeAll(scope); };
    scan(document);

    const mutation = new MutationObserver((records) => {
      records.forEach((record) =>
        record.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches("[data-reveal]")) observer.observe(node);
          scan(node);
          // a new route replaces <main>: re-scan the whole document
          if (node.matches("main, div") && node.querySelector("main")) scan(document);
        })
      );
    });
    mutation.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      mutation.disconnect();
      observer.disconnect();
      root.classList.remove("portify-reveal-ready");
      root.removeAttribute("data-scrolled");
    };
  }, []);
  return null;
}
