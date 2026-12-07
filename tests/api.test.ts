import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../server/app.ts";
import { catalog, dateAtOffset } from "../shared/catalog.ts";
import type { State } from "../shared/types.ts";

async function fixture() {
  const { app, db } = createApp({
    databasePath: ":memory:",
    origin: "http://balcony.test",
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as { port: number };
  const base = "http://127.0.0.1:" + address.port;
  async function visitor() {
    const response = await fetch(base + "/api/bootstrap");
    const cookie = response.headers.get("set-cookie")!.split(";")[0];
    const state = (await response.json()) as State;
    async function call(
      path: string,
      method = "GET",
      body?: unknown,
      key = crypto.randomUUID(),
    ) {
      const response = await fetch(base + "/api" + path, {
        method,
        headers: {
          cookie,
          origin: "http://balcony.test",
          "Content-Type": "application/json",
          "X-CSRF-Token": state.csrf,
          "Idempotency-Key": key,
        },
        body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      });
      return { status: response.status, data: await response.json() };
    }
    assert.equal((await call("/auth", "POST", { method: "demo" })).status, 200);
    return { call, cookie, state };
  }
  return {
    db,
    visitor,
    base,
    close: () =>
      new Promise<void>((resolve) =>
        server.close(() => {
          db.close();
          resolve();
        }),
      ),
  };
}
const booking = {
  date: dateAtOffset(2),
  time: "20:00",
  zone: "hall",
  guests: 2,
  note: "Тихий стол",
};

test("Расширенный каталог содержит 20 вин, 38 блюд и шесть согласованных сетов", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor();
    const state = (await a.call("/bootstrap")).data as State;
    assert.equal(
      state.catalog.filter((item) => item.kind === "wine").length,
      20,
    );
    assert.equal(
      state.catalog.filter((item) => item.kind === "dish").length,
      38,
    );
    assert.equal(
      new Set(state.catalog.map((item) => item.id)).size,
      state.catalog.length,
    );
    assert.equal(state.menuSets.length, 6);
    assert.equal(
      state.menuSets.find((set) => set.id === "quiet-evening")!.total,
      2900,
    );
    assert.equal(
      state.menuSets.find((set) => set.id === "evening-for-two")!.total,
      9590,
    );
    for (const set of state.menuSets) {
      assert.ok(set.items.some((entry) => entry.itemId.startsWith("dish-")));
      assert.ok(set.items.some((entry) => entry.itemId.startsWith("wine-")));
      for (const entry of set.items)
        assert.ok(
          state.catalog.some(
            (item) => item.id === entry.itemId && item.available,
          ),
        );
      assert.equal(
        (await a.call("/choices/" + set.mode, "PUT", { items: set.items }))
          .status,
        200,
      );
    }
  } finally {
    await f.close();
  }
});

test("Демозаказ хранит снимок цен, приватен и не дублируется при повторе запроса", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    const items = [
      { itemId: "wine-6", quantity: 2, serving: "glass" },
      { itemId: "dish-31", quantity: 1, serving: "portion" },
    ];
    const body = { mode: "1", items },
      key = crypto.randomUUID();
    const [first, repeated] = await Promise.all([
      a.call("/orders", "POST", body, key),
      a.call("/orders", "POST", body, key),
    ]);
    assert.equal(first.status, 200);
    assert.deepEqual(repeated.data, first.data);
    assert.equal(first.data.total, 3290);
    assert.equal(first.data.items[0].unitPrice, 950);
    assert.equal(first.data.items[0].name, "Hay Bay · Рислинг");
    assert.equal(
      (await a.call("/orders", "POST", { ...body, mode: "2" }, key)).status,
      409,
    );
    assert.equal((await a.call("/orders/" + first.data.id)).status, 200);
    assert.equal((await b.call("/orders/" + first.data.id)).status, 404);
    assert.equal(((await b.call("/bootstrap")).data as State).orders.length, 0);
    await a.call("/choices/1", "PUT", { items: [] });
    assert.equal(((await a.call("/bootstrap")).data as State).orders.length, 1);
    assert.equal(
      (f.db.prepare("SELECT count(*) AS n FROM orders").get() as { n: number })
        .n,
      1,
    );
    assert.equal(
      (await a.call("/orders", "POST", { ...body, total: 1 })).status,
      400,
    );
    assert.equal(
      (await a.call("/orders", "POST", { mode: "1", items: [] })).status,
      400,
    );
    assert.equal(
      (
        await a.call("/orders", "POST", {
          mode: "1",
          items: [{ itemId: "wine-6", quantity: 7, serving: "glass" }],
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await a.call("/orders", "POST", {
          mode: "1",
          items: [items[0], items[0]],
        })
      ).status,
      400,
    );
    const wine = catalog.find((item) => item.id === "wine-6")!;
    const originalPrice = wine.price;
    try {
      wine.price = 1000;
      assert.equal((await a.call("/orders/" + first.data.id)).data.total, 3290);
      assert.equal((await a.call("/orders", "POST", body)).data.total, 3390);
    } finally {
      wine.price = originalPrice;
    }
    await b.call("/orders", "POST", {
      mode: "2",
      items: [{ itemId: "wine-20", quantity: 1, serving: "bottle" }],
    });
    await a.call("/reset", "POST");
    assert.equal(((await a.call("/bootstrap")).data as State).orders.length, 0);
    assert.equal(
      ((await b.call("/bootstrap")).data as State).orders[0].total,
      5000,
    );
  } finally {
    await f.close();
  }
});

