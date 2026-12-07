import { Disclosure } from "../controls.tsx";
import { requestKey } from "../api.ts";
import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "../motion.tsx";
import { Screen, useApp } from "../App.tsx";
import { Button, Header, Icon, Notice, Panel, Row, Success } from "../ui.tsx";
import {
  dateLabel,
  guestLabel,
  isUpcoming,
  bySlot,
} from "../../shared/catalog.ts";

function ProfileRow({
  icon,
  title,
  detail,
  to,
}: {
  icon: "booking" | "heart" | "card" | "bell" | "chat";
  title: string;
  detail: string;
  to: string;
}) {
  return (
    <Link className="profile-row" to={to}>
      <Icon name={icon} />
      <div>
        <span>{title}</span>
        <small>{detail}</small>
      </div>
      <Icon name="chevron" />
    </Link>
  );
}
export function ProfilePage() {
  const { state } = useApp();
  const active = state.bookings.filter(isUpcoming).sort(bySlot);
  const nearest = active[0];
  return (
    <Screen>
      <section className="content profile-content">
        <Header
          title="Профиль"
          back={false}
          action={
            <Link
              className="icon-button"
              to="/profile/edit"
              aria-label="Редактировать профиль"
            >
              <Icon name="edit" />
            </Link>
          }
        />
        <Panel className="profile-card">
          <div className="avatar" aria-hidden="true">
            {state.guest.name.charAt(0)}
          </div>
          <div>
            <h2>{state.guest.name}</h2>
            <p className="muted">{state.guest.phone}</p>
          </div>
        </Panel>
        <ProfileRow
          icon="booking"
          title="Мои брони"
          detail={
            nearest
              ? "Ближайшая — " + dateLabel(nearest.date) + ", " + nearest.time
              : "Ближайших броней пока нет"
          }
          to="/profile/bookings"
        />
        <ProfileRow
          icon="booking"
          title="Демозаказы"
          detail="История и повтор выбора"
          to="/orders"
        />
        <ProfileRow
          icon="heart"
          title="Избранное"
          detail={
            state.favorites.length
              ? state.favorites.length + " сохранено"
              : "Блюда и вина"
          }
          to="/favorites"
        />
        <ProfileRow
          icon="card"
          title="Карта гостя"
          detail="240 баллов"
          to="/card"
        />
        <ProfileRow
          icon="bell"
          title="Уведомления"
          detail="Напоминания о брони"
          to="/profile/notifications"
        />
        <ProfileRow
          icon="chat"
          title="Связаться с рестораном"
          detail="Чат с администратором"
          to="/chat"
        />
        <Row
          title="История визитов"
          detail="Ваши вечера в Balcony"
          to="/profile/history"
        />
        <Row
          title="Мои события"
          detail={
            state.registrations.filter((r) => r.status !== "cancelled").length +
            " записей"
          }
          to="/profile/events"
        />
        <Row
          title="Ваш выбор"
          detail="Сохранённые блюда и вина"
          to="/choices?mode=2"
        />
        <Row title="Мои данные" to="/profile/edit" />
        <Row title="Предпочтения" to="/profile/preferences" />
        <Row title="Помощь" to="/help" />
        <Row title="Настройки" to="/profile/settings" />
      </section>
    </Screen>
  );
}
export function ProfileForm() {
  const { state, mutate } = useApp();
  const [search] = useSearchParams();
  const nav = useNavigate();
  const [name, setName] = useState(state.guest.name),
    [birthday, setBirthday] = useState(state.guest.birthday),
    [prefs, setPrefs] = useState(state.guest.preferences),
    [notifications, setNotifications] = useState(state.guest.notifications),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(search.has("saved"));
  const { section } = useParams();
  const title =
    section === "preferences"
      ? "Предпочтения"
      : section === "notifications"
        ? "Уведомления"
        : "Мои данные";
  async function save() {
    setBusy(true);
    try {
      await mutate("/profile", "PATCH", {
        name,
        birthday,
        preferences: prefs,
        notifications,
      });
      setError("");
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (saved)
    return (
      <Screen nav={false}>
        <section className="content success-page">
          <Success title="Данные сохранены">
            <p className="muted">
              Обновлённые данные и предпочтения доступны в профиле.
            </p>
          </Success>
          <Button onClick={() => nav("/profile")}>Вернуться в профиль</Button>
          <Button variant="secondary" onClick={() => setSaved(false)}>
            Продолжить редактирование
          </Button>
        </section>
      </Screen>
    );
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title={title} />
        {saved && (
          <Success title="Данные сохранены">
            <p className="muted">
              Обновлённые настройки доступны при следующем визите.
            </p>
          </Success>
        )}
        {section === "preferences" ? (
          <>
            <p className="muted">
              Поможем подобрать стол и вина под ваш вечер.
            </p>
            {[
              "Тихий стол",
              "Место у окна",
              "Красные вина",
              "Белые вина",
              "Вегетарианское меню",
            ].map((label) => (
              <label className="check-row" key={label}>
                <input
                  type="checkbox"
                  checked={!!prefs[label]}
                  onChange={(e) => {
                    setPrefs({ ...prefs, [label]: e.target.checked });
                    setSaved(false);
                  }}
                />
                {label}
              </label>
            ))}
          </>
        ) : section === "notifications" ? (
          <>
            <p className="muted">
              В демонстрации сохраняются только ваши настройки.
            </p>
            {[
              ["booking", "Напоминания о брони"],
              ["events", "Новости событий"],
            ].map(([key, label]) => (
              <label className="check-row" key={key}>
                <input
                  type="checkbox"
                  checked={!!notifications[key]}
                  onChange={(e) => {
                    setNotifications({
                      ...notifications,
                      [key]: e.target.checked,
                    });
                    setSaved(false);
                  }}
                />
                {label}
              </label>
            ))}
            <Notice>
              SMS, push и электронные письма в деморежиме не отправляются.
            </Notice>
          </>
        ) : (
          <>
            <label className="field">
              Имя
              <input
                value={name}
                maxLength={60}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                autoComplete="given-name"
              />
            </label>
            <label className="field">
              Телефон
              <input value={state.guest.phone} readOnly />
            </label>
            <label className="field">
              День рождения
              <input
                type="date"
                value={birthday}
                max={state.dates[0]}
                onChange={(e) => {
                  setBirthday(e.target.value);
                  setSaved(false);
                }}
              />
            </label>
            <p className="caption">
              Для показа используйте вымышленные данные.
            </p>
          </>
        )}
        {error && <Notice kind="error">{error}</Notice>}
        <Button disabled={busy} onClick={save}>
          {busy ? "Сохраняем…" : "Сохранить изменения"}
        </Button>
        <Button variant="secondary" onClick={() => nav("/profile")}>
          Вернуться в профиль
        </Button>
      </section>
    </Screen>
  );
}
export function Settings() {
  const { mutate } = useApp();
  const nav = useNavigate(),
    [params] = useSearchParams();
  const action = params.get("action");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const title =
    action === "delete"
      ? "Удалить профиль?"
      : action === "logout"
        ? "Выйти из аккаунта?"
        : "Настройки";
  async function run(path: string, method: string) {
    setBusy(true);
    try {
      await mutate(path, method);
      nav(path === "/profile" ? "/login?deleted=1" : "/login", {
        replace: true,
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title={title} />
        {error && <Notice kind="error">{error}</Notice>}
        {action === "delete" ? (
          <>
            <p className="muted">
              Профиль, избранное и личные подборки этой демонстрационной сессии
              будут удалены.
            </p>
            {confirm ? (
              <>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={confirm}
                    onChange={(e) => setConfirm(e.target.checked)}
                  />
                  Подтверждаю удаление вымышленных данных
                </label>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => run("/profile", "DELETE")}
                >
                  Удалить профиль
                </Button>
              </>
            ) : (
              <Button variant="danger" onClick={() => setConfirm(true)}>
                Продолжить удаление
              </Button>
            )}
            <Link className="button secondary" to="/profile">
              Оставить профиль
            </Link>
          </>
        ) : action === "logout" ? (
          <>
            <p>
              Брони и подборки сохранятся в этой браузерной сессии. Для
              возвращения снова войдите в демо.
            </p>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => run("/logout", "POST")}
            >
              Выйти
            </Button>
            <Link className="button secondary" to="/profile">
              Остаться в профиле
            </Link>
          </>
        ) : (
          <>
            <Row title="Конфиденциальность" to="/help/privacy" />
            <Row title="Условия сервиса" to="/help/terms" />
            <Row title="О демонстрации" to="/help/demo" />
            <Row
              title="Выйти из аккаунта"
              to="/profile/settings?action=logout"
            />
            <Row title="Удалить профиль" to="/profile/settings?action=delete" />
            <h2>Показ проекта</h2>
            <Notice>
              Сброс отменяет брони и записи только текущего зрителя.
            </Notice>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => run("/reset", "POST")}
            >
              Начать показ заново
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                sessionStorage.setItem("balcony-fail-once", "1");
                nav("/booking");
              }}
            >
              Показать ошибку сети при следующем сохранении
            </Button>
          </>
        )}
      </section>
    </Screen>
  );
}
export function History() {
  const { state } = useApp();
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title="История визитов" />
        {state.bookings.length ? (
          state.bookings.map((b) => (
            <Row
              key={b.id}
              title={dateLabel(b.date) + " · " + b.time}
              detail={
                guestLabel(b.guests) +
                " · " +
                (b.status === "confirmed"
                  ? "Бронь подтверждена"
                  : "Бронь отменена")
              }
              to={"/bookings/" + b.id}
            />
          ))
        ) : (
          <Notice>История появится после вашего первого бронирования.</Notice>
        )}
      </section>
    </Screen>
  );
}
export function GuestCard() {
  const { state } = useApp();
  const [message, setMessage] = useState("");
  return (
    <Screen>
      <section className="content">
        <Header title="Карта гостя" />
        <Panel className="guest-card">
          <div className="detail-pair">
            <h1>Balcony</h1>
            <span>Гость</span>
          </div>
          <h2>{state.guest.name}</h2>
          <p className="card-balance">
            240 <small>баллов</small>
          </p>
          <p className="caption">
            До уровня «Постоянный гость» осталось 760 баллов
          </p>
          <div className="progress">
            <span />
          </div>
          <img
            className="guest-qr"
            src="/assets/ae795.svg"
            alt="Демонстрационный QR карты гостя"
          />
          <p className="caption">Покажите карту администратору · деморежим</p>
        </Panel>
        {message && <Notice>{message}</Notice>}
        <Button
          onClick={() =>
            setMessage(
              "Для реального добавления в Wallet необходим подписанный пропуск ресторана. В демо карта доступна на этом экране.",
            )
          }
        >
          Добавить в Wallet
        </Button>
        <div className="card-disclosures">
          {["club", "privileges", "points", "card"].map((topic) => (
            <Disclosure key={topic} title={help[topic].title}>
              {help[topic].paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </Disclosure>
          ))}
        </div>
      </section>
    </Screen>
  );
}
export function Chat() {
  const { state, mutate } = useApp();
  const [body, setBody] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const key = useRef(requestKey());
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [state.messages.length]);
  async function send() {
    if (!body.trim() || busy) return;
    setBusy(true);
    try {
      await mutate("/messages", "POST", { body }, key.current);
      setBody("");
      setError("");
      key.current = requestKey();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen nav={false}>
      <section className="content chat">
        <Header title="Администратор Balcony" />
        <p className="caption">
          Демонстрационная переписка · сообщения сохраняются
        </p>
        {!state.messages.length && (
          <Panel>
            <h2>Чем можем помочь?</h2>
            <p>Напишите о вашем визите или выберите вопрос.</p>
            {[
              "Хочу изменить бронь",
              "Подскажите о винах",
              "Как попасть в клуб?",
            ].map((text) => (
              <Button
                variant="secondary"
                key={text}
                onClick={() => {
                  setBody(text);
                  key.current = requestKey();
                }}
              >
                {text}
              </Button>
            ))}
          </Panel>
        )}
        <div className="messages">
          {state.messages.map((m) => (
            <div className={"message " + m.sender} key={m.id}>
              <p>{m.body}</p>
              <small>
                {new Date(
                  m.created_at.replace(" ", "T") + "Z",
                ).toLocaleTimeString("ru-RU", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Europe/Moscow",
                })}
              </small>
            </div>
          ))}
          <div ref={bottom} />
        </div>
        {error && (
          <Notice kind="error" retry={send}>
            {error}
          </Notice>
        )}
        <form
          className="chat-compose"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label className="field">
            Сообщение
            <textarea
              aria-label="Сообщение администратору"
              placeholder="Напишите сообщение…"
              value={body}
              maxLength={2000}
              onChange={(e) => {
                setBody(e.target.value);
                key.current = requestKey();
              }}
            />
          </label>
          <Button disabled={busy || !body.trim()}>
            {busy ? "Отправляем…" : "Отправить"}
          </Button>
        </form>
      </section>
    </Screen>
  );
}
const help: Record<string, { title: string; paragraphs: string[] }> = {
  club: {
    title: "Условия клуба",
    paragraphs: [
      "BALCONY — учебный проект вымышленного ресторана-винодельни. В демонстрации все гости получают клубный доступ.",
      "Основной зал, бар и террасы доступны всем участникам клуба независимо от баллов и уровня. Способ выдачи реального доступа пока обсуждается.",
    ],
  },
  privileges: {
    title: "Привилегии уровня",
    paragraphs: [
      "На вашей демонстрационной карте — уровень «Гость» и 240 баллов.",
      "Все места доступны вам уже сейчас. Дополнительные привилегии и правила начисления баллов ещё не определены.",
    ],
  },
  points: {
    title: "История баллов",
    paragraphs: [
      "Баланс демонстрационной карты — 240 баллов.",
      "Начисление и списание баллов в текущей версии не выполняется.",
    ],
  },
  card: {
    title: "Как работает карта",
    paragraphs: [
      "Откройте карту гостя в профиле и покажите QR администратору.",
      "В демонстрации QR, баланс и уровень показывают оформление карты. Реальный Wallet потребует подписанного пропуска и подключения сервиса ресторана.",
    ],
  },
  privacy: {
    title: "Конфиденциальность",
    paragraphs: [
      "Для показа используйте только вымышленные данные. Демонстрация сохраняет профиль, брони, подборки и сообщения для вашей браузерной сессии.",
      "Сессия использует cookie HttpOnly. Профиль и записи одного зрителя недоступны другому зрителю.",
      "Удалить демонстрационные данные можно в настройках профиля. Перед реальным запуском необходимо указать данные оператора и утвердить юридический текст.",
    ],
  },
  terms: {
    title: "Условия сервиса",
    paragraphs: [
      "BALCONY — учебное демонстрационное приложение вымышленного ресторана-винодельни.",
      "Брони, события, стоимость и расписание используются для демонстрации пользовательского опыта.",
      "Реальное бронирование ресторана, оплата и платные рассылки потребуют отдельного подключения и решения автора.",
    ],
  },
  contacts: {
    title: "Контакты",
    paragraphs: [
      "BALCONY — концептуальный ресторан. Реальные адрес и телефон заведения пока не назначены.",
      "Вопрос о визите можно написать в демонстрационный чат. Сообщение сохранится, ответ сотрудника воспроизводится в деморежиме.",
    ],
  },
  demo: {
    title: "О демонстрации",
    paragraphs: [
      "Каждый независимый браузер получает отдельную гостевую сессию. Обновление страницы сохраняет изменения.",
      "SMS-код — 1234. Приглашение — BALCONY. Камера и системное меню «Поделиться» используют возможности браузера. Календарь скачивается файлом .ics.",
      "SMS, Wallet, уведомления и ответ сотрудника показаны в деморежиме. В настройках можно начать показ заново или проверить восстановление после ошибки сети.",
    ],
  },
};
export function Help() {
  const { topic } = useParams();
  const entry = topic ? help[topic] : null;
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title={entry?.title || "Помощь"} />
        {entry ? (
          entry.paragraphs.map((p) => (
            <p className="muted" key={p}>
              {p}
            </p>
          ))
        ) : (
          <>
            <h2>Вопросы и ответы</h2>
            {[
              [
                "Как забронировать стол?",
                "Выберите дату, время, зону с фотографией и количество гостей. После сохранения бронь появится на главной и в профиле.",
              ],
              [
                "Как изменить или отменить бронь?",
                "Откройте «Мои брони» в профиле. В карточке доступны изменение и отмена.",
              ],
              [
                "Что такое «Ваш выбор»?",
                "Это личная подборка блюд и вин. Она сохраняется отдельно для одного или двух гостей.",
              ],
              [
                "Можно ли бронировать террасы без VIP-уровня?",
                "Да, все зоны доступны каждому гостю с доступом в клуб.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <Row title="Контакты" to="/help/contacts" />
            <Row title="Условия клуба" to="/help/club" />
            <Row title="Конфиденциальность" to="/help/privacy" />
            <Row title="Условия сервиса" to="/help/terms" />
            <Row title="О демонстрации" to="/help/demo" />
          </>
        )}
        <Link className="button secondary" to="/chat">
          Написать администратору
        </Link>
      </section>
    </Screen>
  );
}

export function Scanner() {
  const { mutate } = useApp();
  const nav = useNavigate();
  const [code, setCode] = useState("BALCONY"),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    timer = useRef<ReturnType<typeof setInterval> | null>(null);
  function stop() {
    if (timer.current) clearInterval(timer.current);
    stream.current?.getTracks().forEach((t) => t.stop());
  }
  useEffect(() => stop, []);
  async function enter(value = code) {
    setBusy(true);
    try {
      await mutate("/auth", "POST", { method: "qr", code: value });
      stop();
      nav("/", { replace: true });
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function start() {
    stop();
    setMessage("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error();
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      video.current!.srcObject = stream.current;
      await video.current!.play();
      const Detector = (
        window as unknown as {
          BarcodeDetector?: new (o: { formats: string[] }) => {
            detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          };
        }
      ).BarcodeDetector;
      if (!Detector) {
        setMessage(
          "Камера работает. Распознавание QR в этом браузере недоступно — введите код приглашения ниже.",
        );
        return;
      }
      const detector = new Detector({ formats: ["qr_code"] });
      timer.current = setInterval(async () => {
        try {
          const results = await detector.detect(video.current!);
          if (results.some((r) => r.rawValue === "BALCONY")) {
            stop();
            enter("BALCONY");
          }
        } catch {
          setMessage("Не удалось прочитать QR. Введите код приглашения.");
          stop();
        }
      }, 500);
    } catch {
      stop();
      setMessage(
        "Нет доступа к камере. Разрешите её в настройках браузера или введите код приглашения.",
      );
    }
  }
  return (
    <Screen nav={false}>
      <section className="content">
        <Header title="Сканирование QR" />
        <p className="muted">Наведите камеру на QR-приглашение BALCONY.</p>
        <video
          ref={video}
          className="camera"
          muted
          playsInline
          aria-label="Камера для QR-приглашения"
        />
        {message && <Notice>{message}</Notice>}
        <Button onClick={start}>Включить камеру</Button>
        <label className="field">
          Код приглашения
          <input value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <Button variant="secondary" disabled={busy} onClick={() => enter()}>
          Ввести приглашение вручную
        </Button>
      </section>
    </Screen>
  );
}
