import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.ts';
import { dateAtOffset } from '../shared/catalog.ts';
import type { State } from '../shared/types.ts';

async function fixture() {
  const {app,db}=createApp({databasePath:':memory:',origin:'http://balcony.test'});
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const address=server.address() as {port:number};const base='http://127.0.0.1:'+address.port;
  async function visitor(){
    const response=await fetch(base+'/api/bootstrap');const cookie=response.headers.get('set-cookie')!.split(';')[0];const state=await response.json() as State;
    async function call(path:string, method='GET', body?:unknown, key=crypto.randomUUID()){
      const response=await fetch(base+'/api'+path,{method,headers:{cookie,origin:'http://balcony.test','Content-Type':'application/json','X-CSRF-Token':state.csrf,'Idempotency-Key':key},body:method==='GET'?undefined:JSON.stringify(body??{})});
      return {status:response.status,data:await response.json()};
    }
    assert.equal((await call('/auth','POST',{method:'demo'})).status,200);
    return {call,cookie,state};
  }
  return {db,visitor,base,close:()=>new Promise<void>(resolve=>server.close(()=>{db.close();resolve();}))};
}
const booking={date:dateAtOffset(2),time:'20:00',zone:'hall',guests:2,note:'Тихий стол'};

test('Бронь сохраняется, изменяется и отменяется, повтор запроса не создаёт дубликат',async()=>{
  const f=await fixture();try{const a=await f.visitor();const key=crypto.randomUUID();const created=await a.call('/bookings','POST',booking,key);assert.equal(created.status,200);const again=await a.call('/bookings','POST',booking,key);assert.deepEqual(again.data,created.data);let state=(await a.call('/bootstrap')).data as State;assert.equal(state.bookings.length,1);assert.equal(state.bookings[0].guests,2);
    const id=created.data.id;assert.equal((await a.call('/bookings/'+id,'PATCH',{...booking,zone:'t2',guests:4})).status,200);state=(await a.call('/bootstrap')).data;assert.equal(state.bookings[0].zone,'t2');assert.equal(state.bookings[0].guests,4);
    assert.equal((await a.call('/bookings/'+id+'/cancel','POST')).status,200);state=(await a.call('/bootstrap')).data;assert.equal(state.bookings[0].status,'cancelled');
  }finally{await f.close();}
});
test('Второй посетитель не видит и не изменяет записи первого',async()=>{
  const f=await fixture();try{const a=await f.visitor(),b=await f.visitor();const {data}=await a.call('/bookings','POST',booking);assert.equal((await b.call('/bookings/'+data.id)).status,404);assert.equal((await b.call('/bookings/'+data.id,'PATCH',booking)).status,404);assert.equal((await b.call('/bookings/'+data.id+'/cancel','POST')).status,404);assert.equal(((await b.call('/bootstrap')).data as State).bookings.length,0);
    await a.call('/favorites/wine-1','PUT',{saved:true});assert.deepEqual(((await b.call('/bootstrap')).data as State).favorites,[]);
  }finally{await f.close();}
});
test('Последнее место в слоте достаётся одному из двух запросов',async()=>{
  const f=await fixture();try{const a=await f.visitor(),b=await f.visitor();f.db.prepare('UPDATE slots SET capacity=1 WHERE date=? AND time=? AND zone=?').run(booking.date,booking.time,booking.zone);const results=await Promise.all([a.call('/bookings','POST',{...booking,guests:1}),b.call('/bookings','POST',{...booking,guests:1})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(f.db.prepare("SELECT count(*) AS n FROM bookings WHERE status='confirmed'").get()!.n,1);
  }finally{await f.close();}
});
test('Последнее место события и повтор записи защищены транзакцией',async()=>{
  const f=await fixture();try{const a=await f.visitor(),b=await f.visitor();const event=a.state.events.find(e=>e.kind==='dinner')!;f.db.prepare('UPDATE events SET capacity=1 WHERE id=?').run(event.id);const path='/events/'+event.id+'/register';const key=crypto.randomUUID();const results=await Promise.all([a.call(path,'POST',{guests:1},key),b.call(path,'POST',{guests:1})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await a.call(path,'POST',{guests:1},key)).status,200);assert.equal((await a.call(path,'POST',{guests:1})).status,409);
  }finally{await f.close();}
});
test('Пределы зон, порций, CSRF, конфликт ключа и цена проверяются сервером',async()=>{
  const f=await fixture();try{const a=await f.visitor();for(const n of [0,5,100])assert.equal((await a.call('/bookings','POST',{...booking,zone:'t1',guests:n})).status,400);
    const key=crypto.randomUUID();await a.call('/bookings','POST',booking,key);assert.equal((await a.call('/bookings','POST',{...booking,guests:3},key)).status,409);
    assert.equal((await a.call('/choices/2','PUT',{items:[{itemId:'dish-1',quantity:7,serving:'portion'}]})).status,400);const result=await a.call('/choices/2','PUT',{items:[{itemId:'dish-1',quantity:6,serving:'portion'}]});assert.equal(result.data.total,5340);
    const csrf=await fetch(f.base+'/api/favorites/wine-1',{method:'PUT',headers:{cookie:a.cookie,origin:'http://balcony.test','Content-Type':'application/json'},body:JSON.stringify({saved:true})});assert.equal(csrf.status,403);
  }finally{await f.close();}
});
test('Список ожидания, отмена и повторная запись работают с актуальными местами',async()=>{
  const f=await fixture();try{const a=await f.visitor();const full=a.state.events.find(e=>e.capacity===0)!;const path='/events/'+full.id+'/register';assert.equal((await a.call(path,'POST',{guests:2})).status,409);const waiting=await a.call(path,'POST',{guests:2,waiting:true});assert.equal(waiting.data.status,'waiting');assert.equal((await a.call('/registrations/'+waiting.data.id+'/cancel','POST')).status,200);assert.equal((await a.call(path,'POST',{guests:1,waiting:true})).status,200);
  }finally{await f.close();}
});
