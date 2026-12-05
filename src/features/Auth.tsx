import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MotionLink as Link,
  useMotionNavigate as useNavigate,
} from "../motion.tsx";
import { Screen, useApp } from "../App.tsx";
import { Button, Icon, Notice, Row, Success } from "../ui.tsx";

export function Login() {
  const { state, mutate } = useApp();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const step = params.get("method") || "phone";
  const [phone, setPhone] = useState(state.guest.phone);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setError("");
    setMessage("");
    setCode("");
  }, [step]);
  function changeStep(value: string) {
    const query = new URLSearchParams(params);
    query.set("method", value);
    nav("/login?" + query, { motion: value === "phone" ? "back" : "forward" });
    setError("");
    setMessage("");
    setCode("");
  }
  function sendCode() {
    if (!/^7\d{10}$/.test(phone.replace(/\D/g, ""))) {
      setError(
        "Проверьте номер. Используйте демонстрационный +7 (999) 123-45-67.",
      );
      return;
    }
    changeStep("code");
  }
  async function enter(method: string) {
    setBusy(true);
    setError("");
    try {
      await mutate("/auth", "POST", { method, code });
      const next = params.get("next");
      nav(next?.startsWith("/") && !next.startsWith("//") ? next : "/", {
        replace: true,
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (params.has("deleted"))
    return (
      <Screen nav={false}>
        <section className="content success-page">
          <Success title="Профиль удалён">
            <p className="muted">Ваши демонстрационные данные удалены.</p>
          </Success>
          <Link className="button primary" to="/login">
            Вернуться ко входу
          </Link>
          <Link className="button secondary" to="/help/contacts">
            Связаться с рестораном
          </Link>
        </section>
      </Screen>
    );
  const title = error
    ? step === "code"
      ? "Проверьте код"
      : step === "phone"
        ? "Проверьте номер"
        : "Приглашение недействительно"
    : step === "code"
      ? "Введите код"
      : step === "invitation"
        ? "Ваше приглашение"
        : "Восстановление доступа";
  return (
    <Screen nav={false}>
      <section
        className={"content auth " + (step === "phone" ? "auth-phone" : "")}
      >
        {params.has("deleted") && (
          <Success title="Профиль удалён">
            <p className="muted">
              Ваши демонстрационные данные удалены. Можно начать новый показ.
            </p>
          </Success>
        )}
        <div className="brand">Balcony</div>
        {step === "phone" ? (
          <>
            <p className="auth-intro muted">
              Ресторан-винодельня. Войдите, чтобы бронировать столы и видеть
              свою карту гостя.
            </p>
            <div className="auth-spacer" />
            <label className="field">
              Номер телефона
              <input
                value={phone}
                inputMode="tel"
                autoComplete="off"
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!error}
              />
            </label>
            {error && <Notice kind="error">{error}</Notice>}
            <Button onClick={sendCode}>Получить код</Button>
            <p className="caption">
              Тестовый номер уже заполнен. Личный номер не требуется, SMS не
              отправляется.
            </p>
            <div className="inline-actions">
              <Button
                variant="secondary"
                onClick={() => changeStep("invitation")}
              >
                Использовать приглашение
              </Button>
              <Link
                className="icon-button"
                to="/scan"
                aria-label="Сканировать QR-приглашение"
              >
                <Icon name="qr" />
              </Link>
            </div>
            <Button
              variant="text"
              disabled={busy}
              onClick={() => enter("demo")}
            >
              {busy ? "Входим…" : "Войти в демо"}
            </Button>
            <img
              className="auth-photo"
              src="/assets/0c971.png"
              alt="Основной зал BALCONY"
            />
            <h2>Если код не пришёл</h2>
            <p className="muted">
              Проверьте номер и подключение к сети. Если больше не пользуетесь
              этим номером, восстановите доступ к профилю.
            </p>
            <Row
              title="Восстановить доступ"
              detail="Помощь со входом в профиль"
              onClick={() => changeStep("recovery")}
            />
            <Row title="Как работает клуб" to="/help/club" />
          </>
        ) : (
          <>
            <h1>{title}</h1>
            <p className="muted">
              {step === "code"
                ? "Код для демонстрационного номера +7 (999) 123-45-67."
                : step === "recovery"
                  ? "Введите приглашение BALCONY, чтобы восстановить доступ к вашей демонстрационной сессии."
                  : "Введите код вашего клубного приглашения."}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enter(
                  step === "code"
                    ? "phone"
                    : step === "recovery"
                      ? "recovery"
                      : "invitation",
                );
              }}
            >
              <label className="field">
                {step === "code" ? "Код из сообщения" : "Код приглашения"}
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  autoComplete="one-time-code"
                  inputMode={step === "code" ? "numeric" : "text"}
                  maxLength={40}
                  aria-invalid={!!error}
                />
              </label>
              <p className="caption">
                {step === "code"
                  ? "Для демонстрации введите 1234. SMS не отправляется."
                  : "Демонстрационное приглашение — BALCONY."}
              </p>
              {error && <Notice kind="error">{error}</Notice>}
              {message && <Notice>{message}</Notice>}
              <Button disabled={busy}>
                {busy ? "Проверяем…" : "Продолжить"}
              </Button>
              {step === "code" && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setMessage(
                      "Демонстрационный код — 1234. SMS не отправляется.",
                    );
                    setError("");
                  }}
                >
                  Отправить код повторно
                </Button>
              )}
              <Button
                type="button"
                variant="text"
                onClick={() => changeStep("phone")}
              >
                Другой способ входа
              </Button>
            </form>
            <img
              className="auth-photo"
              src="/assets/45526.png"
              alt="Терраса BALCONY"
            />
            <Row title="Связаться с рестораном" to="/help/contacts" />
          </>
        )}
        <p className="caption">
          Продолжая, вы принимаете демонстрационные{" "}
          <Link to="/help/terms">условия сервиса</Link> и{" "}
          <Link to="/help/privacy">условия обработки данных</Link>.
        </p>
      </section>
    </Screen>
  );
}
