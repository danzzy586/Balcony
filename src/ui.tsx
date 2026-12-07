import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "./motion.tsx";
const icons = {
  close: "close.svg",
  trash: "trash.svg",
  home: "abc22.svg",
  calendar: "baf18.svg",
  wine: "47ae4.svg",
  user: "9808d.svg",
  back: "dc28b.svg",
  plus: "1b5e7.svg",
  minus: "9418b.svg",
  search: "617f1.svg",
  filter: "206b8.svg",
  heart: "18bb6.svg",
  heartSaved: "b2109.svg",
  chat: "79e4b.svg",
  bell: "15e5b.svg",
  card: "b0d35.svg",
  booking: "e051d.svg",
  chevron: "fe583.svg",
  qr: "a0cf6.svg",
  send: "31dfd.svg",
  edit: "6f81f.svg",
  share: "c0720.svg",
  check: "86596.svg",
};
export type IconName = keyof typeof icons;
export function Icon({ name }: { name: IconName }) {
  return (
    <img
      className="icon"
      src={"/assets/" + icons[name]}
      width={name === "search" || name === "chevron" ? 20 : 24}
      height={name === "search" || name === "chevron" ? 20 : 24}
      alt=""
      aria-hidden="true"
    />
  );
}
export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "text" | "danger";
}) {
  return (
    <button className={`button ${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
export function IconButton({
  name,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  name: IconName;
  label: string;
}) {
  return (
    <button className="icon-button" aria-label={label} {...props}>
      <Icon name={name} />
    </button>
  );
}
export function Header({
  title,
  back = true,
  action,
  glass = false,
  onBack,
}: {
  title: string;
  back?: boolean;
  action?: ReactNode;
  glass?: boolean;
  onBack?: () => void;
}) {
  const nav = useNavigate();
  return (
    <header className={"header " + (glass ? "glass-header" : "")}>
      {back && (
        <IconButton
          name="back"
          className="icon-button back-button"
          label="Назад"
          onClick={
            onBack ||
            (() => (window.history.state?.idx > 0 ? nav(-1) : nav("/")))
          }
        />
      )}
      {title && <h1>{title}</h1>}
      {action}
    </header>
  );
}
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={"panel " + className}>{children}</div>;
}
export function Row({
  title,
  detail,
  to,
  onClick,
}: {
  title: string;
  detail?: ReactNode;
  to?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span>{title}</span>
      {detail && <small>{detail}</small>}
    </>
  );
  return to ? (
    <Link className="list-row" to={to}>
      {body}
    </Link>
  ) : onClick ? (
    <button className="list-row" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="list-row">{body}</div>
  );
}
export function Notice({
  children,
  kind = "info",
  retry,
  className = "",
}: {
  children: ReactNode;
  kind?: "error" | "info";
  retry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={"notice " + kind + (retry ? " has-retry " : " ") + className}
      role={kind === "error" ? "alert" : "status"}
    >
      <div className="notice-copy">{children}</div>
      {retry && (
        <Button variant="text" onClick={retry}>
          Повторить
        </Button>
      )}
    </div>
  );
}
export function Stepper({
  label,
  value,
  max,
  onChange,
  compact = false,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={compact ? "stepper-compact" : "field"}
      role="group"
      aria-label={label}
    >
      <h2 className={compact ? "sr-only" : undefined}>{label}</h2>
      <div className="stepper">
        <IconButton
          name="minus"
          label={"Уменьшить — " + label.toLowerCase()}
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
        />
        <output aria-live="polite">
          {value}{" "}
          {label.includes("порций")
            ? value === 1
              ? "порция"
              : value < 5
                ? "порции"
                : "порций"
            : value === 1
              ? "гость"
              : value < 5
                ? "гостя"
                : "гостей"}
        </output>
        <IconButton
          name="plus"
          label={"Увеличить — " + label.toLowerCase()}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        />
      </div>
    </div>
  );
}
export function Success({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="success">
      <img
        className="success-check"
        src="/assets/86596.svg"
        width="66"
        height="66"
        alt=""
        aria-hidden="true"
      />
      {title && <h1>{title}</h1>}
      {children}
    </section>
  );
}
export function Nav({
  active,
  hasFavorites = false,
}: {
  active: "home" | "calendar" | "wine" | "heart" | "user";
  hasFavorites?: boolean;
}) {
  const links = [
    ["home", "/", "Главная"],
    ["calendar", "/booking", "Бронирование"],
    ["wine", "/menu", "Меню и вино"],
    ["heart", "/favorites", "Избранное"],
    ["user", "/profile", "Профиль"],
  ] as const;
  return (
    <nav className="bottom-nav" aria-label="Основные разделы">
      {links.map(([name, to, label]) => (
        <Link
          aria-label={label}
          aria-current={active === name ? "page" : undefined}
          className={active === name ? "active" : ""}
          key={name}
          to={to}
        >
          <span className="nav-icon">
            <Icon name={name} />
            {name === "heart" && hasFavorites && (
              <span className="nav-favorite-dot" aria-hidden="true" />
            )}
          </span>
          {active === name && (
            <>
              <span className="nav-label-full">{label}</span>
              <span className="nav-label-short" aria-hidden="true">
                {name === "calendar"
                  ? "Бронь"
                  : name === "wine"
                    ? "Меню"
                    : label}
              </span>
            </>
          )}
        </Link>
      ))}
    </nav>
  );
}
