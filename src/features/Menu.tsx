import { UNDO_DURATION_MS } from "../interaction.ts";
import { requestKey } from "../api.ts";
import {
  ChoiceLink,
  ChoiceTotal,
  ServingSelector,
  UndoToast,
} from "../controls.tsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "../motion.tsx";
import { Screen, useApp } from "../App.tsx";
import {
  Button,
  Header,
  Icon,
  IconButton,
  Notice,
  Panel,
  Row,
  Stepper,
} from "../ui.tsx";
import patterns from "../patterns.json";
import { money } from "../../shared/catalog.ts";
import type { MenuItem } from "../../shared/catalog.ts";
import type { ChoiceItem } from "../../shared/types.ts";

export function Favorite({ id, wide = false }: { id: string; wide?: boolean }) {
  const { state, mutate } = useApp();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const saved = state.favorites.includes(id);
  async function toggle() {
    setBusy(true);
    try {
      await mutate("/favorites/" + id, "PUT", { saved: !saved });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        className={
          "favorite " +
          (wide ? "button secondary favorite-action " : "icon-button ") +
          (saved ? "saved" : "")
        }
        aria-label={saved ? "Убрать из избранного" : "Добавить в избранное"}
        aria-pressed={saved}
        disabled={busy}
        aria-busy={busy}
        onClick={toggle}
      >
        {wide ? (
          saved ? (
            "В избранном"
          ) : (
            "Сохранить в избранное"
          )
        ) : (
          <>
            <Icon name="heart" />
            <Icon name="heartSaved" />
          </>
        )}
      </button>
      {error && (
        <Notice kind="error" retry={toggle}>
          {error}
        </Notice>
      )}
    </div>
  );
}
export function ItemPhoto({
  item,
  large = false,
}: {
  item: MenuItem;
  large?: boolean;
}) {
  return item.image ? (
    <img
      className={large ? "item-photo" : "dish-thumb"}
      src={item.image}
      alt={item.name}
    />
  ) : (
    <div
      className={"photo-placeholder " + (large ? "large" : "")}
      role="img"
      aria-label={"Место для фотографии " + item.name}
    >
      {item.kind === "wine" && <Icon name="wine" />}
      <span>{item.kind === "wine" ? "Фото бутылки" : "Фото блюда"}</span>
    </div>
  );
}
function CardPattern({
  kind,
  index,
  category,
}: {
  category?: string;
  kind: "wine" | "dish";
  index: number;
}) {
  const sequence =
    patterns[
      (category && category in patterns
        ? category
        : kind) as keyof typeof patterns
    ];
  return (
    <div className="card-pattern" aria-hidden="true">
      {sequence[index % sequence.length].map((p, i) => (
        <img
          key={i}
          src={"/assets/" + p.file}
          alt=""
          style={{
            left: p.left,
            top: "top" in p ? p.top : undefined,
            bottom: "bottom" in p ? p.bottom : undefined,
          }}
        />
      ))}
    </div>
  );
}
function ItemCard({
  item,
  index = 0,
  category,
}: {
  item: MenuItem;
  index?: number;
  category?: string;
}) {
  return (
    <article className={"item-card " + item.kind}>
      <CardPattern kind={item.kind} index={index} category={category} />
      <Link className="item-main" to={"/menu/" + item.id}>
        {item.kind === "wine" && <ItemPhoto item={item} />}
        <div>
          {item.producer && <small>{item.producer}</small>}
          <h2>{item.name}</h2>
          <p className="muted">{item.description}</p>
          <p className={item.kind === "wine" ? "accent" : ""}>
            {item.kind === "wine" ? "Бокал " : ""}
            {money(item.price)}
          </p>
        </div>
      </Link>
      <div className="card-actions">
        <Favorite id={item.id} />
        {item.kind === "dish" && (
          <Link
            className="add-button"
            aria-label={
              item.available
                ? "Добавить " + item.name + " в ваш выбор"
                : "Проверить доступность " + item.name
            }
            to={
              item.available
                ? "/choices?mode=2&add=" + item.id
                : "/menu/" + item.id
            }
          >
            <Icon name="plus" />
          </Link>
        )}
      </div>
    </article>
  );
}
function FavoriteEntry({
  id,
  saved,
  children,
}: {
  id: string;
  saved: boolean;
  children: ReactNode;
}) {
  return (
    <div
      data-favorite-id={id}
      className={"favorite-entry " + (saved ? "" : "is-leaving")}
      inert={!saved}
      aria-hidden={!saved || undefined}
    >
      <div>{children}</div>
    </div>
  );
}
export function MenuPage() {
  const { state } = useApp();
  const [params, setParams] = useSearchParams(),
    loc = useLocation();
  const tab = params.get("tab") || "food",
    category = params.get("category") || "Закуски",
    color = params.get("color") || "Все",
    query = params.get("q") || "";
  const favorites = loc.pathname === "/favorites";
  const searching = loc.pathname === "/search";
  const nav = useNavigate();
  const [filter, setFilter] = useState(false);
  const [visibleFavorites, setVisibleFavorites] = useState(state.favorites);
  const exitTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useLayoutEffect(() => {
    if (!favorites) {
      exitTimers.current.forEach(clearTimeout);
      exitTimers.current.clear();
      setVisibleFavorites(state.favorites);
      return;
    }
    for (const id of state.favorites) {
      clearTimeout(exitTimers.current.get(id));
      exitTimers.current.delete(id);
    }
    setVisibleFavorites((current) => [
      ...new Set([...current, ...state.favorites]),
    ]);
    for (const id of visibleFavorites) {
      if (state.favorites.includes(id) || exitTimers.current.has(id)) continue;
      const row = document.querySelector<HTMLElement>(
        `[data-favorite-id="${id}"]`,
      );
      if (row?.contains(document.activeElement))
        document
          .getElementById("catalog-search")
          ?.focus({ preventScroll: true });
      exitTimers.current.set(
        id,
        setTimeout(
          () => {
            setVisibleFavorites((current) =>
              current.filter((entry) => entry !== id),
            );
            exitTimers.current.delete(id);
          },
          matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240,
        ),
      );
    }
  }, [state.favorites, favorites]);
  useEffect(() => () => exitTimers.current.forEach(clearTimeout), []);
  const favoriteIds = favorites ? visibleFavorites : state.favorites;
  const max = Number(params.get("max") || 100000),
    onlyAvailable = params.get("available") === "1";
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    if (key === "tab")
      for (const field of ["color", "max", "available", "q"])
        next.delete(field);
    setParams(next, { replace: true });
  }
  const items = state.catalog.filter(
    (item) =>
      (favorites
        ? favoriteIds.includes(item.id)
        : item.kind === (tab === "wine" ? "wine" : "dish")) &&
      (favorites ||
        tab === "wine" ||
        query.trim() !== "" ||
        item.categories.includes(category)) &&
      (color === "Все" || item.color === color) &&
      (item.name + " " + item.description + " " + (item.producer || ""))
        .toLocaleLowerCase("ru")
        .includes(query.toLocaleLowerCase("ru")) &&
      item.price <= max &&
      (!onlyAvailable || item.available),
  );
  const favoriteEvents = state.events.filter(
    (e) =>
      favorites &&
      favoriteIds.includes(e.id) &&
      (e.title + " " + e.description)
        .toLocaleLowerCase("ru")
        .includes(query.toLocaleLowerCase("ru")),
  );
  return (
    <Screen active={favorites ? "heart" : "wine"} nav={!searching}>
      <section className="content">
        <Header
          title={
            favorites
              ? "Избранное"
              : searching
                ? "Поиск по меню"
                : tab === "wine"
                  ? "Винная карта"
                  : "Меню"
          }
          back={favorites || searching}
          action={
            <IconButton
              name={tab === "wine" ? "filter" : "search"}
              label={tab === "wine" ? "Фильтры вина" : "Поиск по меню"}
              onClick={() =>
                tab === "wine"
                  ? setFilter(!filter)
                  : searching || favorites
                    ? document.getElementById("catalog-search")?.focus()
                    : nav("/search")
              }
            />
          }
        />
        {!favorites && !searching && (
          <div className="segment">
            <button
              className={tab === "food" ? "selected" : ""}
              onClick={() => update("tab", "food")}
            >
              Кухня
            </button>
            <button
              className={tab === "wine" ? "selected" : ""}
              onClick={() => update("tab", "wine")}
            >
              Винная карта
            </button>
          </div>
        )}
        {(tab === "wine" || searching || favorites) && (
          <label className="search-field">
            <Icon name="search" />
            <input
              id="catalog-search"
              type="search"
              aria-label="Поиск по названию или региону"
              placeholder="Поиск по названию или региону"
              value={query}
              onChange={(e) => update("q", e.target.value)}
            />
          </label>
        )}
        {filter && (
          <Panel>
            <h2>Фильтры вина</h2>
            <label className="field">
              Стоимость бокала до {money(max === 100000 ? 3000 : max)}
              <input
                type="range"
                min="500"
                max="3000"
                step="100"
                value={max === 100000 ? 3000 : max}
                onChange={(e) => update("max", e.target.value)}
              />
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) =>
                  update("available", e.target.checked ? "1" : "0")
                }
              />
              Только доступные
            </label>
            <Button onClick={() => setFilter(false)}>Показать вина</Button>
            <Button
              variant="text"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete("max");
                next.delete("available");
                next.set("color", "Все");
                setParams(next);
              }}
            >
              Сбросить фильтры
            </Button>
          </Panel>
        )}
        {!favorites && !searching && (
          <div className="chips">
            {(tab === "wine"
              ? ["Все", "Красное", "Белое", "Игристое", "Розовое"]
              : ["Закуски", "Горячее", "Десерты", "Напитки"]
            ).map((name) => (
              <button
                key={name}
                className={
                  "chip " +
                  ((tab === "wine" ? color : category) === name
                    ? "selected"
                    : "")
                }
                onClick={() =>
                  update(tab === "wine" ? "color" : "category", name)
                }
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {items.length ? (
          <div
            className={
              "catalog " +
              (favorites ? "favorite-catalog " : "") +
              (tab === "wine" ? "wine-list" : "")
            }
          >
            {items.map((item, index) => {
              const card = (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={
                    favorites
                      ? state.catalog.findIndex((entry) => entry.id === item.id)
                      : index
                  }
                  category={tab === "wine" ? "wine" : category}
                />
              );
              return favorites ? (
                <FavoriteEntry
                  key={item.id}
                  id={item.id}
                  saved={state.favorites.includes(item.id)}
                >
                  {card}
                </FavoriteEntry>
              ) : (
                card
              );
            })}
          </div>
        ) : !favoriteEvents.length ? (
          <Panel>
            <h2>
              {favorites ? "Здесь будет ваше избранное" : "Ничего не найдено"}
            </h2>
            <p className="muted">
              {favorites
                ? "Сохраните блюда и вина с помощью сердца."
                : "Попробуйте другое название или измените фильтры."}
            </p>
            <Link className="button secondary" to="/menu">
              Открыть меню
            </Link>
          </Panel>
        ) : null}
        {favoriteEvents.length > 0 && (
          <div className="favorite-catalog">
            {favoriteEvents.map((e) => (
              <FavoriteEntry
                key={e.id}
                id={e.id}
                saved={state.favorites.includes(e.id)}
              >
                <Panel>
                  <Link to={"/events/" + e.id}>
                    <img className="event-strip" src={e.image} alt={e.title} />
                    <h2>{e.title}</h2>
                  </Link>
                  <Favorite id={e.id} />
                </Panel>
              </FavoriteEntry>
            ))}
          </div>
        )}
        <section
          className="collection-section"
          aria-labelledby="collection-title"
        >
          <h2 id="collection-title">Ваш выбор</h2>
          <p className="muted">Ваши личные подборки блюд и вина.</p>
          <ChoiceLink
            to="/choices?mode=1"
            title="На одного"
            detail="Личная подборка блюд и вина"
          />
          <ChoiceLink
            to="/choices?mode=2"
            title="На двоих"
            detail="Ваша сохранённая подборка"
          />
        </section>
      </section>
    </Screen>
  );
}
export function ItemDetails() {
  const { state } = useApp(),
    { id } = useParams();
  const item = state.catalog.find((i) => i.id === id);
  const [serving, setServing] = useState<"glass" | "bottle">("glass"),
    [message, setMessage] = useState("");
  if (!item)
    return (
      <Screen active="wine" nav={false}>
        <section className="content">
          <Header title="Позиция не найдена" />
          <Link to="/menu">Открыть меню</Link>
        </section>
      </Screen>
    );
  if (!item.available)
    return (
      <Screen nav={false}>
        <section className="content">
          <Header title="Блюдо недоступно" />
          <h2>{item.name}</h2>
          <Notice>
            Сейчас это блюдо временно не подаётся. Выберите другую позицию.
          </Notice>
          <Link className="button primary" to="/menu">
            Вернуться в меню
          </Link>
          <Link className="button secondary" to="/chat">
            Уточнить у администратора
          </Link>
        </section>
      </Screen>
    );
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({
          title: item!.name,
          text: "Винная коллекция BALCONY",
          url: location.href,
        });
      else {
        await navigator.clipboard.writeText(location.href);
        setMessage("Ссылка скопирована.");
      }
    } catch {
      setMessage("Ссылку можно скопировать из адресной строки браузера.");
    }
  }
  return (
    <Screen active="wine" nav={false}>
      <section className="content">
        <Header
          title=""
          glass
          action={
            <div className="inline-actions">
              <Favorite id={item.id} />
              <IconButton name="share" label="Поделиться" onClick={share} />
            </div>
          }
        />
        <ItemPhoto item={item} large />
        {item.producer && <p className="caption">{item.producer}</p>}
        <h1 className="title-large">{item.name}</h1>
        <p className="muted">{item.description}</p>
        {message && <Notice>{message}</Notice>}
        <Panel>
          {item.kind === "wine" ? (
            <>
              <div className="detail-pair">
                <span>Тип</span>
                <span>{item.color}, сухое</span>
              </div>
              <div className="detail-pair">
                <span>Регион</span>
                <span>{item.producer?.split(" · ")[1]}</span>
              </div>
              <div className="detail-pair">
                <span>Подача</span>
                <span>{item.color === "Красное" ? "16–18 °C" : "8–12 °C"}</span>
              </div>
            </>
          ) : (
            <>
              <h2>Состав и аллергены</h2>
              <p className="muted">{item.allergens}</p>
              <h2>Сочетание с вином</h2>
              <Link to="/menu/wine-1">Саперави · Кахетия</Link>
            </>
          )}
        </Panel>
        {item.kind === "wine" && (
          <>
            <h2>Что заказать к вину</h2>
            <div className="chips">
              <Link className="chip" to="/menu/dish-4">
                Рибай на углях
              </Link>
              <Link className="chip" to="/menu/dish-2">
                Сыры региона
              </Link>
            </div>
            <ServingSelector
              value={serving}
              onChange={setServing}
              glassPrice={item.price}
              bottlePrice={item.bottlePrice}
            />
            <Link className="button primary" to="/booking">
              Забронировать стол к вину
            </Link>
          </>
        )}
        <div className="item-detail-actions">
          <Link
            className={
              "button " + (item.kind === "dish" ? "primary" : "secondary")
            }
            to={
              "/choices?mode=2&add=" +
              item.id +
              "&serving=" +
              (item.kind === "wine" ? serving : "portion")
            }
          >
            Добавить в мой выбор
          </Link>
          {item.kind === "dish" && <Favorite id={item.id} wide />}
        </div>
      </section>
    </Screen>
  );
}
export function Choices() {
  const { state, mutate } = useApp();
  const [params, setParams] = useSearchParams();
  const mode = params.get("mode") === "1" ? "1" : "2";
  const editing = params.has("edit") || params.has("add");
  const [items, setItems] = useState<ChoiceItem[]>(state.choices[mode].items),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  const [removed, setRemoved] = useState<
    { entry: ChoiceItem; index: number; id: string; expiresAt: number }[]
  >([]);
  const lastRemoved = removed.at(-1);
  const removedItem = state.catalog.find(
    (item) => item.id === lastRemoved?.entry.itemId,
  );
  const nav = useNavigate();
  const addId = params.get("add"),
    requestedServing = params.get("serving");
  useEffect(() => {
    setRemoved([]);
    const source = state.choices[mode].items;
    const item = state.catalog.find((i) => i.id === addId);
    if (!item || !item.available) {
      setItems(source);
      setSaved(false);
      return;
    }
    const serving: ChoiceItem["serving"] =
      item.kind === "wine"
        ? requestedServing === "bottle"
          ? "bottle"
          : "glass"
        : "portion";
    const existing = source.find((i) => i.itemId === addId);
    setItems(
      existing
        ? source.map((i) =>
            i.itemId === addId
              ? {
                  ...i,
                  serving,
                  quantity:
                    i.serving === serving ? Math.min(6, i.quantity + 1) : 1,
                }
              : i,
          )
        : [...source, { itemId: item.id, quantity: 1, serving }],
    );
    setSaved(false);
    // URL задаёт начальную подборку; обновление с сервера не должно сбрасывать несохранённые правки.
  }, [mode, addId, requestedServing]);
  const total = items.reduce((sum, entry) => {
    const item = state.catalog.find((i) => i.id === entry.itemId)!;
    return (
      sum +
      (entry.serving === "bottle" ? item.bottlePrice! : item.price) *
        entry.quantity
    );
  }, 0);
  async function save() {
    setBusy(true);
    try {
      await mutate("/choices/" + mode, "PUT", { items });
      setSaved(true);
      setError("");
      setRemoved([]);
      nav("?mode=" + mode, { replace: true, motion: "back" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen active="wine" nav={false}>
      <section
        className={
          "content choice-content " +
          (editing ? "is-editing " : "") +
          (lastRemoved ? "has-toast" : "")
        }
      >
        <Header title={editing ? "Редактировать выбор" : "Ваш выбор"} />
        <div className="segment">
          {["1", "2"].map((value) => (
            <button
              className={mode === value ? "selected" : ""}
              key={value}
              onClick={() => {
                if (
                  JSON.stringify(items) !==
                  JSON.stringify(state.choices[mode].items)
                ) {
                  setError("Сохраните изменения перед переключением подборки");
                  return;
                }
                setParams({ mode: value });
              }}
            >
              {value === "1" ? "На одного" : "На двоих"}
            </button>
          ))}
        </div>
        <p className="muted">
          Сохраняйте блюда и вина, к которым хотите вернуться.
        </p>
        {items.map((entry, index) => {
          const item = state.catalog.find((i) => i.id === entry.itemId)!;
          return !editing ? (
            <Row
              key={entry.itemId}
              title={
                item.name +
                (entry.serving === "bottle"
                  ? " · бутылка 750 мл"
                  : entry.serving === "glass"
                    ? " · бокал 150 мл"
                    : "") +
                " × " +
                entry.quantity
              }
              detail={money(
                (entry.serving === "bottle" ? item.bottlePrice! : item.price) *
                  entry.quantity,
              )}
              to={"/menu/" + item.id}
            />
          ) : (
            <article
              className="choice-item"
              key={entry.itemId}
              aria-label={item.name}
            >
              <Link className="choice-item-heading" to={"/menu/" + item.id}>
                <h2>{item.name}</h2>
                <p className="choice-item-price">
                  {money(
                    (entry.serving === "bottle"
                      ? item.bottlePrice!
                      : item.price) * entry.quantity,
                  )}
                </p>
              </Link>
              {item.kind === "wine" && (
                <ServingSelector
                  compact
                  value={entry.serving === "bottle" ? "bottle" : "glass"}
                  onChange={(serving) => {
                    setItems((current) =>
                      current.map((i) =>
                        i.itemId === entry.itemId ? { ...i, serving } : i,
                      ),
                    );
                    setSaved(false);
                  }}
                />
              )}
              <div className="choice-item-controls">
                <Button
                  className="choice-remove"
                  variant="danger"
                  aria-label={"Удалить из подборки — " + item.name}
                  onClick={() => {
                    setRemoved((current) => [
                      ...current,
                      {
                        entry,
                        index,
                        id: requestKey(),
                        expiresAt: Date.now() + UNDO_DURATION_MS,
                      },
                    ]);
                    setItems((current) =>
                      current.filter((i) => i.itemId !== entry.itemId),
                    );
                    setSaved(false);
                  }}
                >
                  <Icon name="trash" />
                  Удалить
                </Button>
                <Stepper
                  compact
                  label={
                    (item.kind === "wine"
                      ? "Количество порций вина — "
                      : "Количество порций — ") + item.name
                  }
                  value={entry.quantity}
                  max={6}
                  onChange={(quantity) => {
                    setItems((current) =>
                      current.map((i) =>
                        i.itemId === entry.itemId ? { ...i, quantity } : i,
                      ),
                    );
                    setSaved(false);
                  }}
                />
              </div>
            </article>
          );
        })}
        {!items.length && <Notice>Добавьте блюда или вина из меню.</Notice>}
        <ChoiceTotal value={total} />
        {error && (
          <Notice
            kind="error"
            retry={save}
            className={
              error === "Сохраните изменения перед переключением подборки"
                ? "choice-switch-notice"
                : ""
            }
          >
            {error}
          </Notice>
        )}
        {saved && <Notice>Ваш выбор сохранён.</Notice>}
        <div className="flow-actions">
          {editing ? (
            <>
              <Button disabled={busy} onClick={save}>
                {busy ? "Сохраняем…" : "Сохранить выбор"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setItems(state.choices[mode].items);
                  setRemoved([]);
                  nav("?mode=" + mode, { motion: "back" });
                  setSaved(false);
                  setError("");
                }}
              >
                Отменить изменения
              </Button>
              <Link className="button text" to="/menu">
                Добавить блюдо или вино
              </Link>
            </>
          ) : (
            <>
              <Button onClick={() => nav("?mode=" + mode + "&edit=1")}>
                Редактировать выбор
              </Button>
              <Button variant="secondary" onClick={() => nav("/menu")}>
                Вернуться в меню
              </Button>
            </>
          )}
        </div>
      </section>
      {lastRemoved && removedItem && (
        <UndoToast
          key={lastRemoved.id}
          expiresAt={lastRemoved.expiresAt}
          name={removedItem.name}
          wine={removedItem.kind === "wine"}
          onExpire={() => setRemoved([])}
          onUndo={() => {
            setItems((current) => {
              if (current.some((i) => i.itemId === lastRemoved.entry.itemId))
                return current;
              const restored = [...current];
              restored.splice(
                Math.min(lastRemoved.index, restored.length),
                0,
                lastRemoved.entry,
              );
              return restored;
            });
            setRemoved((current) => current.slice(0, -1));
            setSaved(false);
          }}
        />
      )}
    </Screen>
  );
}