test("Бронь сохраняется, изменяется и отменяется, повтор запроса не создаёт дубликат", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor();
    const key = crypto.randomUUID();
    const created = await a.call("/bookings", "POST", booking, key);
    assert.equal(created.status, 200);
    const again = await a.call("/bookings", "POST", booking, key);
    assert.deepEqual(again.data, created.data);
    let state = (await a.call("/bootstrap")).data as State;
    assert.equal(state.bookings.length, 1);
    assert.equal(state.bookings[0].guests, 2);
    const id = created.data.id;
    assert.equal(
      (
        await a.call("/bookings/" + id, "PATCH", {
          ...booking,
          zone: "t2",
          guests: 4,
        })
      ).status,
      200,
    );
    state = (await a.call("/bootstrap")).data;
    assert.equal(state.bookings[0].zone, "t2");
    assert.equal(state.bookings[0].guests, 4);
    assert.equal(
      (await a.call("/bookings/" + id + "/cancel", "POST")).status,
      200,
    );
    state = (await a.call("/bootstrap")).data;
    assert.equal(state.bookings[0].status, "cancelled");
  } finally {
    await f.close();
  }
});
test("Второй посетитель не видит и не изменяет записи первого", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    const { data } = await a.call("/bookings", "POST", booking);
    assert.equal((await b.call("/bookings/" + data.id)).status, 404);
    assert.equal(
      (await b.call("/bookings/" + data.id, "PATCH", booking)).status,
      404,
    );
    assert.equal(
      (await b.call("/bookings/" + data.id + "/cancel", "POST")).status,
      404,
    );
    assert.equal(
      ((await b.call("/bootstrap")).data as State).bookings.length,
      0,
    );
    await a.call("/favorites/wine-1", "PUT", { saved: true });
    assert.deepEqual(
      ((await b.call("/bootstrap")).data as State).favorites,
      [],
    );
  } finally {
    await f.close();
  }
});
test("Последнее место в слоте достаётся одному из двух запросов", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    f.db
      .prepare("UPDATE slots SET capacity=1 WHERE date=? AND time=? AND zone=?")
      .run(booking.date, booking.time, booking.zone);
    const results = await Promise.all([
      a.call("/bookings", "POST", { ...booking, guests: 1 }),
      b.call("/bookings", "POST", { ...booking, guests: 1 }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(
      f.db
        .prepare("SELECT count(*) AS n FROM bookings WHERE status='confirmed'")
        .get()!.n,
      1,
    );
  } finally {
    await f.close();
  }
});
test("Последнее место события и повтор записи защищены транзакцией", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    const event = a.state.events.find((e) => e.kind === "dinner")!;
    f.db.prepare("UPDATE events SET capacity=1 WHERE id=?").run(event.id);
    const path = "/events/" + event.id + "/register";
    const key = crypto.randomUUID();
    const results = await Promise.all([
      a.call(path, "POST", { guests: 1 }, key),
      b.call(path, "POST", { guests: 1 }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await a.call(path, "POST", { guests: 1 }, key)).status, 200);
    assert.equal((await a.call(path, "POST", { guests: 1 })).status, 409);
  } finally {
    await f.close();
  }
});
test("Пределы зон, порций, CSRF, конфликт ключа и цена проверяются сервером", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor();
    for (const n of [0, 5, 100])
      assert.equal(
        (
          await a.call("/bookings", "POST", {
            ...booking,
            zone: "t1",
            guests: n,
          })
        ).status,
        400,
      );
    const key = crypto.randomUUID();
    await a.call("/bookings", "POST", booking, key);
    assert.equal(
      (await a.call("/bookings", "POST", { ...booking, guests: 3 }, key))
        .status,
      409,
    );
    assert.equal(
      (
        await a.call("/choices/2", "PUT", {
          items: [{ itemId: "dish-1", quantity: 7, serving: "portion" }],
        })
      ).status,
      400,
    );
    const result = await a.call("/choices/2", "PUT", {
      items: [{ itemId: "dish-1", quantity: 6, serving: "portion" }],
    });
    assert.equal(result.data.total, 5340);
    const csrf = await fetch(f.base + "/api/favorites/wine-1", {
      method: "PUT",
      headers: {
        cookie: a.cookie,
        origin: "http://balcony.test",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ saved: true }),
    });
    assert.equal(csrf.status, 403);
  } finally {
    await f.close();
  }
});
test("Список ожидания, отмена и повторная запись работают с актуальными местами", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor();
    const full = a.state.events.find((e) => e.capacity === 0)!;
    const path = "/events/" + full.id + "/register";
    assert.equal((await a.call(path, "POST", { guests: 2 })).status, 409);
    const waiting = await a.call(path, "POST", { guests: 2, waiting: true });
    assert.equal(waiting.data.status, "waiting");
    assert.equal(
      (await a.call("/registrations/" + waiting.data.id + "/cancel", "POST"))
        .status,
      200,
    );
    assert.equal(
      (await a.call(path, "POST", { guests: 1, waiting: true })).status,
      200,
    );
  } finally {
    await f.close();
  }
});

