'use strict';
const {spawn}=require('node:child_process');
const {Client}=require('pg');

// One server per callback. No shell, npm downloads or inherited database settings.
async function withPostgres(check){
  const cli=require.resolve('@viberaven/pg/cli.mjs');
  const env={};
  for(const key of ['SystemRoot','WINDIR','TEMP','TMP','TMPDIR','PATH','LANG','TZ']){
    if(process.env[key])env[key]=process.env[key];
  }
  const server=spawn(process.execPath,[cli,'--quiet','--max-clients','5'],{
    env,stdio:['ignore','pipe','pipe'],windowsHide:true
  });
  const done=new Promise(resolve=>{server.once('close',resolve);server.once('error',resolve)});
  const clients=[];
  let startup;
  try{
    server.stderr.resume();
    const url=await new Promise((resolve,reject)=>{
      let text='';
      startup=setTimeout(()=>reject(new Error('Postgres startup timeout')),25000);
      server.once('error',reject);
      server.once('close',()=>reject(new Error('Postgres exited before a port was available')));
      server.stdout.on('data',data=>{
        text+=data.toString('utf8');
        if(text.length>1024)return reject(new Error('Unexpected database output'));
        if(!text.includes('\n'))return;
        const match=/^DATABASE_URL=postgresql:\/\/postgres@127\.0\.0\.1:(\d+)\/postgres\?sslmode=disable\r?\n/.exec(text);
        if(!match)return reject(new Error('Expected a local PostgreSQL endpoint'));
        resolve(Number(match[1]));
      });
    });
    clearTimeout(startup);
    for(let i=0;i<3;i++){
      const c=new Client({host:'127.0.0.1',port:url,database:'postgres',user:'postgres',password:async()=>'',ssl:false,
        connectionTimeoutMillis:5000,query_timeout:9000,options:'-c statement_timeout=7000'});
      await c.connect();clients.push(c);
    }
    return await check(clients);
  }finally{
    clearTimeout(startup);
    await Promise.allSettled(clients.map(c=>c.end()));
    if(server.pid&&server.exitCode===null&&server.signalCode===null)server.kill();
    const kill=setTimeout(()=>{if(server.pid&&server.exitCode===null&&server.signalCode===null)server.kill('SIGKILL')},2500);
    try{await done}finally{clearTimeout(kill)}
  }
}
module.exports={withPostgres};
