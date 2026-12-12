import { useEffect, type RefObject } from 'react';
import { shouldSimplifyMotion } from './motion';

/**
 * Observes elements marked with `[data-clip-reveal]` inside `containerRef`
 * via IntersectionObserver and marks `data-revealed="true"` on entry.
 * Syncs cleanly with slide index changes on desktop viewports.
 */
export function useClipRevealObserver(
  containerRef: RefObject<HTMLElement | null>,
  activeSlideIndex: number,
) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-clip-reveal]'));
    if (nodes.length === 0) return;

    const isMobileOrCoarse =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || (window.matchMedia?.('(pointer: coarse)').matches ?? false));

    if (shouldSimplifyMotion() || isMobileOrCoarse || typeof IntersectionObserver !== 'function') {
      for (const el of nodes) {
        el.setAttribute('data-revealed', 'true');
      }
      return;
    }

    const revealInView = () => {
      const vh = window.innerHeight || 900;
      for (const el of nodes) {
        if (el.getAttribute('data-revealed') === 'true') continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh * 1.04 && rect.bottom >= -40) {
          el.setAttribute('data-revealed', 'true');
        }
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-revealed', 'true');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.04,
        rootMargin: '0px 0px 8% 0px',
      },
    );

    for (const el of nodes) {
      const parentSection = el.closest<HTMLElement>('.landing-section');
      const state = parentSection?.getAttribute('data-state');
      if (state === 'active' || el.getAttribute('data-revealed') === 'true') {
        el.setAttribute('data-revealed', 'true');
      } else {
        observer.observe(el);
      }
    }

    revealInView();
    window.addEventListener('resize', revealInView, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', revealInView);
    };
  }, [containerRef, activeSlideIndex]);
}
