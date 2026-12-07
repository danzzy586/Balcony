import { RouteMotion } from "./motion.tsx";
import { BookingCalendar } from "./features/Calendar.tsx";
import { OrderDetails, OrderHistory } from "./features/Orders.tsx";
import { Login } from "./features/Auth.tsx";
import { requestKey } from "./api.ts";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "./motion.tsx";
import type { State } from "../shared/types.ts";
import {
  dateLabel,
  guestLabel,
  isUpcoming,
  bySlot,
} from "../shared/catalog.ts";
import { MenuPage, ItemDetails } from "./features/Menu.tsx";
import { Choices } from "./features/Choices.tsx";
import {
  Events,
  EventDetails,
  EventForm,
  RegistrationDetails,
  RegistrationList,
} from "./features/Events.tsx";
import {
  ProfilePage,
  ProfileForm,
  Settings,
  History,
  GuestCard,
  Chat,
  Help,
  Scanner,
} from "./features/Service.tsx";
import { loadState, request, RequestError } from "./api.ts";
import {
  Button,
  Header,
  Icon,
  Nav,
  Notice,
  Panel,
  Row,
  Stepper,
  Success,
} from "./ui.tsx";

type Context = {
  state: State;
  refresh: () => Promise<void>;
  mutate: <T>(
    path: string,
    method: string,
    body?: unknown,
    key?: string,
  ) => Promise<T>;
};
const AppContext = createContext<Context>(null!);
export const useApp = () => useContext(AppContext);
function Provider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null),
    [error, setError] = useState("");
  async function refresh() {
    setState(await loadState());
    setError("");
  }
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const resize = () =>
      document.documentElement.style.setProperty(
        "--viewport-height",
        viewport.height + "px",
      );
    resize();
    viewport.addEventListener("resize", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      document.documentElement.style.removeProperty("--viewport-height");
    };
  }, []);
  if (!state)
    return (
      <main className="app-shell without-nav">
        <section className="content">
          <h1>{error ? "Нет соединения" : "Загружаем данные"}</h1>
          {error ? (
            <Notice
              kind="error"
              retry={() => refresh().catch((e) => setError(e.message))}
            >
              {error}
            </Notice>
          ) : (
            <p role="status">Подготавливаем ваш вечер в BALCONY…</p>
          )}
        </section>
      </main>
    );
  async function mutate<T>(
    path: string,
    method: string,
    body?: unknown,
    key: string = requestKey(),
  ) {
    if (sessionStorage.getItem("balcony-fail-once")) {
      sessionStorage.removeItem("balcony-fail-once");
      throw new RequestError(
        "Нет соединения. Ваши данные формы сохранены. Повторите действие.",
        "NETWORK",
      );
    }
    const data = await request<T>(path, {
      method,
      body: body ?? {},
      csrf: state!.csrf,
      key,
    });
    await refresh();
    return data;
  }
  return (
    <AppContext.Provider value={{ state, refresh, mutate }}>
      {children}
    </AppContext.Provider>
  );
}
export function Screen({
  children,
  active = "user",
  nav = true,
  className = "",
}: {
  children: ReactNode;
  active?: "home" | "calendar" | "wine" | "heart" | "user";
  nav?: boolean;
  className?: string;
}) {
  const { state } = useApp();
  return (
    <main className={"app-shell " + (nav ? "" : "without-nav ") + className}>
      <div
        className="screen-scroll"
        tabIndex={0}
        role="region"
        aria-label="Содержимое экрана"
      >
        {children}
      </div>
      {nav && <Nav active={active} hasFavorites={state.favorites.length > 0} />}
    </main>
  );
}
function Gate({ children }: { children: ReactNode }) {
  const { state } = useApp();
  const location = useLocation();
  return state.guest.hasAccess ? (
    <>{children}</>
  ) : (
    <Navigate
      to={
        "/login?next=" + encodeURIComponent(location.pathname + location.search)
      }
      replace
    />
  );
}

