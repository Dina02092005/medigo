import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
@Injectable()
export class JobsService implements OnModuleDestroy {
 private queue:Queue;
 constructor(){const url=new URL(process.env.REDIS_URL||'redis://localhost:6379');this.queue=new Queue('whatsapp-events',{connection:{host:url.hostname,port:Number(url.port||6379),...(url.username?{username:decodeURIComponent(url.username)}:{}),...(url.password?{password:decodeURIComponent(url.password)}:{}),maxRetriesPerRequest:null}})}
 async webhook(id:string,data:unknown){return this.queue.add('process-webhook',data,{jobId:id.replace(/[^a-zA-Z0-9_-]/g,'_'),attempts:5,backoff:{type:'exponential',delay:1000},removeOnComplete:1000,removeOnFail:5000})}
 async onModuleDestroy(){await this.queue.close()}
}
