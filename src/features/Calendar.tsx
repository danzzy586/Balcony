import { useState } from "react";
import { Screen } from "../App.tsx";
import { Button, Header } from "../ui.tsx";
import { dateLabel } from "../../shared/catalog.ts";

export function BookingCalendar({
  dates,
  value,
  onSelect,
  onBack,
}: {
  dates: string[];
  value: string;
  onSelect: (date: string) => void;
  onBack: () => void;
}) {
  const [selected, setSelected] = useState(value);
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
  const [month, setMonth] = useState(value.slice(0, 7));
  const first = new Date(month + "-01T12:00:00Z");
  const padding = (first.getUTCDay() + 6) % 7;
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const cells = Array.from(
    { length: Math.ceil((padding + count) / 7) * 7 },
    (_, i) => i - padding + 1,
  );
  return (
    <Screen nav={false}>
      <section className="content calendar-page">
        <Header title="Выберите дату" onBack={onBack} />
        <p className="muted">
          Выберите день визита. Доступное время покажем на следующем шаге.
        </p>
        <div className="section-title">
          <h2>
            {first.toLocaleDateString("ru-RU", {
              month: "long",
              year: "numeric",
              timeZone: "Europe/Moscow",
            })}
          </h2>
          <div className="chips">
            {months.map((m) => (
              <button
                className={"chip " + (month === m ? "selected" : "")}
                key={m}
                onClick={() => setMonth(m)}
                aria-label={"Месяц " + m}
              >
                {new Date(m + "-01T12:00:00Z").toLocaleDateString("ru-RU", {
                  month: "short",
                })}
              </button>
            ))}
          </div>
        </div>
        <div className="calendar-grid">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
            <span className="caption" key={d}>
              {d}
            </span>
          ))}
          {cells.map((day, index) => {
            const date = month + "-" + String(day).padStart(2, "0");
            const valid = day > 0 && day <= count && dates.includes(date);
            return (
              <button
                key={index}
                className={"chip " + (date === selected ? "selected" : "")}
                disabled={!valid}
                aria-label={valid ? dateLabel(date) : "Недоступный день"}
                aria-pressed={date === selected}
                onClick={() => setSelected(date)}
              >
                {day > 0 && day <= count ? day : ""}
              </button>
            );
          })}
        </div>
        <p className="accent" aria-live="polite">
          {dateLabel(selected)}
        </p>
        <div className="flow-actions">
          <Button onClick={() => onSelect(selected)}>
            Выбрать {dateLabel(selected)}
          </Button>
        </div>
      </section>
    </Screen>
  );
}