function Home() {
  const { state } = useApp();
  const booking = state.bookings.filter(isUpcoming).sort(bySlot)[0];
  const tasting =
    state.events.find((e) => e.kind === "tasting") || state.events[0];
  return (
    <Screen active="home" className={booking ? "home-has-booking" : ""}>
      <div className="hero">
        <img
          src="/assets/45526.png"
          alt="Приватная терраса с видом на виноградники"
        />
        <div className="hero-shade" />
        <div className="brand">BALCONY</div>
        <div className="hero-greeting">
          <h1>Добрый вечер, {state.guest.name}</h1>
          <p>Стол для вашего вечера</p>
        </div>
      </div>
      <section className="booking-callout">
        {booking && (
          <Link
            to={"/bookings/" + booking.id}
            className="nearest nearest-prominent"
          >
            <span className="nearest-status">
              <Icon name="check" /> Ваша бронь подтверждена
            </span>
            <span className="nearest-date">
              {dateLabel(booking.date)} <strong>{booking.time}</strong>
            </span>
            <span className="nearest-place">
              {state.zones.find((z) => z.id === booking.zone)?.name} ·{" "}
              {guestLabel(booking.guests)}
            </span>
            <span className="nearest-open">
              Открыть бронь <Icon name="chevron" />
            </span>
          </Link>
        )}
        <Link
          className={"button " + (booking ? "secondary" : "primary")}
          to="/booking"
        >
          {booking ? "Забронировать ещё стол" : "Забронировать стол"}
        </Link>
        {!booking && (
          <p className="caption">
            Выберите место, где ваш вечер станет особенным.
          </p>
        )}
      </section>
      <section className="home-section home-events">
        <div className="section-title">
          <h2>Ближайшие события</h2>
          <Link className="home-events-all" to="/events">
            Вся афиша
            <Icon name="chevron" />
          </Link>
        </div>
        {tasting ? (
          <Link to={"/events/" + tasting.id}>
            <img
              className="event-strip home-event-image"
              src={tasting.image}
              alt={tasting.title}
            />
            <p className="home-event-caption">
              {tasting.title} · {dateLabel(tasting.date)}, {tasting.time}
            </p>
          </Link>
        ) : (
          <Notice>Ближайшие события скоро появятся в афише.</Notice>
        )}
      </section>
      <section className="home-section home-more">
        <h2>Выбор сомелье</h2>
        <Panel>
          <h2>Саперави</h2>
          <p className="muted">Badagoni · Кахетия, Грузия</p>
          <p>Сухое, насыщенное, с нотами тёмных ягод.</p>
          <Link className="button secondary" to="/menu?tab=wine">
            Посмотреть меню
          </Link>
        </Panel>
        <Link className="menu-plate" to="/menu">
          <h1>Меню и вино</h1>
          <p>Сезонная карта и винная подборка</p>
        </Link>
        <Row
          title="Карта гостя"
          detail="Уровень «Гость» · 240 баллов"
          to="/card"
        />
        <Row
          title="Связаться с рестораном"
          detail="Администратор BALCONY"
          to="/chat"
        />
      </section>
    </Screen>
  );
}

