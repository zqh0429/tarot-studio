import test from 'node:test';
import assert from 'node:assert/strict';
import { fanAngle, fanIndex } from '../src/features/card-path.js';

test('all decks form one ordered arc with selectable positions',()=>{
  for(const count of [1,22,27,78]){
    let last=-Infinity;
    for(let i=0;i<count;i++){
      const a=fanAngle(i,count,.78);
      assert.ok(a>last && Math.abs(a)<=.78);
      assert.equal(fanIndex(Math.atan2(Math.sin(a),Math.cos(a)),count,.78),i);
      last=a;
    }
    assert.equal(fanIndex(-1,count,.78),0);
    assert.equal(fanIndex(1,count,.78),count-1);
  }
});
