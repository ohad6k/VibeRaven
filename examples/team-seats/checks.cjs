'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {takeSeat,joinTeam,inTeam}=require('./seats.cjs');

async function check([owner,a,b]){
  const first=async(c,sql)=>(await c.query(sql)).rows;
  const note=[];
  const membership=()=>first(owner,'SELECT team_id,member_id FROM seats.members ORDER BY 1,2');
  const seats=async t=>(await first(owner,'SELECT available FROM seats.teams WHERE team_id='+t))[0].available;
  const version=(await first(owner,'SHOW server_version'))[0].server_version;
  await owner.query(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
  await owner.query('INSERT INTO seats.teams VALUES (1,2),(2,1),(3,1)');
  assert.equal(await joinTeam(a,1,11),'joined');
  assert.equal(await joinTeam(a,1,11),'already joined');
  assert.equal(await seats(1),1,'retry consumed another seat');
  assert.equal(await joinTeam(a,2,11),'joined');
  note.push('retry counted once and the same person can join another team');

  await a.query('BEGIN');
  try{
    await inTeam(a,1);
    assert.deepEqual(await first(a,'SELECT team_id FROM seats.members'),[{team_id:1}],'unexpected team visible');
    await assert.rejects(a.query('INSERT INTO seats.members VALUES (2,21)'),{code:'42501'});
  }finally{await a.query('ROLLBACK')}
  note.push('team 1 cannot read or add a team 2 member');

  // Hold the last seat in A. Require proof that B actually waited for A.
  const pid=async c=>(await first(c,'SELECT pg_backend_pid() AS pid'))[0].pid;
  const pa=await pid(a),pb=await pid(b);
  assert.notEqual(pa,pb);
  await a.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  let pending,overlap=false;
  try{
    assert.equal(await takeSeat(a,3,31),'joined');
    pending=joinTeam(b,3,32).then(value=>({value}),error=>({error}));
    const start=performance.now();
    do{
      const r=await owner.query('SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS waiting',[pa,pb]);
      if(r.rows[0].waiting){overlap=true;break}
      await new Promise(done=>setTimeout(done,15));
    }while(performance.now()-start<2500);
    assert(overlap,'no evidence of contention, retry on an idle machine');
    await a.query('COMMIT');
  }catch(e){await a.query('ROLLBACK');if(pending)await pending;throw e}
  const result=await pending;
  if(result.error)throw result.error;
  assert.equal(result.value,'full','second member was accepted');
  assert.equal(await seats(3),0);
  assert.deepEqual(await membership(),[{team_id:1,member_id:11},{team_id:2,member_id:11},{team_id:3,member_id:31}],'unexpected membership after retry or lost race');
  note.push('B waited for A, then lost the last seat without leaving a member row');
  return {version,overlap,note};
}
module.exports={check};