function BookingForm() {
  const { state, mutate } = useApp(),
    nav = useNavigate(),
    params = useParams();
  const old = state.bookings.find((b) => b.id === params.id);
  const [zone, setZone] = useState(old?.zone || "hall"),
    [date, setDate] = useState(old?.date || state.dates[2]),
    [time, setTime] = useState(old?.time || "20:00"),
    [guests, setGuests] = useState(old?.guests || 2),
    [note, setNote] = useState(old?.note || ""),
    [slots, setSlots] = useState<
      { time: string; remaining: number; blocked: number }[]
    >([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const location = useLocation();
  const picker = new URLSearchParams(location.search).has("calendar");
  function closeCalendar() {
    if (location.state?.bookingCalendar) nav(-1);
    else nav(location.pathname, { replace: true, motion: "back" });
  }
  const [checking, setChecking] = useState(true),
    [availabilityError, setAvailabilityError] = useState(""),
    [availabilityRevision, setAvailabilityRevision] = useState(0);
  const key = useRef(requestKey()),
    place = state.zones.find((z) => z.id === zone)!;
  useEffect(() => {
    let active = true;
    setChecking(true);
    setSlots([]);
    setAvailabilityError("");
    setError("");
    request<typeof slots>(
      "/availability?date=" +
        date +
        "&zone=" +
        zone +
        (old ? "&booking=" + old.id : ""),
    )
      .then((s) => {
        if (active) setSlots(s);
      })
      .catch((e) => {
        if (active) setAvailabilityError(e.message);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [date, zone, availabilityRevision, old?.id]);
  const availableSlots = slots.filter(
    (s) => !s.blocked && s.remaining >= guests,
  );
  const selectedSlot = availableSlots.find((s) => s.time === time);
  function changeZone(id: string) {
    const z = state.zones.find((z) => z.id === id)!;
    setZone(id);
    setGuests((n) => Math.min(n, z.limit));
    setError("");
    key.current = requestKey();
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result = await mutate<{ id: string }>(
        old ? "/bookings/" + old.id : "/bookings",
        old ? "PATCH" : "POST",
        { zone, date, time, guests, note },
        key.current,
      );
      nav("/bookings/" + result.id + "?success=" + (old ? "changed" : "new"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (picker)
    return (
      <BookingCalendar
        dates={state.dates}
        value={date}
        onBack={closeCalendar}
        onSelect={(d) => {
          setDate(d);
          closeCalendar();
          key.current = requestKey();
        }}
      />
    );
  return (
    <Screen active="calendar" nav={!old}>
      <section className="content">
        <Header title={old ? "Изменить бронь" : "Бронирование"} back />
        <section className="field">
          <h2>Где будете сидеть</h2>
          <div className="zone-grid">
            {state.zones.map((z) => (
              <button
                type="button"
                key={z.id}
                className={"chip " + (zone === z.id ? "selected" : "")}
                aria-pressed={zone === z.id}
                onClick={() => changeZone(z.id)}
              >
                {z.name}
              </button>
            ))}
          </div>
          <Panel className="zone-photo">
            <img src={place.image} alt={place.name} />
            <div>
              <h2>{place.name}</h2>
              <p className="muted">{place.description}</p>
            </div>
          </Panel>
        </section>
        <section className="field">
          <div className="section-title">
            <h2>Дата</h2>
            <span className="accent">{dateLabel(date)}</span>
          </div>
          <div className="chips">
            {state.dates.slice(0, 3).map((d) => (
              <button
                className={"chip " + (date === d ? "selected" : "")}
                key={d}
                onClick={() => {
                  setDate(d);
                  key.current = requestKey();
                }}
              >
                {dateLabel(d)}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              onClick={() =>
                nav("?calendar=1", { state: { bookingCalendar: true } })
              }
            >
              Выбрать дату
            </button>
          </div>
          {!checking && !availabilityError && !availableSlots.length && (
            <Notice>
              На {dateLabel(date)} мест для вашей компании нет. Выберите другую
              дату или зону.
            </Notice>
          )}
        </section>
        <section className="field">
          <h2>Время</h2>
          {checking && (
            <p className="caption" role="status">
              Проверяем свободное время…
            </p>
          )}
          {availabilityError && (
            <Notice
              kind="error"
              retry={() => setAvailabilityRevision((n) => n + 1)}
            >
              {availabilityError}
            </Notice>
          )}
          <div className="time-grid">
            {state.times.map((t) => {
              const s = slots.find((s) => s.time === t);
              return (
                <button
                  className={"chip " + (time === t ? "selected" : "")}
                  key={t}
                  aria-pressed={time === t}
                  disabled={
                    checking || !s || Boolean(s.blocked || s.remaining < guests)
                  }
                  onClick={() => {
                    setTime(t);
                    key.current = requestKey();
                  }}
                >
                  {t}
                </button>
              );
            })}
          </div>
          {!checking &&
            !availabilityError &&
            availableSlots.length > 0 &&
            !selectedSlot && (
              <p className="caption">Выберите доступное время.</p>
            )}
        </section>
        <Stepper
          label="Количество гостей"
          value={guests}
          max={place.limit}
          onChange={(n) => {
            setGuests(n);
            key.current = requestKey();
          }}
        />
        <p className="caption">
          {place.name} · от 1 до {place.limit} гостей
        </p>
        <label className="field">
          Пожелания
          <textarea
            placeholder="Например, стол у окна"
            maxLength={500}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              key.current = requestKey();
            }}
          />
        </label>
        {error && (
          <Notice kind="error" retry={submit}>
            {error}
          </Notice>
        )}
        <Button disabled={busy || checking || !selectedSlot} onClick={submit}>
          {busy
            ? "Проверяем и сохраняем…"
            : old
              ? "Сохранить изменения"
              : "Продолжить"}
        </Button>
      </section>
    </Screen>
  );
}
function BookingDetails() {
  const { state, mutate } = useApp(),
    { id } = useParams(),
    loc = useLocation(),
    nav = useNavigate();
  const booking = state.bookings.find((b) => b.id === id);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const key = useRef(requestKey());
  if (!booking) return <Missing />;
  const z = state.zones.find((z) => z.id === booking.zone)!;
  const success = new URLSearchParams(loc.search).get("success");
  async function cancel() {
    setBusy(true);
    try {
      await mutate("/bookings/" + id + "/cancel", "POST", {}, key.current);
      setConfirm(false);
      nav("/bookings/" + id + "?success=cancelled", { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen active="calendar" nav={false}>
      <section
        className={"content " + (success && !confirm ? "success-page" : "")}
      >
        {(!success || confirm) && (
          <Header title={confirm ? "Отменить бронь?" : "Моя бронь"} />
        )}
        {success && !confirm && (
          <Success
            title={
              booking.status === "cancelled"
                ? "Бронь отменена"
                : success === "changed"
                  ? "Изменения сохранены"
                  : "Стол забронирован"
            }
          >
            <p className="muted">
              {booking.status === "cancelled"
                ? "Места снова доступны для бронирования."
                : "Будем рады видеть вас в BALCONY."}
            </p>
          </Success>
        )}
        <Panel>
          <Row title="Дата" detail={dateLabel(booking.date)} />
          <Row title="Время" detail={booking.time} />
          <Row title="Гостей" detail={guestLabel(booking.guests)} />
          <Row title="Зона" detail={z.name} />
          {booking.note && <Row title="Пожелание" detail={booking.note} />}
          <p className="caption">
            {booking.status === "confirmed" ? "Подтверждена" : "Отменена"}
          </p>
        </Panel>
        {error && <Notice kind="error">{error}</Notice>}
        {booking.status === "confirmed" &&
          (confirm ? (
            <>
              <p>Стол будет доступен другим гостям.</p>
              <Button variant="danger" disabled={busy} onClick={cancel}>
                Отменить бронь
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                Сохранить бронь
              </Button>
            </>
          ) : (
            <>
              <Link className="button primary" to={"/bookings/" + id + "/edit"}>
                Изменить бронь
              </Link>
              <Button
                variant="secondary"
                onClick={() => downloadCalendar(booking, z.name)}
              >
                Добавить в календарь
              </Button>
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Отменить бронь
              </Button>
            </>
          ))}
        <Link className="button secondary" to="/">
          На главную
        </Link>
        <Link className="button text" to="/profile/bookings">
          Мои брони
        </Link>
      </section>
    </Screen>
  );
}
export function downloadCalendar(
  data: { date: string; time: string },
  title: string,
) {
  const start = new Date(data.date + "T" + data.time + ":00+03:00"),
    end = new Date(start.getTime() + 2 * 3600000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replaceAll("-", "")
      .replaceAll(":", "")
      .replace(/\.\d{3}Z$/, "Z");
  const text = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BALCONY//RU",
    "BEGIN:VEVENT",
    "UID:" + requestKey() + "@balcony",
    "DTSTAMP:" + fmt(new Date()),
    "DTSTART:" + fmt(start),
    "DTEND:" + fmt(end),
    "SUMMARY:BALCONY — " + title.replace(/[\r\n]/g, " "),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([text], { type: "text/calendar;charset=utf-8" }),
    );
  a.href = url;
  a.download = "BALCONY.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function BookingList() {
  const { state } = useApp();
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title="Мои брони" />
        {state.bookings.length ? (
          state.bookings.map((b) => (
            <Row
              key={b.id}
              to={"/bookings/" + b.id}
              title={dateLabel(b.date) + " · " + b.time}
              detail={`${guestLabel(b.guests)} · ${state.zones.find((z) => z.id === b.zone)?.name} · ${b.status === "confirmed" ? "Подтверждена" : "Отменена"}`}
            />
          ))
        ) : (
          <Notice>Ближайших броней пока нет.</Notice>
        )}
        <Link className="button primary" to="/booking">
          Забронировать стол
        </Link>
      </section>
    </Screen>
  );
}
function Missing() {
  return (
    <Screen>
      <section className="content">
        <Header title="Страница не найдена" />
        <p>Проверьте ссылку или вернитесь на главную.</p>
        <Link className="button primary" to="/">
          На главную
        </Link>
      </section>
    </Screen>
  );
}
function Router() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/scan" element={<Scanner />} />
      <Route path="/help" element={<Help />} />
      <Route path="/help/:topic" element={<Help />} />
      <Route
        path="/"
        element={
          <Gate>
            <Home />
          </Gate>
        }
      />
      <Route
        path="/booking"
        element={
          <Gate>
            <BookingForm />
          </Gate>
        }
      />
      <Route
        path="/bookings/:id"
        element={
          <Gate>
            <BookingDetails />
          </Gate>
        }
      />
      <Route
        path="/bookings/:id/edit"
        element={
          <Gate>
            <BookingForm />
          </Gate>
        }
      />
      <Route
        path="/profile"
        element={
          <Gate>
            <ProfilePage />
          </Gate>
        }
      />
      <Route
        path="/profile/bookings"
        element={
          <Gate>
            <BookingList />
          </Gate>
        }
      />
      <Route
        path="/profile/events"
        element={
          <Gate>
            <RegistrationList />
          </Gate>
        }
      />
      <Route
        path="/profile/settings"
        element={
          <Gate>
            <Settings />
          </Gate>
        }
      />
      <Route
        path="/profile/history"
        element={
          <Gate>
            <History />
          </Gate>
        }
      />
      <Route
        path="/profile/:section"
        element={
          <Gate>
            <ProfileForm />
          </Gate>
        }
      />
      <Route
        path="/menu"
        element={
          <Gate>
            <MenuPage />
          </Gate>
        }
      />
      <Route
        path="/menu/:id"
        element={
          <Gate>
            <ItemDetails />
          </Gate>
        }
      />
      <Route
        path="/favorites"
        element={
          <Gate>
            <MenuPage />
          </Gate>
        }
      />
      <Route
        path="/choices"
        element={
          <Gate>
            <Choices />
          </Gate>
        }
      />
      <Route
        path="/orders"
        element={
          <Gate>
            <OrderHistory />
          </Gate>
        }
      />
      <Route
        path="/orders/:id"
        element={
          <Gate>
            <OrderDetails />
          </Gate>
        }
      />
      <Route
        path="/events"
        element={
          <Gate>
            <Events />
          </Gate>
        }
      />
      <Route
        path="/events/:id"
        element={
          <Gate>
            <EventDetails />
          </Gate>
        }
      />
      <Route
        path="/events/:id/register"
        element={
          <Gate>
            <EventForm />
          </Gate>
        }
      />
      <Route
        path="/registrations/:id"
        element={
          <Gate>
            <RegistrationDetails />
          </Gate>
        }
      />
      <Route
        path="/card"
        element={
          <Gate>
            <GuestCard />
          </Gate>
        }
      />
      <Route
        path="/chat"
        element={
          <Gate>
            <Chat />
          </Gate>
        }
      />
      <Route
        path="/registrations/:registrationId/edit"
        element={
          <Gate>
            <EventForm />
          </Gate>
        }
      />
      <Route
        path="/search"
        element={
          <Gate>
            <MenuPage />
          </Gate>
        }
      />
      <Route path="*" element={<Missing />} />
    </Routes>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Provider>
        <RouteMotion>
          <Router />
        </RouteMotion>
      </Provider>
    </BrowserRouter>
  );
}
