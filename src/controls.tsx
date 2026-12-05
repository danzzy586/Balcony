import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { MotionLink, useMotionNavigate } from "./motion.tsx";
import { Icon } from "./ui.tsx";
import { UNDO_DURATION_MS } from "./interaction.ts";
import { money } from "../shared/catalog.ts";

export function Disclosure({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false),
    id = useId();
  return (
    <section className={"disclosure " + (open ? "is-open" : "")}>
      <h2>
        <button
          id={id + "-button"}
          type="button"
          className="disclosure-trigger"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <span>{title}</span>
          <span className="disclosure-indicator">
            <Icon name="chevron" />
          </span>
        </button>
      </h2>
      <div
        className="disclosure-reveal"
        id={id}
        role="region"
        aria-labelledby={id + "-button"}
        aria-hidden={!open}
        inert={!open}
      >
        <div>
          <div className="disclosure-body">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function ServingSelector({
  value,
  onChange,
  glassPrice,
  bottlePrice,
  compact = false,
}: {
  value: "glass" | "bottle";
  onChange: (value: "glass" | "bottle") => void;
  glassPrice?: number;
  bottlePrice?: number;
  compact?: boolean;
}) {
  return (
    <div
      className={
        "serving-selector " +
        (value === "bottle" ? "bottle " : "") +
        (compact ? "compact" : "")
      }
      role="group"
      aria-label="Подача вина"
    >
      {(["glass", "bottle"] as const).map((serving) => (
        <button
          key={serving}
          type="button"
          aria-pressed={value === serving}
          onClick={() => onChange(serving)}
        >
          <span>
            {serving === "glass" ? "Бокал · 150 мл" : "Бутылка · 750 мл"}
          </span>
          {!compact && (
            <strong>
              {money((serving === "glass" ? glassPrice : bottlePrice) || 0)}
            </strong>
          )}
        </button>
      ))}
    </div>
  );
}

// Pattern 101: the same destination can be reached with a swipe, a tap or a keyboard.
export function ChoiceLink({
  to,
  title,
  detail,
}: {
  to: string;
  title: string;
  detail: string;
}) {
  const navigate = useMotionNavigate();
  const start = useRef<{ x: number; y: number; width: number } | null>(null);
  const suppressClick = useRef(false),
    committing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [progress, setProgress] = useState(0),
    [completing, setCompleting] = useState(false);
  const [size, setSize] = useState({ width: 358, height: 168 });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function activate() {
    if (committing.current) return;
    committing.current = true;
    setCompleting(true);
    setProgress(1);
    timer.current = setTimeout(() => navigate(to), 200);
  }
  const copy = (
    <>
      <span className="choice-link-tag">Ваш выбор</span>
      <span className="choice-link-title">{title}</span>
      <span className="choice-link-detail">{detail}</span>
    </>
  );
  return (
    <MotionLink
      to={to}
      className={
        "choice-link " +
        (progress && !completing ? "is-dragging " : "") +
        (completing ? "is-completing" : "")
      }
      style={
        {
          "--swipe-radius-x": progress
            ? `${88 + (size.width * 1.5 - 88) * progress}px`
            : "88px",
          "--swipe-radius-y": progress
            ? `${size.height * (0.5 + progress * 0.5)}px`
            : "50%",
          "--swipe-distance": `${progress * 20}px`,
        } as CSSProperties
      }
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || committing.current)
          return;
        const rect = event.currentTarget.getBoundingClientRect();
        setSize({ width: rect.width, height: rect.height });
        start.current = {
          x: event.clientX,
          y: event.clientY,
          width: rect.width,
        };
        suppressClick.current = false;
      }}
      onPointerMove={(event) => {
        if (!start.current || committing.current) return;
        const x = start.current.x - event.clientX,
          y = Math.abs(start.current.y - event.clientY);
        if (x > 10 && x > y * 1.3) {
          event.currentTarget.setPointerCapture(event.pointerId);
          setProgress(
            Math.min(
              1,
              x / Math.max(56, Math.min(140, start.current.width * 0.38)),
            ),
          );
        }
      }}
      onPointerUp={(event) => {
        const origin = start.current;
        start.current = null;
        const dx = origin ? origin.x - event.clientX : 0;
        const dy = origin ? Math.abs(origin.y - event.clientY) : 0;
        if (Math.max(Math.abs(dx), dy) > 10) {
          event.preventDefault();
          suppressClick.current = true;
          if (dx >= 56 && dx > dy * 1.3) activate();
          else if (!committing.current) setProgress(0);
        } else if (!committing.current) setProgress(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        if (!committing.current) setProgress(0);
      }}
      onClick={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          suppressClick.current = false;
          return;
        }
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        setSize({ width: rect.width, height: rect.height });
        activate();
      }}
    >
      <span className="choice-link-copy">{copy}</span>
      <span className="choice-link-fill" aria-hidden="true" />
      <span
        className="choice-link-copy choice-link-copy-ink"
        aria-hidden="true"
      >
        {copy}
      </span>
      <span className="choice-link-arrow" aria-hidden="true">
        <Icon name="back" />
      </span>
    </MotionLink>
  );
}

