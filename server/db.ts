import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { catalog, dateAtOffset, times, zones } from "../shared/catalog.ts";

export function openDatabase(path: string) {
  if (path !== ":memory:")
    mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;",
  );
  db.exec("CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)");
  const folder = fileURLToPath(new URL("./migrations/", import.meta.url));
  for (const name of readdirSync(folder)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT name FROM migrations WHERE name=?").get(name))
      continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(readFileSync(resolve(folder, name), "utf8"));
      db.prepare("INSERT INTO migrations(name) VALUES (?)").run(name);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return db;
}

export function transaction<T>(db: DatabaseSync, run: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

let lastSeed = new WeakMap<DatabaseSync, string>();
export function seedSchedule(db: DatabaseSync) {
  const today = dateAtOffset(0);
  if (lastSeed.get(db) === today) return;
  transaction(db, () => {
    const insert = db.prepare(
      "INSERT INTO slots(date,time,zone,capacity,blocked) VALUES (?,?,?,?,?) ON CONFLICT(date,time,zone) DO UPDATE SET blocked=excluded.blocked",
    );
    for (let day = 0; day < 31; day++)
      for (const time of times)
        for (const zone of zones) {
          const blocked =
            day === 1 || (day === 0 && zone.id === "t1" && time === "20:00");
          insert.run(
            dateAtOffset(day),
            time,
            zone.id,
            zone.capacity,
            blocked ? 1 : 0,
          );
        }
    const insertEvent = db.prepare(
      "INSERT OR IGNORE INTO events VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    );
    const events = [
      [
        "dinner",
        "Ужин с виноделом",
        "Ужины",
        3,
        "20:00",
        "Основной зал",
        8,
        4500,
        "Сет из пяти блюд и разговор с автором вина.",
        "/assets/4b9ee.png",
      ],
      [
        "tasting",
        "Дегустация сезона",
        "Дегустации",
        5,
        "19:30",
        "Дегустационная",
        12,
        null,
        "Пять вин региона с авторскими закусками.",
        "/assets/5c70d.png",
      ],
      [
        "jazz",
        "Джазовый вечер",
        "Музыка",
        7,
        "21:00",
        "Террасы",
        14,
        null,
        "Живая музыка, вина региона и вечерняя панорама.",
        "/assets/event-jazz.jpg",
      ],
      [
        "cheese",
        "Сыры и вино",
        "Дегустации",
        9,
        "18:00",
        "Дегустационная",
        12,
        null,
        "Знакомство с сочетаниями сыров и вин.",
        "/assets/event-cheese.jpg",
      ],
      [
        "full",
        "Камерная дегустация",
        "Дегустации",
        2,
        "19:00",
        "Дегустационная",
        0,
        null,
        "Все места заняты. Можно оставить заявку в списке ожидания.",
        "/assets/5c70d.png",
      ],
    ] as const;
    for (const [
      kind,
      title,
      category,
      offset,
      time,
      place,
      capacity,
      price,
      description,
      image,
    ] of events) {
      const date = dateAtOffset(offset);
      insertEvent.run(
        kind + "-" + date,
        kind,
        title,
        category,
        date,
        time,
        place,
        capacity,
        price,
        description,
        image,
      );
    }
  });
  lastSeed.set(db, today);
}

export function seedGuest(db: DatabaseSync, id: string) {
  db.prepare("INSERT INTO guests(id) VALUES (?)").run(id);
  const two = [
    { itemId: "dish-1", quantity: 1, serving: "portion" },
    { itemId: "dish-4", quantity: 1, serving: "portion" },
    { itemId: "wine-1", quantity: 1, serving: "bottle" },
  ];
  const one = [
    { itemId: "dish-1", quantity: 1, serving: "portion" },
    { itemId: "wine-1", quantity: 1, serving: "glass" },
  ];
  db.prepare("INSERT INTO choices VALUES (?,1,?)").run(id, JSON.stringify(one));
  db.prepare("INSERT INTO choices VALUES (?,2,?)").run(id, JSON.stringify(two));
}

export function priceFor(
  items: { itemId: string; quantity: number; serving: string }[],
) {
  return items.reduce((total, entry) => {
    const item = catalog.find((item) => item.id === entry.itemId)!;
    return (
      total +
      (entry.serving === "bottle" ? item.bottlePrice! : item.price) *
        entry.quantity
    );
  }, 0);
}
