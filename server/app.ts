import express from "express";
import type { Request, Response, NextFunction } from "express";
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { catalog, dateAtOffset, times, zones } from "../shared/catalog.ts";
import { menuSets } from "../shared/menu-sets.ts";
import {
  openDatabase,
  priceFor,
  seedGuest,
  seedSchedule,
  transaction,
} from "./db.ts";

type Session = { guest_id: string; csrf: string; expires: number };
class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
function fail(status: number, code: string, text: string): never {
  throw new ApiError(status, code, text);
}
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const equal = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const bookingSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.enum(times as [string, ...string[]]),
    zone: z.enum(zones.map((z) => z.id) as [string, ...string[]]),
    guests: z.number().int().min(1).max(6),
    note: z.string().max(500).default(""),
  })
  .strict();
const itemSchema = z
  .object({
    itemId: z.string().max(40),
    quantity: z.number().int().min(1).max(6),
    serving: z.enum(["portion", "glass", "bottle"]),
  })
  .strict();

function validateSelection(items: z.infer<typeof itemSchema>[]) {
  const keys = new Set<string>();
  for (const entry of items) {
    const item = catalog.find((i) => i.id === entry.itemId);
    if (!item || !item.available) fail(400, "ITEM", "Позиция недоступна.");
    if (keys.has(entry.itemId))
      fail(
        400,
        "DUPLICATE",
        "Одна позиция должна встречаться в подборке один раз.",
      );
    keys.add(entry.itemId);
    if (
      (item.kind === "dish" && entry.serving !== "portion") ||
      (item.kind === "wine" && entry.serving === "portion")
    )
      fail(400, "SERVING", "Выберите доступный вариант подачи.");
  }
}
function orderRecord(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    mode: String(row.mode),
    items: JSON.parse(String(row.items)),
    total: Number(row.total),
    createdAt: String(row.created_at),
  };
}

