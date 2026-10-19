import dotenv from 'dotenv';
dotenv.config({path:process.env.NODE_ENV==='production'?undefined:'../.env'});
import { Worker } from 'bullmq';
const redisUrl=new URL(process.env.REDIS_URL||'redis://localhost:6379');
const connection={host:redisUrl.hostname,port:Number(redisUrl.port||6379),...(redisUrl.password?{password:decodeURIComponent(redisUrl.password)}:{}),...(redisUrl.username?{username:decodeURIComponent(redisUrl.username)}:{}),maxRetriesPerRequest:null as null};
const worker=new Worker('whatsapp-events',async job=>{
  // Mock adapter keeps local development credential-free; production delivery must use Meta Cloud API.
  if((process.env.WHATSAPP_ADAPTER||'mock')==='mock')console.info(JSON.stringify({event:'mock-whatsapp-event',jobId:job.id,type:job.data?.type,receivedAt:new Date().toISOString()}));
  else throw new Error('Live WhatsApp worker adapter is not configured; refusing to send');
  return {accepted:true};
},{connection,concurrency:8});
worker.on('failed',(job,error)=>console.error(JSON.stringify({event:'job-failed',jobId:job?.id,message:error.message})));
worker.on('error',error=>console.error(JSON.stringify({event:'worker-error',message:error.message})));
const shutdown=async()=>{await worker.close();process.exit(0)};process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
