import test from "node:test";
import assert from "node:assert/strict";
import { SEATS, SCENERY, SEAT_ANIMATION_MS, createPlayerState, stepPlayer, findNearbySeat, findNearbyAction, actionAt, toggleSeat, advanceSeatAnimation, findNearbyInteractable } from "../src/world.js";

function reachable() {
  const queue=[createPlayerState()],seen=new Set(),seats=new Map();
  for(let i=0;i<queue.length;i++) {
    const p=queue[i];
    for(const direction of ["up","down","left","right"]) {
      const seat=findNearbyAction({...p,direction});
      if(seat?.kind==="seat"&&!seats.has(seat.id))seats.set(seat.id,{...p,direction});
    }
    for(const direction of [{x:0,y:1},{x:0,y:-1},{x:1,y:0},{x:-1,y:0}]) {
      const n=stepPlayer(p,direction,50),key=`${n.x.toFixed(1)},${n.y.toFixed(1)}`;
      if(!seen.has(key)){seen.add(key);queue.push(n);}
    }
  }
  return seats;
}
const approaches=reachable();
function finish(player,reduced=false) { for(let i=0;i<10;i++)player=advanceSeatAnimation(player,50,reduced);return player; }

test("all existing seating furniture has a frozen, reachable interaction",()=>{
  assert.equal(SEATS.length,7);assert.equal(approaches.size,SEATS.length);assert.ok(Object.isFrozen(SEATS));
  for(const seat of SEATS){
    assert.ok(Object.isFrozen(seat)&&Object.isFrozen(seat.pose));
    const prop=SCENERY.find(p=>p.id===seat.id);assert.equal(seat.footprint,prop.solid);
    assert.equal(actionAt(prop.x+prop.width/2,prop.y+prop.height/2)?.id,seat.id);
  }
});

test("every seat animates in, holds its pose, and restores the original safe exit",()=>{
  for(const seat of SEATS){
    const start=approaches.get(seat.id),before={...start},sitting=toggleSeat(start,seat);
    assert.equal(sitting.seat.phase,"sitting");assert.deepEqual(start,before);
    assert.equal(toggleSeat(sitting,seat),sitting,"transition ignores repeated interaction");
    const halfway=advanceSeatAnimation(sitting,50);
    assert.ok(halfway.seat.elapsed>0&&halfway.seat.elapsed<SEAT_ANIMATION_MS);
    assert.notDeepEqual([halfway.x,halfway.y],[start.x,start.y]);
    const seated=finish(halfway);
    assert.equal(seated.seat.phase,"seated");assert.equal(seated.x,seat.pose.x);assert.equal(seated.y,seat.pose.y);
    assert.equal(stepPlayer(seated,{x:1,y:0},50),seated,"cannot walk through furniture while seated");
    assert.equal(findNearbyAction(seated).actionLabel,"Stand up");
    const standing=toggleSeat(seated,seat);assert.equal(standing.seat.phase,"standing");
    assert.equal(toggleSeat(standing,seat),standing);
    const end=finish(standing);assert.equal(end.seat,undefined);
    assert.deepEqual({x:end.x,y:end.y,direction:end.direction},{x:start.x,y:start.y,direction:start.direction});
  }
});

test("far-away or unknown seats cannot teleport the player",()=>{
  const spawn=createPlayerState();assert.equal(toggleSeat(spawn,SEATS[0]),spawn);
  assert.equal(toggleSeat(spawn,{id:"not-a-seat"}),spawn);
});

test("reduced motion skips transitions but still sits and stands",()=>{
  const seat=SEATS[0],start=approaches.get(seat.id);
  const seated=advanceSeatAnimation(toggleSeat(start,seat),0,true);assert.equal(seated.seat.phase,"seated");
  const end=advanceSeatAnimation(toggleSeat(seated,seat),0,true);
  assert.equal(end.seat,undefined);assert.equal(end.x,start.x);assert.equal(end.y,start.y);
});

test("invalid animation time does not advance and portfolio station APIs stay separate",()=>{
  const seat=SEATS[0],player=toggleSeat(approaches.get(seat.id),seat);
  for(const delta of [-1,NaN,Infinity])assert.equal(advanceSeatAnimation(player,delta).seat.elapsed,0);
  assert.ok(findNearbyInteractable(createPlayerState(286,112)));
  const chair=SEATS.find(s=>s.id==="eng-chair");assert.equal(findNearbyAction(approaches.get(chair.id)).kind,"seat");
});
