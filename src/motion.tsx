import { motionMilliseconds } from "./motion-timing.ts";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import type { ReactNode, Ref } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import type { LinkProps, NavigateOptions, To } from "react-router-dom";

type Direction = "forward" | "back";
const MotionContext = createContext<(direction?: Direction) => void>(() => {});
const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function pageKey(pathname: string, search: string) {
  const query = new URLSearchParams(search);
  return (
    pathname +
    (pathname === "/choices" && (query.has("edit") || query.has("add"))
      ? "/edit"
      : pathname === "/login"
        ? "/" + (query.get("method") || "phone")
        : (pathname === "/booking" || pathname.endsWith("/edit")) &&
            query.has("calendar")
          ? "/calendar"
          : "")
  );
}

// One inert, opaque copy preserves the departing page without mounting a second React tree.
export function RouteMotion({ children }: { children: ReactNode }) {
  const location = useLocation(),
    navigationType = useNavigationType();
  const stage = useRef<HTMLDivElement>(null);
  const snapshot = useRef<{
    node: HTMLElement;
    direction: Direction;
  } | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const positions = useRef(new Map<string, number>());
  const current = useRef(location);
  const historyIndex = useRef(Number(window.history.state?.idx || 0));
  const previousPage = useRef(pageKey(location.pathname, location.search));
  const prepare = useCallback((direction: Direction = "forward") => {
    cleanup.current();
    snapshot.current?.node.remove();
    snapshot.current = null;
    const live = stage.current?.querySelector<HTMLElement>(
      ".app-shell:not(.route-snapshot)",
    );
    if (!live) return;
    const scroll = live.querySelector<HTMLElement>(".screen-scroll");
    positions.current.set(current.current.key, scroll?.scrollTop || 0);
    if (reducedMotion()) return;
    const node = live.cloneNode(true) as HTMLElement;
    node.classList.add("route-snapshot");
    node.setAttribute("aria-hidden", "true");
    node.inert = true;
    node.removeAttribute("id");
    node.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    const hero = live.querySelector<HTMLElement>(".hero > img");
    const frozenHero = node.querySelector<HTMLElement>(".hero > img");
    if (hero && frozenHero) {
      frozenHero.style.animation = "none";
      frozenHero.style.transform = getComputedStyle(hero).transform;
    }
    const countdown = live.querySelector<SVGElement>(".undo-toast-border path");
    const frozenCountdown = node.querySelector<SVGElement>(
      ".undo-toast-border path",
    );
    if (countdown && frozenCountdown) {
      frozenCountdown.style.animation = "none";
      frozenCountdown.style.strokeDashoffset =
        getComputedStyle(countdown).strokeDashoffset;
    }
    const originals = live.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >("input, textarea, select");
    node
      .querySelectorAll<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >("input, textarea, select")
      .forEach((field, i) => {
        field.value = originals[i].value;
        if (
          field instanceof HTMLInputElement &&
          originals[i] instanceof HTMLInputElement
        )
          field.checked = originals[i].checked;
      });
    stage.current!.appendChild(node);
    const copyScroll = node.querySelector<HTMLElement>(".screen-scroll");
    if (copyScroll) copyScroll.scrollTop = scroll?.scrollTop || 0;
    snapshot.current = { node, direction };
  }, []);
  useEffect(() => {
    const onPop = (event: PopStateEvent) =>
      prepare(
        Number(event.state?.idx || 0) < historyIndex.current
          ? "back"
          : "forward",
      );
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      cleanup.current();
      snapshot.current?.node.remove();
    };
  }, [prepare]);
  useLayoutEffect(() => {
    const key = pageKey(location.pathname, location.search);
    const changed = key !== previousPage.current;
    const live = stage.current?.querySelector<HTMLElement>(
      ".app-shell:not(.route-snapshot)",
    );
    const previous = snapshot.current;
    snapshot.current = null;
    if (changed && live) {
      const scroll = live.querySelector<HTMLElement>(".screen-scroll");
      if (scroll)
        scroll.scrollTop =
          navigationType === "POP"
            ? positions.current.get(location.key) || 0
            : 0;
    }
    current.current = location;
    historyIndex.current = Number(window.history.state?.idx || 0);
    previousPage.current = key;
    if (!changed || !live || !previous || reducedMotion() || !live.animate) {
      previous?.node.remove();
      return;
    }
    const back = previous.direction === "back";
    live.classList.add("route-live");
    live.style.zIndex = back ? "1" : "2";
    previous.node.style.zIndex = back ? "2" : "1";
    const style = getComputedStyle(stage.current!);
    const timing = {
      duration: motionMilliseconds(style.getPropertyValue("--motion-page")),
      easing:
        style.getPropertyValue("--ease-page").trim() ||
        "cubic-bezier(0.22, 1, 0.36, 1)",
    };
    stage.current!.dataset.motionDirection = back ? "back" : "forward";
    stage.current!.dataset.motionState = "running";
    stage.current!.dataset.motionDuration = String(timing.duration);
    const incoming = live.animate(
      [
        { transform: `translateX(${back ? "-24%" : "100%"})` },
        { transform: "translateX(0)" },
      ],
      timing,
    );
    const outgoing = previous.node.animate(
      [
        { transform: "translateX(0)" },
        { transform: `translateX(${back ? "100%" : "-24%"})` },
      ],
      timing,
    );
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      stage.current?.setAttribute("data-motion-state", "idle");
      incoming.cancel();
      outgoing.cancel();
      previous.node.remove();
      live.classList.remove("route-live");
      live.style.removeProperty("z-index");
    };
    cleanup.current = finish;
    Promise.all([incoming.finished, outgoing.finished]).then(finish, finish);
  }, [location, navigationType]);
  return (
    <MotionContext.Provider value={prepare}>
      <div className="route-stage" ref={stage}>
        {children}
      </div>
    </MotionContext.Provider>
  );
}
export function useMotionNavigate() {
  const navigate = useNavigate(),
    prepare = useContext(MotionContext);
  return useCallback(
    (to: To | number, options?: NavigateOptions & { motion?: Direction }) => {
      prepare(
        options?.motion ||
          (typeof to === "number" && to < 0 ? "back" : "forward"),
      );
      if (typeof to === "number") return navigate(to);
      const { motion: _motion, ...rest } = options || {};
      return navigate(to, rest);
    },
    [navigate, prepare],
  );
}
export function MotionLink({
  onClick,
  ...props
}: LinkProps & { ref?: Ref<HTMLAnchorElement> }) {
  const prepare = useContext(MotionContext);
  return (
    <Link
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (
          !event.defaultPrevented &&
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          (!props.target || props.target === "_self")
        )
          prepare();
      }}
    />
  );
}