export function createApp(
  options: {
    databasePath?: string;
    origin?: string;
    production?: boolean;
  } = {},
) {
  const db = openDatabase(
    options.databasePath || process.env.DATABASE_PATH || ".data/balcony.sqlite",
  );
  seedSchedule(db);
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));
  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  const sessions = new WeakMap<Request, Session>();
  const origin = options.origin || process.env.PUBLIC_ORIGIN;
  const production =
    options.production ?? process.env.NODE_ENV === "production";
  const rateSalt = randomBytes(32).toString("hex");

  function rate(key: string, limit: number, seconds: number) {
    const now = Math.floor(Date.now() / 1000);
    const old = db
      .prepare("SELECT count,reset_at FROM rate_limits WHERE key=?")
      .get(key) as { count: number; reset_at: number } | undefined;
    if (old && old.reset_at > now && old.count >= limit)
      fail(
        429,
        "RATE_LIMIT",
        "Слишком много попыток. Пожалуйста, попробуйте немного позже.",
      );
    db.prepare(
      "INSERT INTO rate_limits VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET count=excluded.count, reset_at=excluded.reset_at",
    ).run(
      key,
      old && old.reset_at > now ? old.count + 1 : 1,
      old && old.reset_at > now ? old.reset_at : now + seconds,
    );
  }
  app.use("/api", (req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    });
    try {
      if (req.headers["sec-fetch-site"] === "cross-site")
        fail(403, "ORIGIN", "Откройте приложение по его основной ссылке.");
      if (!["GET", "HEAD"].includes(req.method)) {
        const expected = origin || req.protocol + "://" + req.get("host");
        if (req.get("origin") !== expected || !req.is("application/json"))
          fail(
            403,
            "ORIGIN",
            "Не удалось подтвердить источник запроса. Обновите страницу.",
          );
      }
      const cookie = (req.get("cookie") || "")
        .split(";")
        .map((c) => c.trim())
        .find((c) => c.startsWith("balcony_session="))
        ?.slice(16);
      let session =
        cookie && /^[a-f0-9]{64}$/.test(cookie)
          ? (db
              .prepare(
                "SELECT guest_id,csrf,expires FROM sessions WHERE token_hash=? AND expires>?",
              )
              .get(hash(cookie), Date.now()) as Session | undefined)
          : undefined;
      if (!session) {
        if (req.path !== "/bootstrap")
          fail(
            401,
            "SESSION",
            "Сессия истекла. Обновите страницу и войдите в демо.",
          );
        rate(
          "session:" + hash(rateSalt + (req.socket.remoteAddress || "local")),
          60,
          3600,
        );
        const token = randomBytes(32).toString("hex"),
          guest = randomUUID(),
          csrf = randomBytes(24).toString("hex"),
          expires = Date.now() + 7 * 86400000;
        transaction(db, () => {
          seedGuest(db, guest);
          db.prepare("INSERT INTO sessions VALUES (?,?,?,?)").run(
            hash(token),
            guest,
            csrf,
            expires,
          );
        });
        res.cookie("balcony_session", token, {
          httpOnly: true,
          secure: production,
          sameSite: "strict",
          maxAge: 7 * 86400000,
          path: "/",
        });
        session = { guest_id: guest, csrf, expires };
      }
      sessions.set(req, session);
      if (!["GET", "HEAD"].includes(req.method)) {
        if (!equal(req.get("x-csrf-token") || "", session.csrf))
          fail(403, "CSRF", "Обновите страницу, чтобы безопасно продолжить.");
        rate("write:" + session.guest_id, 180, 60);
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  const session = (req: Request) => sessions.get(req)!;
  const guestId = (req: Request) => session(req).guest_id;
  function access(req: Request) {
    if (
      !db
        .prepare("SELECT id FROM guests WHERE id=? AND has_access=1")
        .get(guestId(req))
    )
      fail(
        403,
        "CLUB_ACCESS",
        "Войдите в демонстрационный клуб, чтобы продолжить.",
      );
  }
  function parse<T>(schema: z.ZodType<T>, body: unknown): T {
    const result = schema.safeParse(body);
    if (!result.success)
      fail(
        400,
        "VALIDATION",
        "Проверьте заполненные поля и допустимое количество гостей.",
      );
    return result.data;
  }
  function own(table: "bookings" | "registrations", id: string, req: Request) {
    const record = db
      .prepare(`SELECT * FROM ${table} WHERE id=? AND guest_id=?`)
      .get(id, guestId(req));
    if (!record) fail(404, "NOT_FOUND", "Запись не найдена.");
    return record;
  }
  function idempotent(req: Request, action: () => unknown) {
    access(req);
    const key = req.get("idempotency-key");
    if (!key || !/^[\w-]{8,100}$/.test(key))
      fail(400, "IDEMPOTENCY", "Повторите действие с этой страницы.");
    const fingerprint = hash(req.method + req.path + JSON.stringify(req.body));
    return transaction(db, () => {
      const old = db
        .prepare(
          "SELECT fingerprint,response FROM idempotency WHERE guest_id=? AND key=?",
        )
        .get(guestId(req), key) as
        { fingerprint: string; response: string } | undefined;
      if (old) {
        if (old.fingerprint !== fingerprint)
          fail(
            409,
            "REUSED_KEY",
            "Этот запрос уже выполнен с другими параметрами. Обновите страницу.",
          );
        return JSON.parse(old.response);
      }
      const result = action();
      db.prepare("INSERT INTO idempotency VALUES (?,?,?,?)").run(
        guestId(req),
        key,
        fingerprint,
        JSON.stringify(result),
      );
      return result;
    });
  }
  function eventList() {
    return db
      .prepare(
        "SELECT e.*, e.capacity-COALESCE((SELECT SUM(r.guests) FROM registrations r WHERE r.event_id=e.id AND r.status='confirmed'),0) AS remaining FROM events e WHERE e.date>=? ORDER BY e.date,e.time",
      )
      .all(dateAtOffset(0));
  }
  function bootstrap(req: Request) {
    seedSchedule(db);
    const id = guestId(req);
    const guest = db
      .prepare(
        "SELECT id,name,phone,birthday,preferences,notifications,has_access FROM guests WHERE id=?",
      )
      .get(id)!;
    return {
      csrf: session(req).csrf,
      guest: {
        ...guest,
        preferences: JSON.parse(String(guest.preferences)),
        notifications: JSON.parse(String(guest.notifications)),
        hasAccess: Boolean(guest.has_access),
      },
      catalog,
      menuSets: menuSets.map((set) => ({ ...set, total: priceFor(set.items) })),
      orders: db
        .prepare(
          "SELECT * FROM orders WHERE guest_id=? ORDER BY created_at DESC,rowid DESC LIMIT 50",
        )
        .all(id)
        .map(orderRecord),
      zones,
      times,
      dates: Array.from({ length: 31 }, (_, i) => dateAtOffset(i)),
      events: eventList(),
      bookings: db
        .prepare(
          "SELECT * FROM bookings WHERE guest_id=? ORDER BY created_at DESC,id",
        )
        .all(id),
      registrations: db
        .prepare(
          "SELECT r.*,e.title,e.date,e.time,e.place,e.price,e.image FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.guest_id=? ORDER BY e.date",
        )
        .all(id),
      favorites: db
        .prepare("SELECT item_id FROM favorites WHERE guest_id=?")
        .all(id)
        .map((r) => r.item_id),
      choices: Object.fromEntries(
        db
          .prepare("SELECT mode,items FROM choices WHERE guest_id=?")
          .all(id)
          .map((r) => [
            String(r.mode),
            {
              items: JSON.parse(String(r.items)),
              total: priceFor(JSON.parse(String(r.items))),
            },
          ]),
      ),
      messages: db
        .prepare(
          "SELECT id,sender,body,created_at FROM messages WHERE guest_id=? ORDER BY created_at,rowid",
        )
        .all(id),
      demo: {
        code: "1234",
        invitation: "BALCONY",
        integrations:
          "SMS, клубный доступ, Wallet и ответ сотрудника воспроизводятся в деморежиме.",
      },
    };
  }
  app.get("/api/bootstrap", (req, res) => res.json(bootstrap(req)));
  app.post("/api/auth", (req, res) => {
    rate("auth:" + guestId(req), 10, 60);
    const data = parse(
      z.object({
        method: z.enum(["demo", "phone", "invitation", "qr", "recovery"]),
        code: z.string().max(80).optional(),
      }),
      req.body,
    );
    if (data.method === "phone" && data.code !== "1234")
      fail(400, "WRONG_CODE", "Неверный код. Для демонстрации введите 1234.");
    if (
      ["invitation", "qr", "recovery"].includes(data.method) &&
      data.code !== "BALCONY"
    )
      fail(
        400,
        "INVITATION",
        "Приглашение недействительно. Для демо используйте BALCONY.",
      );
    db.prepare("UPDATE guests SET has_access=1 WHERE id=?").run(guestId(req));
    res.json({ ok: true });
  });
  app.post("/api/logout", (req, res) => {
    db.prepare("UPDATE guests SET has_access=0 WHERE id=?").run(guestId(req));
    res.json({ ok: true });
  });
  app.get("/api/availability", (req, res) => {
    access(req);
    const date = String(req.query.date || ""),
      zone = String(req.query.zone || "");
    const exclude = req.query.booking
      ? String(own("bookings", String(req.query.booking), req).id)
      : "";
    const rows = db
      .prepare(
        "SELECT s.time,s.capacity,s.blocked, s.capacity-COALESCE((SELECT SUM(b.guests) FROM bookings b WHERE b.date=s.date AND b.time=s.time AND b.zone=s.zone AND b.status='confirmed' AND b.id<>?),0) AS remaining FROM slots s WHERE s.date=? AND s.zone=? ORDER BY s.time",
      )
      .all(exclude, date, zone);
    res.json(
      rows.map((row) => ({
        ...row,
        blocked:
          row.blocked ||
          new Date(date + "T" + row.time + ":00+03:00").getTime() <= Date.now()
            ? 1
            : 0,
      })),
    );
  });
  function validateBooking(
    data: z.infer<typeof bookingSchema>,
    excludeId = "",
  ) {
    const zone = zones.find((z) => z.id === data.zone)!;
    if (data.guests > zone.limit)
      fail(
        400,
        "GUEST_LIMIT",
        `В этой зоне можно забронировать от 1 до ${zone.limit} гостей.`,
      );
    const slot = db
      .prepare("SELECT * FROM slots WHERE date=? AND time=? AND zone=?")
      .get(data.date, data.time, data.zone);
    if (!slot || data.date < dateAtOffset(0) || data.date > dateAtOffset(30))
      fail(400, "DATE", "Выберите доступную дату в ближайшие 30 дней.");
    if (
      new Date(data.date + "T" + data.time + ":00+03:00").getTime() <=
      Date.now()
    )
      fail(
        400,
        "PAST_TIME",
        "Это время уже прошло. Выберите более позднее время или другую дату.",
      );
    const occupied = db
      .prepare(
        "SELECT COALESCE(SUM(guests),0) AS count FROM bookings WHERE date=? AND time=? AND zone=? AND status='confirmed' AND id<>?",
      )
      .get(data.date, data.time, data.zone, excludeId)!;
    if (
      slot.blocked ||
      Number(occupied.count) + data.guests > Number(slot.capacity)
    )
      fail(
        409,
        "SLOT_TAKEN",
        "Это время уже занято. Выберите другой свободный слот.",
      );
  }
  app.post("/api/bookings", (req, res) =>
    res.json(
      idempotent(req, () => {
        const data = parse(bookingSchema, req.body);
        validateBooking(data);
        const id = randomUUID();
        db.prepare(
          "INSERT INTO bookings(id,guest_id,date,time,zone,guests,note) VALUES (?,?,?,?,?,?,?)",
        ).run(
          id,
          guestId(req),
          data.date,
          data.time,
          data.zone,
          data.guests,
          data.note,
        );
        return { id };
      }),
    ),
  );
  app.get("/api/bookings/:id", (req, res) => {
    access(req);
    res.json(own("bookings", String(req.params.id), req));
  });
  app.patch("/api/bookings/:id", (req, res) =>
    res.json(
      idempotent(req, () => {
        const old = own("bookings", String(req.params.id), req);
        if (old.status !== "confirmed")
          fail(409, "CANCELLED", "Эта бронь уже отменена. Создайте новую.");
        const data = parse(bookingSchema, req.body);
        validateBooking(data, String(old.id));
        db.prepare(
          "UPDATE bookings SET date=?,time=?,zone=?,guests=?,note=? WHERE id=? AND guest_id=?",
        ).run(
          data.date,
          data.time,
          data.zone,
          data.guests,
          data.note,
          String(old.id),
          guestId(req),
        );
        return { id: old.id };
      }),
    ),
  );
  app.post("/api/bookings/:id/cancel", (req, res) =>
    res.json(
      idempotent(req, () => {
        const row = own("bookings", String(req.params.id), req);
        db.prepare(
          "UPDATE bookings SET status='cancelled' WHERE id=? AND guest_id=?",
        ).run(String(row.id), guestId(req));
        return { id: row.id, status: "cancelled" };
      }),
    ),
  );
  app.put("/api/favorites/:id", (req, res) => {
    access(req);
    const id = String(req.params.id);
    if (
      !catalog.some((i) => i.id === id) &&
      !db.prepare("SELECT id FROM events WHERE id=?").get(id)
    )
      fail(404, "NOT_FOUND", "Позиция не найдена.");
    const { saved } = parse(
      z.object({ saved: z.boolean() }).strict(),
      req.body,
    );
    if (saved)
      db.prepare("INSERT OR IGNORE INTO favorites VALUES (?,?)").run(
        guestId(req),
        id,
      );
    else
      db.prepare("DELETE FROM favorites WHERE guest_id=? AND item_id=?").run(
        guestId(req),
        id,
      );
    res.json({ saved });
  });
  app.put("/api/choices/:mode", (req, res) => {
    access(req);
    const mode = Number(req.params.mode);
    if (![1, 2].includes(mode))
      fail(400, "MODE", "Выберите подборку на одного или двоих.");
    const { items } = parse(
      z.object({ items: z.array(itemSchema).max(catalog.length) }).strict(),
      req.body,
    );
    validateSelection(items);
    db.prepare(
      "INSERT INTO choices VALUES (?,?,?) ON CONFLICT(guest_id,mode) DO UPDATE SET items=excluded.items",
    ).run(guestId(req), mode, JSON.stringify(items));
    res.json({ items, total: priceFor(items) });
  });
  app.get("/api/orders/:id", (req, res) => {
    access(req);
    const row = db
      .prepare("SELECT * FROM orders WHERE id=? AND guest_id=?")
      .get(String(req.params.id), guestId(req));
    if (!row) fail(404, "NOT_FOUND", "Демозаказ не найден");
    res.json(orderRecord(row));
  });
  app.post("/api/orders", (req, res) => {
    access(req);
    res.json(
      idempotent(req, () => {
        rate("orders:" + guestId(req), 12, 60);
        const { mode, items } = parse(
          z
            .object({
              mode: z.enum(["1", "2"]),
              items: z.array(itemSchema).min(1).max(catalog.length),
            })
            .strict(),
          req.body,
        );
        validateSelection(items);
        const snapshot = items.map((entry) => {
          const item = catalog.find((item) => item.id === entry.itemId)!;
          return {
            ...entry,
            name: item.name,
            unitPrice:
              entry.serving === "bottle" ? item.bottlePrice! : item.price,
          };
        });
        const order = {
          id: randomUUID(),
          mode,
          items: snapshot,
          total: priceFor(items),
          createdAt: new Date().toISOString(),
        };
        db.prepare(
          "INSERT INTO orders(id,guest_id,mode,items,total,created_at) VALUES (?,?,?,?,?,?)",
        ).run(
          order.id,
          guestId(req),
          mode,
          JSON.stringify(snapshot),
          order.total,
          order.createdAt,
        );
        return order;
      }),
    );
  });
  app.post("/api/events/:id/register", (req, res) =>
    res.json(
      idempotent(req, () => {
        const { guests, waiting } = parse(
          z
            .object({
              guests: z.number().int().min(1).max(14),
              waiting: z.boolean().default(false),
            })
            .strict(),
          req.body,
        );
        const event = db
          .prepare("SELECT * FROM events WHERE id=? AND date>=?")
          .get(String(req.params.id), dateAtOffset(0));
        if (!event) fail(404, "EVENT", "Событие больше недоступно.");
        const capacity = Number(event.capacity),
          limit = capacity || 12;
        if (guests > limit)
          fail(
            400,
            "GUEST_LIMIT",
            `Для этого события можно указать до ${limit} гостей.`,
          );
        const existing = db
          .prepare(
            "SELECT * FROM registrations WHERE guest_id=? AND event_id=?",
          )
          .get(guestId(req), String(event.id));
        if (existing && existing.status !== "cancelled")
          fail(
            409,
            "ALREADY_REGISTERED",
            "Вы уже записаны на это событие. Откройте вашу запись в профиле.",
          );
        const occupied = db
          .prepare(
            "SELECT COALESCE(SUM(guests),0) AS count FROM registrations WHERE event_id=? AND status='confirmed'",
          )
          .get(String(event.id))!;
        if (!waiting && Number(occupied.count) + guests > capacity)
          fail(
            409,
            "EVENT_FULL",
            "Свободных мест больше нет. Вы можете встать в список ожидания.",
          );
        const id = existing?.id || randomUUID(),
          status = waiting ? "waiting" : "confirmed";
        db.prepare(
          "INSERT INTO registrations VALUES (?,?,?,?,?) ON CONFLICT(guest_id,event_id) DO UPDATE SET guests=excluded.guests,status=excluded.status",
        ).run(String(id), guestId(req), String(event.id), guests, status);
        return { id, status };
      }),
    ),
  );
  app.patch("/api/registrations/:id", (req, res) =>
    res.json(
      idempotent(req, () => {
        const record = own("registrations", String(req.params.id), req);
        if (record.status === "cancelled")
          fail(
            409,
            "CANCELLED",
            "Эта запись отменена. Создайте новую запись из афиши.",
          );
        const { guests } = parse(
          z.object({ guests: z.number().int().min(1).max(14) }).strict(),
          req.body,
        );
        const event = db
          .prepare("SELECT * FROM events WHERE id=? AND date>=?")
          .get(String(record.event_id), dateAtOffset(0));
        if (!event) fail(404, "EVENT", "Событие больше недоступно.");
        const limit = Number(event.capacity) || 12;
        if (guests > limit)
          fail(
            400,
            "GUEST_LIMIT",
            `Для этого события можно указать до ${limit} гостей.`,
          );
        const occupied = db
          .prepare(
            "SELECT COALESCE(SUM(guests),0) AS count FROM registrations WHERE event_id=? AND status='confirmed' AND id<>?",
          )
          .get(String(record.event_id), String(record.id))!;
        if (
          record.status === "confirmed" &&
          Number(occupied.count) + guests > Number(event.capacity)
        )
          fail(
            409,
            "EVENT_FULL",
            "Свободных мест больше нет. Уменьшите число гостей.",
          );
        db.prepare(
          "UPDATE registrations SET guests=? WHERE id=? AND guest_id=?",
        ).run(guests, String(record.id), guestId(req));
        return { id: record.id, status: record.status };
      }),
    ),
  );
  app.post("/api/registrations/:id/cancel", (req, res) =>
    res.json(
      idempotent(req, () => {
        const row = own("registrations", String(req.params.id), req);
        db.prepare(
          "UPDATE registrations SET status='cancelled' WHERE id=? AND guest_id=?",
        ).run(String(row.id), guestId(req));
        return { id: row.id, status: "cancelled" };
      }),
    ),
  );
  app.patch("/api/profile", (req, res) => {
    access(req);
    const data = parse(
      z
        .object({
          name: z.string().trim().min(1).max(60),
          birthday: z
            .string()
            .max(10)
            .refine(
              (v) =>
                v === "" ||
                (/^\d{4}-\d{2}-\d{2}$/.test(v) &&
                  Number.isFinite(new Date(v + "T12:00:00Z").getTime()) &&
                  new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v &&
                  v <= dateAtOffset(0)),
            ),
          preferences: z.record(z.string(), z.boolean()),
          notifications: z.record(z.string(), z.boolean()),
        })
        .strict(),
      req.body,
    );
    db.prepare(
      "UPDATE guests SET name=?,birthday=?,preferences=?,notifications=? WHERE id=?",
    ).run(
      data.name,
      data.birthday,
      JSON.stringify(data.preferences),
      JSON.stringify(data.notifications),
      guestId(req),
    );
    res.json({ ok: true });
  });
  app.post("/api/messages", (req, res) =>
    res.json(
      idempotent(req, () => {
        const { body } = parse(
          z.object({ body: z.string().trim().min(1).max(2000) }).strict(),
          req.body,
        );
        const id = randomUUID();
        db.prepare(
          "INSERT INTO messages(id,guest_id,sender,body) VALUES (?,?,?,?)",
        ).run(id, guestId(req), "guest", body);
        db.prepare(
          "INSERT INTO messages(id,guest_id,sender,body) VALUES (?,?,?,?)",
        ).run(
          randomUUID(),
          guestId(req),
          "demo",
          "Демонстрационный ответ. Ваше сообщение сохранено. В реальном ресторане здесь ответит администратор.",
        );
        return { id };
      }),
    ),
  );
  app.post("/api/reset", (req, res) => {
    const id = guestId(req);
    transaction(db, () => {
      for (const table of [
        "favorites",
        "messages",
        "choices",
        "orders",
        "idempotency",
      ])
        db.prepare(`DELETE FROM ${table} WHERE guest_id=?`).run(id);
      db.prepare("UPDATE bookings SET status='cancelled' WHERE guest_id=?").run(
        id,
      );
      db.prepare(
        "UPDATE registrations SET status='cancelled' WHERE guest_id=?",
      ).run(id);
      db.prepare(
        "UPDATE guests SET name='Анна',birthday='',preferences='{}',notifications='{\"booking\":true,\"events\":false}',has_access=0 WHERE id=?",
      ).run(id);
      const entries = [
        { itemId: "dish-1", quantity: 1, serving: "portion" },
        { itemId: "wine-1", quantity: 1, serving: "glass" },
      ];
      db.prepare("INSERT INTO choices VALUES (?,1,?)").run(
        id,
        JSON.stringify(entries),
      );
      db.prepare("INSERT INTO choices VALUES (?,2,?)").run(
        id,
        JSON.stringify([
          { itemId: "dish-1", quantity: 1, serving: "portion" },
          { itemId: "dish-4", quantity: 1, serving: "portion" },
          { itemId: "wine-1", quantity: 1, serving: "bottle" },
        ]),
      );
    });
    res.json({ ok: true });
  });
  app.delete("/api/profile", (req, res) => {
    access(req);
    db.prepare("DELETE FROM guests WHERE id=?").run(guestId(req));
    res.clearCookie("balcony_session", {
      path: "/",
      httpOnly: true,
      sameSite: "strict",
      secure: production,
    });
    res.json({ ok: true });
  });
  app.use("/api", (_req, _res, next) =>
    next(new ApiError(404, "NOT_FOUND", "Действие не найдено.")),
  );
  function errorHandler(
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ) {
    if (error instanceof ApiError) {
      res.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    if (error instanceof SyntaxError) {
      res
        .status(400)
        .json({ error: "Не удалось прочитать данные формы.", code: "JSON" });
      return;
    }
    console.error("Ошибка сервера BALCONY");
    res.status(500).json({
      error: "Не удалось сохранить изменения. Попробуйте ещё раз.",
      code: "SERVER",
    });
  }
  app.use(errorHandler);
  return { app, db };
}
