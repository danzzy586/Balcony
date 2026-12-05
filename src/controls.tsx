import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { MotionLink, useMotionNavigate } from "./motion.tsx";
import { Icon } from "./ui.tsx";
import { choiceSwipe, UNDO_DURATION_MS } from "./interaction.ts";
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
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const link = useRef<HTMLAnchorElement>(null);
  const [distance, setDistance] = useState(0),
    [completing, setCompleting] = useState(false),
    [cover, setCover] = useState(false);
  const [size, setSize] = useState({ width: 358, height: 168 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.target.clientWidth,
        height: entry.target.clientHeight,
      });
    });
    observer.observe(link.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );
  function activate() {
    if (committing.current) return;
    committing.current = true;
    setCompleting(true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigate(to);
      return;
    }
    setDistance(size.width * 0.6);
    timers.current.push(setTimeout(() => setCover(true), 140));
    timers.current.push(setTimeout(() => navigate(to), 340));
  }
  const pull = choiceSwipe(size.width, distance, 0).pull;
  const radius = cover ? Math.hypot(size.width, size.height) : size.height / 2;
  const cx = size.width - pull,
    cy = size.height / 2;
  const circle = `M ${cx - radius} ${cy} a ${radius} ${radius} 0 1 0 ${radius * 2} 0 a ${radius} ${radius} 0 1 0 ${-radius * 2} 0 Z`;
  // The circle keeps its radius; only the trailing neck bends and narrows.
  const neck = `M ${size.width} 0 C ${size.width - pull * 0.15} 0 ${cx + radius * 0.85} ${cy - radius * 0.5} ${cx + radius * 0.6} ${cy - radius * 0.8} Q ${cx + radius * 0.2} ${cy} ${cx + radius * 0.6} ${cy + radius * 0.8} C ${cx + radius * 0.85} ${cy + radius * 0.5} ${size.width - pull * 0.15} ${size.height} ${size.width} ${size.height} Z`;
  const copy = (
    <>
      <span className="choice-link-tag">Ваш выбор</span>
      <span className="choice-link-title">{title}</span>
      <span className="choice-link-detail">{detail}</span>
    </>
  );
  return (
    <MotionLink
      ref={link}
      to={to}
      className={
        "choice-link " +
        (distance && !completing ? "is-dragging " : "") +
        (completing ? "is-completing" : "")
      }
      style={
        {
          "--choice-clip": `path("${circle} ${neck}")`,
          "--swipe-distance": `${Math.min(1, distance / (size.width * 0.6)) * 16}px`,
          "--drop-x": `${cx - size.height / 2 - 18}px`,
          "--drop-y": `${cy - 10}px`,
          "--drop-scale": Math.max(
            0,
            Math.min(1, (distance / size.width - 0.5) / 0.1),
          ),
          "--drop-flight": `${-size.width * 0.4}px`,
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
          setDistance(x);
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
          if (origin && choiceSwipe(origin.width, dx, dy).complete) activate();
          else if (!committing.current) setDistance(0);
        } else if (!committing.current) setDistance(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        if (!committing.current) setDistance(0);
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
      <span className="choice-link-droplet" aria-hidden="true" />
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
    const el = box.current!;
    const shell = el.closest<HTMLElement>(".app-shell")!;
    const scroll = el.closest<HTMLElement>(".screen-scroll")!;
    const content = scroll.querySelector<HTMLElement>(".choice-content")!;
    let lifted: HTMLElement | null = null;
    const lift = (block: HTMLElement | null) => {
      if (lifted !== block) {
        lifted?.style.removeProperty("margin-top");
        lifted = block;
      }
      lifted?.style.setProperty("margin-top", `${el.clientHeight + 12}px`);
      content.classList.toggle("has-block-toast", Boolean(lifted));
    };
    const update = () => {
      setSize((current) =>
        current.width === el.clientWidth && current.height === el.clientHeight
          ? current
          : { width: el.clientWidth, height: el.clientHeight },
      );
      content.style.setProperty("--undo-space", `${el.clientHeight + 12}px`);
      const bounds = shell.getBoundingClientRect();
      const viewport = scroll.getBoundingClientRect();
      const buttons = Array.from(
        content.querySelectorAll(".flow-actions > .button"),
      );
      const visibleButton = buttons.find((button) => {
        const r = button.getBoundingClientRect();
        return r.bottom > viewport.top && r.top < viewport.bottom - 12;
      });
      const footer = (visibleButton || buttons[0]).getBoundingClientRect();
      let anchor = viewport.bottom - 16;
      let docked = false;
      let dockedTop = false;
      if (footer.top < viewport.bottom - 12 && footer.bottom > viewport.top) {
        lift(null);
        anchor = footer.top - 12;
        if (anchor - el.clientHeight < viewport.top + 12) {
          docked = true;
          dockedTop = true;
        }
      } else {
        const cards = Array.from(
          content.querySelectorAll<HTMLElement>(":scope > .choice-item"),
        );
        const bottomCard = cards.findLast((card) => {
          const r = card.getBoundingClientRect();
          const top = r.top - (card === lifted ? el.clientHeight + 12 : 0);
          return (
            top >= viewport.top + el.clientHeight + 24 &&
            top < viewport.bottom - 12 &&
            top + el.clientHeight <= bounds.bottom - 16 &&
            r.bottom > viewport.top + viewport.height / 2
          );
        });
        const blocks = bottomCard
          ? [bottomCard]
          : content.querySelectorAll<HTMLElement>(
              ":scope > .choice-total, :scope > .notice",
            );
        let next: HTMLElement | null = null;
        for (const block of blocks) {
          const rect = block.getBoundingClientRect();
          const top = rect.top - (block === lifted ? el.clientHeight + 12 : 0);
          if (
            top >= viewport.top + el.clientHeight + 24 &&
            top < viewport.bottom - 12 &&
            top + el.clientHeight <= bounds.bottom - 16
          )
            next = block;
        }
        lift(next);
        if (next) anchor = next.getBoundingClientRect().top - 12;
        else docked = true;
      }
      shell.classList.toggle("toast-docked", docked);
      shell.classList.toggle("toast-docked-top", dockedTop);
      shell.style.setProperty(
        "--toast-dock-space",
        `${el.clientHeight + 32}px`,
      );
      if (docked) {
        el.style.bottom = dockedTop
          ? "auto"
          : "calc(16px + env(safe-area-inset-bottom))";
        return;
      }
      const top = Math.max(viewport.top + 12, anchor - el.clientHeight);
      el.style.bottom = `${Math.max(16, bounds.bottom - top - el.clientHeight)}px`;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    observer.observe(content);
    observer.observe(shell);
    observer.observe(scroll);
    scroll.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      scroll.removeEventListener("scroll", update);
      lift(null);
      shell.classList.remove("toast-docked");
      shell.classList.remove("toast-docked-top");
      shell.style.removeProperty("--toast-dock-space");
      content.style.removeProperty("--undo-space");
    };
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
