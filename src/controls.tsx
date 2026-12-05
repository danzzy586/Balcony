import { useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { MotionLink, useMotionNavigate } from "./motion.tsx";
import { Icon, IconButton } from "./ui.tsx";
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
  const start = useRef<{ x: number; y: number } | null>(null),
    suppressClick = useRef(false);
  const [distance, setDistance] = useState(0);
  return (
    <MotionLink
      to={to}
      className={"choice-link " + (distance ? "is-dragging" : "")}
      style={
        {
          "--swipe-distance": `${Math.min(distance, 64) / 4}px`,
        } as CSSProperties
      }
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        start.current = { x: event.clientX, y: event.clientY };
        suppressClick.current = false;
      }}
      onPointerMove={(event) => {
        if (!start.current) return;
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
        setDistance(0);
        if (
          origin &&
          origin.x - event.clientX >= 56 &&
          origin.x - event.clientX > Math.abs(origin.y - event.clientY) * 1.3
        ) {
          event.preventDefault();
          suppressClick.current = true;
          navigate(to);
        }
      }}
      onPointerCancel={() => {
        start.current = null;
        setDistance(0);
      }}
      onClick={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          suppressClick.current = false;
        }
      }}
    >
      <span className="choice-link-copy">
        <span className="choice-link-tag">Ваш выбор</span>
        <span className="choice-link-title">{title}</span>
        <span className="choice-link-detail">{detail}</span>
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
  onUndo,
  onClose,
}: {
  name: string;
  wine: boolean;
  onUndo: () => void;
  onClose: () => void;
}) {
  return (
    <aside className="undo-toast" aria-label="Изменение подборки">
      <div className="undo-toast-copy" role="status" aria-live="polite">
        <strong>{wine ? "Вино удалено" : "Блюдо удалено"}</strong>
        <span>{name}</span>
      </div>
      <button className="undo-toast-action" type="button" onClick={onUndo}>
        Отменить
      </button>
      <IconButton name="close" label="Закрыть уведомление" onClick={onClose} />
    </aside>
  );
}
