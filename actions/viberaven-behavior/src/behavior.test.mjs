import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, shouldFail } from './behavior.mjs';

test('required mode allows only a confirmed match',()=>{
  for(const d of ['MATCH','DIFFERENCE','INCONCLUSIVE','BLOCK',undefined]){
    assert.equal(shouldFail(d,'strict'),d!=='MATCH');
    assert.equal(shouldFail(d,'never'),false);
  }
  assert.equal(shouldFail('DIFFERENCE','block'),false);
  assert.equal(shouldFail('DIFFERENCE','difference'),true);
  assert.equal(shouldFail('BLOCK','block'),true);
  assert.equal(shouldFail('MATCH','typo'),true);
});
test('a scoped assertion never claims full body equivalence or quotes request payloads',()=>{
  const cwd=mkdtempSync(join(tmpdir(),'vr-action-'));
  try{
    writeFileSync(join(cwd,'viberaven.app.json'),JSON.stringify({steps:[
      {path:'/inbox',method:'POST',compare:'contains',contains:'inbox',body:{label:'omit-me'}}
    ]}));
    const msg=render({decision:'MATCH'},{base:'main',cwd,version:'2.0.0'});
    assert.match(msg,/Other body bytes may differ/);
    assert.doesNotMatch(msg,/omit-me/);
    assert.match(msg,/viberaven@2\.0\.0/);
  }finally{rmSync(cwd,{recursive:true,force:true});}
});
