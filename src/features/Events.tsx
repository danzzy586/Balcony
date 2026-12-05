import { Favorite } from "./Menu.tsx";
import { requestKey } from "../api.ts";
import { useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "../motion.tsx";
import { downloadCalendar, Screen, useApp } from "../App.tsx";
import {
  Button,
  Header,
  IconButton,
  Notice,
  Panel,
  Row,
  Stepper,
  Success,
} from "../ui.tsx";
import { dateLabel, guestLabel, money } from "../../shared/catalog.ts";

export function Events() {
  const { state } = useApp();
  const [category, setCategory] = useState("Все");
  const events = state.events.filter(
    (e) => category === "Все" || e.category === category,
  );
  return (
    <Screen active="home">
      <section className="content">
        <Header title="Афиша" back={false} />
        <div className="chips">
          {["Все", "Дегустации", "Ужины", "Музыка"].map((c) => (
            <button
              className={"chip " + (c === category ? "selected" : "")}
              key={c}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {events.length ? (
          events.map((e) => (
            <Panel className="event-card" key={e.id}>
              <Link to={"/events/" + e.id}>
                <img src={e.image} alt={e.title} />
                <div>
                  <p className="caption">{e.category}</p>
                  <h2>{e.title}</h2>
                  <p className="muted">{e.description}</p>
                  <p className="accent">
                    {dateLabel(e.date)} · {e.time}
                  </p>
                </div>
              </Link>
              <Link className="button secondary" to={"/events/" + e.id}>
                Подробнее
              </Link>
            </Panel>
          ))
        ) : (
          <Notice>Ближайших событий пока нет.</Notice>
        )}
      </section>
    </Screen>
  );
}
export function EventDetails() {
  const { state } = useApp(),
    { id } = useParams();
  const event = state.events.find((e) => e.id === id);
  const [message, setMessage] = useState("");
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: event!.title, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        setMessage("Ссылка скопирована.");
      }
    } catch {
      setMessage("Ссылку можно скопировать из адресной строки браузера.");
    }
  }
  if (!event) return <Events />;
  const registration = state.registrations.find(
    (r) => r.event_id === id && r.status !== "cancelled",
  );
  return (
    <Screen active="home" nav={false}>
      <section className="content">
        <Header
          title=""
          glass
          action={
            <div className="inline-actions">
              <Favorite id={event.id} />
              <IconButton name="share" label="Поделиться" onClick={share} />
            </div>
          }
        />
        <img
          className="item-photo event-detail-photo"
          src={event.image}
          alt={event.title}
        />
        <span className="event-tag">{event.category}</span>
        {message && <Notice>{message}</Notice>}
        <h1 className="title-large">{event.title}</h1>
        <p className="muted">{event.description}</p>
        <Panel className="event-details-panel">
          <Row
            title="Дата и время"
            detail={dateLabel(event.date) + " · " + event.time}
          />
          <Row title="Место" detail={event.place} />
          <Row
            title="Свободные места"
            detail={
              event.remaining > 0
                ? event.remaining + " мест"
                : "Мест больше нет"
            }
          />
          <Row
            title="Стоимость участия"
            detail={
              event.price === null
                ? "Стоимость уточняется"
                : money(event.price) + " с гостя"
            }
          />
        </Panel>
        <Link
          className="button primary"
          to={
            registration
              ? "/registrations/" + registration.id
              : "/events/" +
                id +
                "/register" +
                (event.remaining === 0 ? "?waiting=1" : "")
          }
        >
          {registration
            ? "Моя запись"
            : event.remaining === 0
              ? "Встать в список ожидания"
              : "Записаться"}
        </Link>
        <Button
          variant="secondary"
          onClick={() => downloadCalendar(event, event.title)}
        >
          Добавить в календарь
        </Button>
      </section>
    </Screen>
  );
}
export function EventForm() {
  const { state, mutate } = useApp(),
    { id, registrationId } = useParams(),
    [params] = useSearchParams(),
    nav = useNavigate();
  const old = state.registrations.find((r) => r.id === registrationId);
  const event = state.events.find((e) => e.id === (old?.event_id || id));
  const [guests, setGuests] = useState(
      old?.guests || Math.min(2, event?.remaining || 2),
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [waiting, setWaiting] = useState(
      old?.status === "waiting" || params.has("waiting"),
    );
  const key = useRef(requestKey());
  if (!event) return <Events />;
  const max = waiting
    ? event.capacity || 12
    : Math.max(
        1,
        event.remaining + (old?.status === "confirmed" ? old.guests : 0),
      );
  async function submit() {
    setBusy(true);
    try {
      const result = await mutate<{ id: string }>(
        old ? "/registrations/" + old.id : "/events/" + id + "/register",
        old ? "PATCH" : "POST",
        old ? { guests } : { guests, waiting },
        key.current,
      );
      nav(
        "/registrations/" + result.id + "?success=" + (old ? "changed" : "1"),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen active="home" nav={false}>
      <section className="content">
        <Header
          title={
            old
              ? "Изменить запись"
              : waiting
                ? "Список ожидания"
                : "Запись на событие"
          }
        />
        <img className="event-strip" src={event.image} alt={event.title} />
        <h2>{event.title}</h2>
        <Row
          title={dateLabel(event.date) + " · " + event.time}
          detail={event.place}
        />
        <Stepper
          label="Количество гостей"
          value={guests}
          max={max}
          onChange={(n) => {
            setGuests(n);
            key.current = requestKey();
          }}
        />
        <p className="caption">
          {waiting ? "В список ожидания — до" : "Доступно для записи до"} {max}{" "}
          гостей
        </p>
        <Panel>
          <Row
            title="Стоимость участия"
            detail={
              event.price === null
                ? "Стоимость уточняется"
                : money(event.price * guests) + " · " + guestLabel(guests)
            }
          />
        </Panel>
        {waiting && (
          <p className="muted">
            Заявка не гарантирует участие. Когда появятся места, запись нужно
            будет подтвердить.
          </p>
        )}
        {error && (
          <Notice kind="error" retry={submit}>
            {error}
          </Notice>
        )}
        {error.includes("Свободных мест") && !waiting && !old && (
          <Button
            variant="secondary"
            onClick={() => {
              setWaiting(true);
              key.current = requestKey();
              setError("");
            }}
          >
            Перейти в список ожидания
          </Button>
        )}
        <Button disabled={busy} onClick={submit}>
          {busy
            ? "Сохраняем…"
            : old
              ? "Сохранить изменения"
              : waiting
                ? "Встать в список ожидания"
                : "Подтвердить запись"}
        </Button>
        <Link className="button text" to="/chat">
          Уточнить условия
        </Link>
      </section>
    </Screen>
  );
}
export function RegistrationDetails() {
  const { state, mutate } = useApp(),
    { id } = useParams(),
    [params] = useSearchParams();
  const record = state.registrations.find((r) => r.id === id);
  const [confirm, setConfirm] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const key = useRef(requestKey());
  if (!record) return <RegistrationList />;
  async function cancel() {
    setBusy(true);
    try {
      await mutate("/registrations/" + id + "/cancel", "POST", {}, key.current);
      setConfirm(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen nav={false}>
      <section className="content success-page">
        {(!(params.has("success") || record.status === "cancelled") ||
          confirm) && (
          <Header title={confirm ? "Отменить участие?" : "Моя запись"} />
        )}
        {!confirm &&
          (params.has("success") || record.status === "cancelled") && (
            <Success
              title={
                params.get("success") === "changed"
                  ? "Изменения сохранены"
                  : record.status === "waiting"
                    ? "Заявка принята"
                    : record.status === "cancelled"
                      ? "Участие отменено"
                      : "Вы записаны"
              }
            >
              <p className="muted">
                {record.status === "waiting"
                  ? "Ваша заявка сохранена. Статус доступен в профиле."
                  : "Подробности доступны в профиле."}
              </p>
            </Success>
          )}
        <h2>{record.title}</h2>
        <Panel>
          <Row
            title="Дата и время"
            detail={dateLabel(record.date) + " · " + record.time}
          />
          <Row title="Место" detail={record.place} />
          <Row title="Количество гостей" detail={guestLabel(record.guests)} />
          <Row
            title="Стоимость"
            detail={
              record.price === null
                ? "Стоимость уточняется"
                : money(record.price * record.guests)
            }
          />
          <Row
            title="Статус"
            detail={
              record.status === "waiting"
                ? "В списке ожидания"
                : record.status === "cancelled"
                  ? "Отменена"
                  : "Подтверждена"
            }
          />
        </Panel>
        {error && <Notice kind="error">{error}</Notice>}
        {record.status !== "cancelled" &&
          (confirm ? (
            <>
              <p>Ваши места станут доступны другим гостям.</p>
              <Button variant="danger" disabled={busy} onClick={cancel}>
                Подтвердить отмену
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                Сохранить запись
              </Button>
            </>
          ) : (
            <>
              <Link
                className="button secondary"
                to={"/registrations/" + record.id + "/edit"}
              >
                Изменить запись
              </Link>
              <Button
                variant="secondary"
                onClick={() => downloadCalendar(record, record.title)}
              >
                Добавить в календарь
              </Button>
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Отменить участие
              </Button>
            </>
          ))}
        <Link className="button primary" to="/events">
          Вернуться к афише
        </Link>
      </section>
    </Screen>
  );
}
export function RegistrationList() {
  const { state } = useApp();
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title="Мои события" />
        {state.registrations.length ? (
          state.registrations.map((r) => (
            <Row
              key={r.id}
              to={"/registrations/" + r.id}
              title={r.title}
              detail={`${dateLabel(r.date)} · ${guestLabel(r.guests)} · ${r.status === "waiting" ? "Ожидание" : r.status === "cancelled" ? "Отменена" : "Подтверждена"}`}
            />
          ))
        ) : (
          <Notice>Вы ещё не записаны на события.</Notice>
        )}
        <Link className="button primary" to="/events">
          Открыть афишу
        </Link>
      </section>
    </Screen>
  );
}
