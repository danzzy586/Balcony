import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Screen, useApp } from "../App.tsx";
import { request, requestKey } from "../api.ts";
import { UNDO_DURATION_MS } from "../interaction.ts";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "../motion.tsx";
import { ChoiceTotal, ServingSelector, UndoToast } from "../controls.tsx";
import { Button, Header, Icon, Notice, Row, Stepper } from "../ui.tsx";
import { availableSelection } from "../../shared/selection.ts";
import { money } from "../../shared/catalog.ts";
import type { ChoiceItem, DemoOrder } from "../../shared/types.ts";

export function Choices() {
  const { state, mutate } = useApp();
  const [params, setParams] = useSearchParams();
  const mode = params.get("mode") === "1" ? "1" : "2";
  const editing =
    params.has("edit") ||
    params.has("add") ||
    params.has("set") ||
    params.has("repeat");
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
  const setId = params.get("set"),
    repeatId = params.get("repeat"),
    repeating = Boolean(repeatId);
  const [repeatOrder, setRepeatOrder] = useState<DemoOrder | null>(null);
  const [repeatLoading, setRepeatLoading] = useState(repeating);
  const [repeatAttempt, setRepeatAttempt] = useState(0);
  const orderKey = useRef(requestKey());
  const [orderFailure, setOrderFailure] = useState(false);
  useEffect(() => {
    orderKey.current = requestKey();
  }, [items, mode]);
  useEffect(() => {
    setRepeatOrder(null);
    if (!repeatId) {
      setRepeatLoading(false);
      return;
    }
    let active = true;
    setRepeatLoading(true);
    setError("");
    request<DemoOrder>("/orders/" + repeatId)
      .then((order) => {
        if (active) {
          setRepeatOrder(order);
          setRepeatLoading(false);
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setRepeatLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [repeatId, repeatAttempt]);
  const set = state.menuSets.find((set) => set.id === setId);
  const preset = setId ? set?.items : repeatOrder?.items;
  const invalidPreset = Boolean(
    (setId && (!set || set.mode !== mode)) ||
    (repeating && (!repeatOrder || repeatOrder.mode !== mode)),
  );
  const omitted = preset?.some(
    (entry) =>
      !state.catalog.some((item) => item.id === entry.itemId && item.available),
  );
  useEffect(() => {
    setRemoved([]);
    const source = state.choices[mode].items;
    if (setId || repeating) {
      if (repeating && !repeatOrder) return;
      if (
        !preset ||
        (set && set.mode !== mode) ||
        (repeating && repeatOrder?.mode !== mode)
      ) {
        setError("Эта подборка недоступна. Вернитесь в меню и выберите другую");
        setItems(source);
      } else {
        setItems(
          availableSelection(
            preset,
            new Set(
              state.catalog
                .filter((item) => item.available)
                .map((item) => item.id),
            ),
          ),
        );
        setError("");
      }
      setSaved(false);
      return;
    }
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
  }, [mode, addId, requestedServing, setId, repeatOrder]);
  const total = items.reduce((sum, entry) => {
    const item = state.catalog.find((i) => i.id === entry.itemId)!;
    return (
      sum +
      (entry.serving === "bottle" ? item.bottlePrice! : item.price) *
        entry.quantity
    );
  }, 0);
  async function placeOrder() {
    setBusy(true);
    setOrderFailure(true);
    try {
      const order = await mutate<DemoOrder>(
        "/orders",
        "POST",
        { mode, items },
        orderKey.current,
      );
      nav("/orders/" + order.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    setBusy(true);
    setOrderFailure(false);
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
        {(setId || repeating) && (
          <Notice>
            {set ? `Сет «${set.title}»` : "Ваш обычный выбор"}. Проверьте
            состав. Текущая подборка изменится после сохранения.
            {repeating ? " Стоимость рассчитана по текущему меню." : ""}
            {omitted ? " Недоступные позиции исключены." : ""}
          </Notice>
        )}
        {repeatLoading && <p role="status">Загружаем прошлый демозаказ…</p>}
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
            retry={
              repeating && !repeatOrder
                ? () => setRepeatAttempt((attempt) => attempt + 1)
                : invalidPreset
                  ? undefined
                  : orderFailure
                    ? placeOrder
                    : save
            }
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
              <Button
                disabled={busy || invalidPreset || repeatLoading}
                onClick={save}
              >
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
              <p className="caption">
                Демозаказ сохранится в истории. Передачи на кухню и списания
                оплаты нет.
              </p>
              <Button disabled={busy || !items.length} onClick={placeOrder}>
                {busy ? "Оформляем…" : "Оформить демозаказ"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => nav("?mode=" + mode + "&edit=1")}
              >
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
