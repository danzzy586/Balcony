import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Screen, useApp } from "../App.tsx";
import { request } from "../api.ts";
import { MotionLink as Link } from "../motion.tsx";
import { Header, Notice, Row } from "../ui.tsx";
import { money } from "../../shared/catalog.ts";
import type { DemoOrder } from "../../shared/types.ts";

const orderDate = (date: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Moscow",
  }).format(new Date(date));

export function OrderHistory() {
  const { state } = useApp();
  return (
    <Screen active="wine">
      <section className="content">
        <Header title="История демозаказов" />
        <p className="muted">
          Откройте прошлый заказ, чтобы повторить его состав.
        </p>
        {state.orders.length ? (
          state.orders.map((order) => (
            <Row
              key={order.id}
              title={orderDate(order.createdAt)}
              detail={`${order.items.length} поз. · ${money(order.total)}`}
              to={"/orders/" + order.id}
            />
          ))
        ) : (
          <Notice>Здесь появится ваш первый демозаказ.</Notice>
        )}
        {state.orders.length >= 50 && (
          <p className="caption">Показаны последние 50 демозаказов.</p>
        )}
        <Link className="button primary" to="/menu?tab=sets">
          Выбрать блюда и вино
        </Link>
      </section>
    </Screen>
  );
}

export function OrderDetails() {
  const { id } = useParams();
  const { state } = useApp();
  const known = state.orders.find((order) => order.id === id);
  const [loaded, setLoaded] = useState<DemoOrder | null>(null),
    [error, setError] = useState("");
  const order = known || loaded;
  async function load() {
    try {
      setLoaded(await request<DemoOrder>("/orders/" + id));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    if (known) return;
    setLoaded(null);
    setError("");
    let active = true;
    request<DemoOrder>("/orders/" + id)
      .then((value) => {
        if (active) setLoaded(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, known]);
  return (
    <Screen active="wine" nav={false}>
      <section className="content">
        <Header title="Демозаказ" />
        {error ? (
          <Notice kind="error" retry={load}>
            {error}
          </Notice>
        ) : !order ? (
          <p role="status">Загружаем демозаказ…</p>
        ) : (
          <>
            <h2>Демозаказ оформлен</h2>
            <p className="muted">
              {orderDate(order.createdAt)} ·{" "}
              {order.mode === "1" ? "На одного" : "На двоих"}
            </p>
            <Notice>
              Заказ сохранён для демонстрации. Он не передаётся на кухню, оплата
              не списывается.
            </Notice>
            {order.items.map((entry) => (
              <Row
                key={entry.itemId}
                title={`${entry.name} × ${entry.quantity}`}
                detail={`${entry.serving === "bottle" ? "Бутылка 750 мл · " : entry.serving === "glass" ? "Бокал 150 мл · " : ""}${money(entry.unitPrice * entry.quantity)}`}
                to={"/menu/" + entry.itemId}
              />
            ))}
            <h2 className="choice-total">
              <span>Стоимость демозаказа</span>
              <strong>{money(order.total)}</strong>
            </h2>
            <Link
              className="button primary"
              to={`/choices?mode=${order.mode}&repeat=${order.id}`}
            >
              Повторить состав
            </Link>
            <Link className="button secondary" to="/orders">
              В историю демозаказов
            </Link>
          </>
        )}
      </section>
    </Screen>
  );
}
