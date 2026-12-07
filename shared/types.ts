import type { MenuItem, zones } from "./catalog.ts";
import type { MenuSet } from "./menu-sets.ts";
export type Zone = (typeof zones)[number];
export type ChoiceItem = {
  itemId: string;
  quantity: number;
  serving: "portion" | "glass" | "bottle";
};
export type Booking = {
  id: string;
  date: string;
  time: string;
  zone: string;
  guests: number;
  note: string;
  status: "confirmed" | "cancelled";
};
export type EventItem = {
  id: string;
  kind: string;
  title: string;
  category: string;
  date: string;
  time: string;
  place: string;
  capacity: number;
  remaining: number;
  price: number | null;
  description: string;
  image: string;
};
export type Registration = {
  id: string;
  event_id: string;
  title: string;
  date: string;
  time: string;
  place: string;
  price: number | null;
  guests: number;
  status: "confirmed" | "cancelled" | "waiting";
  image: string;
};
export type Guest = {
  id: string;
  name: string;
  phone: string;
  birthday: string;
  hasAccess: boolean;
  preferences: Record<string, boolean>;
  notifications: Record<string, boolean>;
};
export type DemoOrder = {
  id: string;
  mode: "1" | "2";
  items: (ChoiceItem & { name: string; unitPrice: number })[];
  total: number;
  createdAt: string;
};
export type State = {
  csrf: string;
  guest: Guest;
  catalog: MenuItem[];
  zones: Zone[];
  times: string[];
  dates: string[];
  events: EventItem[];
  bookings: Booking[];
  registrations: Registration[];
  favorites: string[];
  choices: Record<string, { items: ChoiceItem[]; total: number }>;
  menuSets: (MenuSet & { total: number })[];
  orders: DemoOrder[];
  messages: {
    id: string;
    sender: "guest" | "demo";
    body: string;
    created_at: string;
  }[];
  demo: { code: string; invitation: string; integrations: string };
};
