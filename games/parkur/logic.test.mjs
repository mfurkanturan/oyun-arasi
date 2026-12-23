import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE, COURSE_LENGTH, LANES, createGame, start, pause, steer, jump, slide, step } from './logic.js';

test('fresh run starts centered and points down the 720 m course',()=>{
  const game=createGame();assert.equal(game.status,'ready');assert.equal(game.lane,1);assert.equal(game.x,0);assert.equal(COURSE_LENGTH,720);
});
test('şerit değişimi komşu şeride geçer ve kenarda durur',()=>{
  let game=start(createGame());game=steer(game,-1);assert.equal(LANES[game.lane],-2.5);game=steer(game,-1);assert.equal(game.lane,0);assert.equal(steer(game,-1),game);game=steer(game,1);assert.equal(LANES[game.lane],0);
});
test('koşucu seçilen şeride kayar',()=>{
  let game=steer(start(createGame()),-1);for(let i=0;i<8;i++)game=step(game,.05);
  assert.ok(game.x<0);assert.equal(game.x,LANES[0]);
});
test('jump rises then lands; slide cannot cancel an airborne jump',()=>{
  let game=jump(start(createGame()));assert.equal(game.jumping,true);game=slide(game);assert.equal(game.sliding,0);for(let i=0;i<50;i++)game=step(game,1/60);assert.equal(game.jumping,false);assert.equal(game.y,0);
});
test('slide has a bounded active window and jump cannot cancel it',()=>{
  let game=slide(start(createGame()));assert.ok(game.sliding>0);assert.equal(jump(game),game);for(let i=0;i<50;i++)game=step(game,1/60);assert.equal(game.sliding,0);
});
test('pause freezes course position and resumes',()=>{
  let game=start(createGame());game=step(game,.05);game=pause(game);const d=game.distance;game=step(game,.05);assert.equal(game.distance,d);game=pause(game);assert.equal(game.status,'running');
});
test('course contains a stable sequence of jump, slide and gap challenges',()=>{
  assert.equal(COURSE.length,13);assert.deepEqual([...new Set(COURSE.map(h=>h.type))].sort(),['gap','jump','slide']);assert.ok(COURSE.every((h,i)=>i===0||h.z>COURSE[i-1].z));
});
test('a missed hazard costs time and recovers at a checkpoint instead of ending the run',()=>{
  let game=start(createGame());
  while(game.crashes===0)game=step(game,1/60);
  assert.equal(game.status,'running');assert.equal(game.crashes,1);assert.ok(game.time>game.distance/13);assert.ok(game.distance<72);
});
test('a clean jump clears its matching hazard',()=>{
  let game=start(createGame());
  while(game.distance<67)game=step(game,1/60);
  game=jump(game);
  while(game.distance<72.1)game=step(game,1/60);
  assert.equal(game.crashes,0);assert.ok(game.collected.includes(0));
});
test('finishing the route ends the run and awards progress score',()=>{
  let game=start(createGame());game={...game,distance:COURSE_LENGTH-.4};game=step(game,.05);
  assert.equal(game.status,'over');assert.equal(game.distance,COURSE_LENGTH);assert.ok(game.score>0);
});
