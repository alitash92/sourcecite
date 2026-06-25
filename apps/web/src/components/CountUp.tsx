import { useEffect, useRef, useState } from 'react';

/* Animated number counter — counts from 0 to `to` the first time it scrolls
   into view. Honors prefers-reduced-motion (snaps to final value). */
export default function CountUp({
  to,
  duration = 1500,
  suffix = '',
  prefix = '',
  format = true,
}: {
  to: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  format?: boolean;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      setValue(to);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const tick = (now: number) => {
            const t = Math.min(1, (now - start) / duration);
            // easeOutCubic
            const eased = 1 - Math.pow(1 - t, 3);
            setValue(Math.round(eased * to));
            if (t < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
          io.disconnect();
        }
      }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [to, duration]);

  const display = format ? value.toLocaleString('en-US') : String(value);
  return <span ref={ref}>{prefix}{display}{suffix}</span>;
}
