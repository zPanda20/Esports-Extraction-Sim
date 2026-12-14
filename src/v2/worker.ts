import {reconstructMatch} from './replay';
import { advanceWeek, advancePlayoffs, offseason, validateWorld, setup } from './league';
import { simulate } from './match';
import { type World } from './model';
self.onmessage=(event)=>{
  const {job,action,world,record,input}=event.data;
  try {
    if(action==='replay'){
      const replay=reconstructMatch(record);
      self.postMessage({job,type:'replay',record:replay});return;
    }
    if(action==='exhibition'){self.postMessage({job,type:'replay',record:simulate(input,true)});return;}
    const w:World=world;validateWorld(w);
    const progress=(message:string)=>self.postMessage({job,type:'progress',message});
    if(action==='week')advanceWeek(w,progress);
    else if(action==='playoffs')advancePlayoffs(w,progress);
    else if(action==='offseason')offseason(w);
    else {
      const target=w.game.season+(action==='decade'?10:1);
      while(w.game.season<target){if(w.game.phase==='regular')advanceWeek(w,progress);else if(w.game.phase==='split_playoffs')advancePlayoffs(w,progress);else offseason(w);}
    }
    validateWorld(w);self.postMessage({job,type:'world',world:w});
  }catch(error){self.postMessage({job,type:'error',message:error instanceof Error?error.message:String(error)});}
};