test("Зоны проверяют собственные пределы, отмена освобождает вместимость", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor();
    for (const [zone, max] of [
      ["hall", 6],
      ["bar", 4],
      ["t1", 4],
      ["t2", 4],
      ["t3", 6],
    ] as const) {
      assert.equal(
        (
          await a.call("/bookings", "POST", {
            ...booking,
            zone,
            guests: max + 1,
          })
        ).status,
        400,
      );
      const created = await a.call("/bookings", "POST", {
        ...booking,
        zone,
        guests: max,
      });
      assert.equal(created.status, 200);
      const before = (
        await a.call("/availability?date=" + booking.date + "&zone=" + zone)
      ).data.find((s: any) => s.time === booking.time).remaining;
      await a.call("/bookings/" + created.data.id + "/cancel", "POST");
      const after = (
        await a.call("/availability?date=" + booking.date + "&zone=" + zone)
      ).data.find((s: any) => s.time === booking.time).remaining;
      assert.equal(after - before, max);
    }
    assert.equal(
      (
        await a.call("/bookings", "POST", {
          ...booking,
          date: dateAtOffset(-1),
        })
      ).status,
      400,
    );
  } finally {
    await f.close();
  }
});
test("Подборки, сообщения и профиль приватны; повтор сообщения не дублирует его", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    await a.call("/profile", "PATCH", {
      name: "Ирина",
      birthday: "2000-01-02",
      preferences: { "Тихий стол": true },
      notifications: { events: true },
    });
    await a.call("/choices/1", "PUT", {
      items: [{ itemId: "dish-1", quantity: 3, serving: "portion" }],
    });
    const key = crypto.randomUUID();
    await a.call("/messages", "POST", { body: "Подскажите о винах" }, key);
    await a.call("/messages", "POST", { body: "Подскажите о винах" }, key);
    const first = (await a.call("/bootstrap")).data as State,
      second = (await b.call("/bootstrap")).data as State;
    assert.equal(first.guest.name, "Ирина");
    assert.equal(second.guest.name, "Анна");
    assert.equal(first.choices["1"].total, 2670);
    assert.notEqual(first.choices["1"].total, second.choices["1"].total);
    assert.equal(first.messages.filter((m) => m.sender === "guest").length, 1);
    assert.equal(second.messages.length, 0);
    const event = first.events.find((e) => e.capacity > 0)!;
    const own = await a.call("/events/" + event.id + "/register", "POST", {
      guests: 1,
    });
    assert.equal(
      (await b.call("/registrations/" + own.data.id + "/cancel", "POST"))
        .status,
      404,
    );
    assert.equal(
      (await a.call("/favorites/unknown", "PUT", { saved: true })).status,
      404,
    );
    assert.equal(
      (
        await a.call("/choices/2", "PUT", {
          items: [{ itemId: "wine-1", quantity: 1, serving: "portion" }],
        })
      ).status,
      400,
    );
    await a.call("/reset", "POST");
    const reset = (await a.call("/bootstrap")).data as State;
    assert.equal(reset.messages.length, 0);
    assert.equal(reset.guest.hasAccess, false);
  } finally {
    await f.close();
  }
});
test("База на диске и сессия сохраняются после перезапуска сервера", async () => {
  const dir = await mkdtemp(join(tmpdir(), "balcony-db-"));
  const databasePath = join(dir, "demo.sqlite");
  let instance = createApp({ databasePath, origin: "http://balcony.test" });
  let server = instance.app.listen(0, "127.0.0.1");
  await once(server, "listening");
  let base = "http://127.0.0.1:" + (server.address() as { port: number }).port;
  const response = await fetch(base + "/api/bootstrap");
  const cookie = response.headers.get("set-cookie")!.split(";")[0];
  const state = (await response.json()) as State;
  const headers = {
    cookie,
    origin: "http://balcony.test",
    "Content-Type": "application/json",
    "X-CSRF-Token": state.csrf,
    "Idempotency-Key": crypto.randomUUID(),
  };
  try {
    await fetch(base + "/api/auth", {
      method: "POST",
      headers,
      body: JSON.stringify({ method: "demo" }),
    });
    assert.equal(
      (
        await fetch(base + "/api/bookings", {
          method: "POST",
          headers,
          body: JSON.stringify(booking),
        })
      ).status,
      200,
    );
    await fetch(base + "/api/orders", {
      method: "POST",
      headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        mode: "1",
        items: [{ itemId: "wine-6", quantity: 1, serving: "bottle" }],
      }),
    });
    await new Promise<void>((r) => server.close(() => r()));
    instance.db.close();
    instance = createApp({ databasePath, origin: "http://balcony.test" });
    server = instance.app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + (server.address() as { port: number }).port;
    const restored = (await (
      await fetch(base + "/api/bootstrap", { headers: { cookie } })
    ).json()) as State;
    assert.equal(restored.bookings.length, 1);
    assert.equal(restored.guest.hasAccess, true);
    assert.equal(restored.orders[0].total, 3600);
    assert.equal(restored.orders[0].items[0].serving, "bottle");
    assert.equal((await fetch(base + "/api/health")).status, 200);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    instance.db.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("При изменении брони её собственные места доступны только владельцу", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    const created = await a.call("/bookings", "POST", {
      ...booking,
      zone: "t1",
      guests: 4,
    });
    const query = "/availability?date=" + booking.date + "&zone=t1";
    assert.equal(
      (await a.call(query)).data.find((s: any) => s.time === booking.time)
        .remaining,
      0,
    );
    assert.equal(
      (await a.call(query + "&booking=" + created.data.id)).data.find(
        (s: any) => s.time === booking.time,
      ).remaining,
      4,
    );
    assert.equal(
      (await b.call(query + "&booking=" + created.data.id)).status,
      404,
    );
    const event = a.state.events[0];
    assert.equal(
      (await a.call("/favorites/" + event.id, "PUT", { saved: true })).status,
      200,
    );
    assert.equal(
      (
        await a.call("/profile", "PATCH", {
          name: "Анна",
          birthday: "2026-02-31",
          preferences: {},
          notifications: {},
        })
      ).status,
      400,
    );
  } finally {
    await f.close();
  }
});

test("Изменение записи события пересчитывает места и доступно только владельцу", async () => {
  const f = await fixture();
  try {
    const a = await f.visitor(),
      b = await f.visitor();
    const event = a.state.events.find((e) => e.kind === "dinner")!;
    const created = await a.call("/events/" + event.id + "/register", "POST", {
      guests: 2,
    });
    const path = "/registrations/" + created.data.id;
    assert.equal((await b.call(path, "PATCH", { guests: 3 })).status, 404);
    const key = crypto.randomUUID();
    assert.equal((await a.call(path, "PATCH", { guests: 3 }, key)).status, 200);
    assert.equal((await a.call(path, "PATCH", { guests: 3 }, key)).status, 200);
    const state = (await a.call("/bootstrap")).data as State;
    assert.equal(state.registrations[0].guests, 3);
    assert.equal(
      state.events.find((e) => e.id === event.id)!.remaining,
      event.capacity - 3,
    );
    assert.equal(
      (await a.call(path, "PATCH", { guests: event.capacity + 1 })).status,
      400,
    );
    await a.call(path + "/cancel", "POST");
    assert.equal((await a.call(path, "PATCH", { guests: 1 })).status, 409);
  } finally {
    await f.close();
  }
});
