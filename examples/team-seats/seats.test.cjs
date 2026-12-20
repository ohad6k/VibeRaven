'use strict';
const test=require('node:test');
const {check}=require('./checks.cjs');
const {withPostgres}=require('./postgres.cjs');
test('team membership, tenant isolation and the last seat',{timeout:45000},async()=>{
  const {version,note}=await withPostgres(check);
  console.log('VibeRaven · PostgreSQL '+version);
  for(const observation of note)console.log(observation);
});
