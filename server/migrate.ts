import { openDatabase, seedSchedule } from "./db.ts";
const db = openDatabase(process.env.DATABASE_PATH || ".data/balcony.sqlite");
seedSchedule(db);
db.close();
console.log("База данных и демонстрационное расписание готовы.");
