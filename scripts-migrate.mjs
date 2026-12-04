import fs from 'fs'; import path from 'path'; import pg from 'pg';
const c=new pg.Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:false}});
await c.connect();
await c.query(`create table if not exists public.schema_migrations (filename text primary key, applied_at timestamptz not null default now())`);
const done=new Set((await c.query('select filename from public.schema_migrations')).rows.map(r=>r.filename));
// 0001 was already applied manually
if(!done.has('0001_schema.sql') && (await c.query("select to_regclass('public.leads') t")).rows[0].t){
  await c.query('insert into public.schema_migrations (filename) values ($1)',['0001_schema.sql']); done.add('0001_schema.sql');
  console.log('marked 0001_schema.sql as applied');
}
const files=fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort();
for(const f of files){
  if(done.has(f)){ console.log('skip',f); continue; }
  process.stdout.write('applying '+f+' ... ');
  try{
    await c.query(fs.readFileSync(path.join('supabase/migrations',f),'utf8'));
    await c.query('insert into public.schema_migrations (filename) values ($1)',[f]);
    console.log('OK');
  }catch(e){ console.log('FAILED'); console.error(e.message); process.exit(1); }
}
await c.end();
