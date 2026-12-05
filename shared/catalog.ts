export type MenuItem = { id: string; name: string; description: string; price: number; bottlePrice?: number; producer?: string; color?: string; categories: string[]; kind: 'dish' | 'wine'; image: string | null; available: boolean; allergens?: string };
export const catalog: MenuItem[] = [
  {
    "id": "dish-1",
    "name": "Тартар из говядины",
    "description": "Каперсы, горчица, желток, хлеб на закваске",
    "price": 890,
    "categories": [
      "Закуски"
    ],
    "kind": "dish",
    "available": true,
    "image": "/assets/af757.png",
    "allergens": "Яйцо, глютен, горчица"
  },
  {
    "id": "dish-2",
    "name": "Сыры региона",
    "description": "Три сорта, мёд, орехи",
    "price": 1150,
    "categories": [
      "Закуски"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-3",
    "name": "Баклажаны на углях",
    "description": "Грецкий орех, гранат, зелень",
    "price": 690,
    "categories": [
      "Закуски"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-4",
    "name": "Рибай на углях",
    "description": "Овощи гриль, соус из красного вина",
    "price": 3200,
    "categories": [
      "Закуски",
      "Горячее"
    ],
    "kind": "dish",
    "available": true,
    "image": "/assets/ribeye.jpg",
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-5",
    "name": "Форель с травами",
    "description": "Пюре из сельдерея, лимонное масло",
    "price": 1950,
    "categories": [
      "Закуски",
      "Горячее"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-6",
    "name": "Хачапури по-мегрельски",
    "description": "Двойной сыр, свежая выпечка",
    "price": 790,
    "categories": [
      "Закуски"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-7",
    "name": "Ягнёнок на косточке",
    "description": "Баклажан, зира, соус из граната",
    "price": 2650,
    "categories": [
      "Горячее"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-8",
    "name": "Утиная грудка",
    "description": "Вишнёвый соус, картофельный гратен",
    "price": 2100,
    "categories": [
      "Горячее"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-9",
    "name": "Курица на мангале",
    "description": "Овощи, чесночный соус",
    "price": 1450,
    "categories": [
      "Горячее"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-10",
    "name": "Хинкали с говядиной",
    "description": "Пять штук, чёрный перец",
    "price": 890,
    "categories": [
      "Горячее"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-11",
    "name": "Медовик",
    "description": "Мёд, сметанный крем, грецкий орех",
    "price": 590,
    "categories": [
      "Десерты"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-12",
    "name": "Панна котта",
    "description": "Ягодный соус, мята",
    "price": 550,
    "categories": [
      "Десерты"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-13",
    "name": "Шоколадный фондан",
    "description": "Подаётся с ванильным мороженым",
    "price": 650,
    "categories": [
      "Десерты"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-14",
    "name": "Чурчхела и сухофрукты",
    "description": "Подаётся к чаю",
    "price": 450,
    "categories": [
      "Десерты"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-15",
    "name": "Сорбет из граната",
    "description": "Освежающий, без молока",
    "price": 480,
    "categories": [
      "Десерты"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-16",
    "name": "Груша с мёдом",
    "description": "Грецкий орех, мягкий сыр",
    "price": 790,
    "categories": [
      "Десерты"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-17",
    "name": "Чай листовой",
    "description": "Чайник на двоих, на выбор",
    "price": 450,
    "categories": [
      "Напитки"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-18",
    "name": "Домашний лимонад",
    "description": "Лимон, мята, имбирь",
    "price": 420,
    "categories": [
      "Напитки"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-19",
    "name": "Гранатовый морс",
    "description": "Свежий гранат",
    "price": 390,
    "categories": [
      "Напитки"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-20",
    "name": "Эспрессо",
    "description": "Двойной",
    "price": 250,
    "categories": [
      "Напитки"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-21",
    "name": "Капучино",
    "description": "Молоко на выбор",
    "price": 320,
    "categories": [
      "Напитки"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "dish-22",
    "name": "Минеральная вода",
    "description": "Бутылка 0,75 л",
    "price": 350,
    "categories": [
      "Напитки"
    ],
    "kind": "dish",
    "available": true,
    "image": null,
    "allergens": "Состав и аллергены уточните у администратора"
  },
  {
    "id": "wine-1",
    "name": "Саперави",
    "producer": "Badagoni · Кахетия",
    "description": "Сухое, тёмные ягоды",
    "price": 1400,
    "bottlePrice": 5200,
    "categories": [
      "Вино"
    ],
    "kind": "wine",
    "color": "Красное",
    "available": true,
    "image": null
  },
  {
    "id": "wine-2",
    "name": "Ркацители 1011",
    "producer": "Алаверди · Кахетия",
    "description": "Квеври, спелый персик",
    "price": 1200,
    "bottlePrice": 4600,
    "categories": [
      "Вино"
    ],
    "kind": "wine",
    "color": "Белое",
    "available": true,
    "image": null
  },
  {
    "id": "wine-3",
    "name": "Каберне Совиньон",
    "producer": "ДКК · Дагестан",
    "description": "Сухое, чёрные ягоды",
    "price": 1600,
    "bottlePrice": 5900,
    "categories": [
      "Вино"
    ],
    "kind": "wine",
    "color": "Красное",
    "available": true,
    "image": null
  },
  {
    "id": "wine-4",
    "name": "Русское игристое",
    "producer": "Абрау-Дюрсо · Кубань",
    "description": "Белое, брют",
    "price": 1350,
    "bottlePrice": 4900,
    "categories": [
      "Вино"
    ],
    "kind": "wine",
    "color": "Игристое",
    "available": true,
    "image": null
  },
  {
    "id": "wine-5",
    "name": "АВ. Розовое",
    "producer": "Alma Valley · Крым",
    "description": "Сухое, лесные ягоды",
    "price": 1100,
    "bottlePrice": 4200,
    "categories": [
      "Вино"
    ],
    "kind": "wine",
    "color": "Розовое",
    "available": true,
    "image": null
  }
];
export const zones = [
  {
    "id": "hall",
    "name": "Основной зал",
    "description": "Столы у панорамных окон",
    "limit": 6,
    "capacity": 32,
    "image": "/assets/0c971.png"
  },
  {
    "id": "bar",
    "name": "Винный бар",
    "description": "Длинная стойка и коллекция вин",
    "limit": 4,
    "capacity": 9,
    "image": "/assets/d4abc.png"
  },
  {
    "id": "t1",
    "name": "Терраса Т1",
    "description": "Открытая терраса на 4 места",
    "limit": 4,
    "capacity": 4,
    "image": "/assets/b34c8.png"
  },
  {
    "id": "t2",
    "name": "Терраса Т2",
    "description": "Открытая терраса на 4 места",
    "limit": 4,
    "capacity": 4,
    "image": "/assets/50c27.png"
  },
  {
    "id": "t3",
    "name": "Терраса Т3",
    "description": "Приватная терраса на 6 мест",
    "limit": 6,
    "capacity": 6,
    "image": "/assets/45526.png"
  }
];
export const times = ['18:00','18:30','19:00','19:30','20:00','20:30','21:00','21:30'];
export const money = (value: number) => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
export const guestLabel = (n: number) => n + ' ' + (n===1?'гость':n<5?'гостя':'гостей');
export const dateLabel = (date: string) => new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', timeZone:'Europe/Moscow'}).format(new Date(date+'T12:00:00+03:00'));
export function dateAtOffset(offset: number, now = new Date()) { const base = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(now); const d=new Date(base+'T12:00:00+03:00'); d.setUTCDate(d.getUTCDate()+offset); return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(d); }

