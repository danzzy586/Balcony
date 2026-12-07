import { useApp } from "../App.tsx";
import { MotionLink as Link } from "../motion.tsx";
import { money } from "../../shared/catalog.ts";

export function MenuSets() {
  const { state } = useApp();
  return (
    <section className="menu-sets" aria-label="Готовые сеты">
      <p className="muted">
        Блюда и вино, которые дополняют друг друга. Выберите сочетание для
        своего вечера.
      </p>
      {state.menuSets.map((set) => (
        <article className="menu-set" key={set.id} aria-label={set.title}>
          <div className="section-title">
            <h2>{set.title}</h2>
            <span className="set-guests">
              {set.mode === "1" ? "На одного" : "На двоих"}
            </span>
          </div>
          <p className="muted">{set.description}</p>
          <ul className="set-items">
            {set.items.map((entry) => {
              const item = state.catalog.find(
                (item) => item.id === entry.itemId,
              )!;
              return (
                <li key={entry.itemId}>
                  <Link to={"/menu/" + item.id}>{item.name}</Link>
                  <span>
                    {entry.serving === "bottle"
                      ? "750 мл"
                      : entry.serving === "glass"
                        ? "150 мл"
                        : entry.quantity + " порц."}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="set-price">
            Стоимость сета <strong>{money(set.total)}</strong>
          </p>
          <Link
            className="button primary"
            to={`/choices?mode=${set.mode}&set=${set.id}`}
          >
            Выбрать сет
          </Link>
        </article>
      ))}
    </section>
  );
}

export function UsualChoice() {
  const { state } = useApp();
  const usual = state.orders[0];
  return (
    <section className="usual-choice" aria-labelledby="usual-choice-title">
      <div className="section-title">
        <h2 id="usual-choice-title">Ваш обычный выбор</h2>
        {usual && (
          <span className="set-guests">
            {usual.mode === "1" ? "На одного" : "На двоих"}
          </span>
        )}
      </div>
      <p className="muted">
        {usual
          ? usual.items
              .slice(0, 3)
              .map((entry) => entry.name)
              .join(" · ") +
            (usual.items.length > 3 ? ` · и ещё ${usual.items.length - 3}` : "")
          : "После первого демозаказа его можно будет повторить здесь."}
      </p>
      {usual ? (
        <div className="usual-choice-action">
          <span className="usual-previous-price">
            В прошлый раз <strong>{money(usual.total)}</strong>
          </span>
          <Link
            className="button primary"
            to={`/choices?mode=${usual.mode}&repeat=${usual.id}`}
          >
            Повторить выбор
          </Link>
        </div>
      ) : (
        <Link className="usual-choice-start" to="/choices?mode=2&edit=1">
          Собрать подборку
        </Link>
      )}
      <Link className="usual-choice-start" to="/orders">
        История демозаказов
      </Link>
    </section>
  );
}