export function ChoiceTotal({ value }: { value: number }) {
  return (
    <h2 className="choice-total" aria-live="polite" aria-atomic="true">
      <span>Стоимость подборки</span>
      <strong>{money(value)}</strong>
    </h2>
  );
}

export function UndoToast({
  name,
  wine,
  expiresAt,
  onUndo,
  onExpire,
}: {
  name: string;
  wine: boolean;
  expiresAt: number;
  onUndo: () => void;
  onExpire: () => void;
}) {
  const box = useRef<HTMLElement>(null),
    expire = useRef(onExpire);
  expire.current = onExpire;
  const [size, setSize] = useState({ width: 320, height: 80 });
  const [duration] = useState(() =>
    Math.max(0, Math.min(UNDO_DURATION_MS, expiresAt - Date.now())),
  );
  useLayoutEffect(() => {
    const update = () => {
      const el = box.current;
      if (el) setSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const timer = setTimeout(
      () => expire.current(),
      Math.max(0, expiresAt - Date.now()),
    );
    const check = () => {
      if (Date.now() >= expiresAt) expire.current();
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [expiresAt]);
  const left = 1,
    top = 1,
    right = size.width - 1,
    bottom = size.height - 1;
  const r = Math.min(19, (size.height - 2) / 2),
    x = right - r + r * Math.SQRT1_2,
    y = top + r - r * Math.SQRT1_2;
  const path = `M ${x} ${y} A ${r} ${r} 0 0 0 ${right - r} ${top} H ${left + r} A ${r} ${r} 0 0 0 ${left} ${top + r} V ${bottom - r} A ${r} ${r} 0 0 0 ${left + r} ${bottom} H ${right - r} A ${r} ${r} 0 0 0 ${right} ${bottom - r} V ${top + r} A ${r} ${r} 0 0 0 ${x} ${y} Z`;
  return (
    <aside
      ref={box}
      className="undo-toast"
      aria-label="Изменение подборки"
      style={{ "--undo-duration": `${duration}ms` } as CSSProperties}
    >
      <svg
        className="undo-toast-border"
        viewBox={`0 0 ${size.width} ${size.height}`}
        aria-hidden="true"
        focusable="false"
      >
        <path d={path} pathLength="100" strokeDasharray="100" />
      </svg>
      <div className="undo-toast-copy" role="status" aria-live="polite">
        <strong>{wine ? "Вино удалено" : "Блюдо удалено"}</strong>
        <span>{name}</span>
      </div>
      <button className="undo-toast-action" type="button" onClick={onUndo}>
        Отменить
      </button>
    </aside>
  );
}
