import { Injectable } from '@nestjs/common';
@Injectable()
export class JobsService {
 async webhook(id:string,data:any){
  console.info(JSON.stringify({event:'mock-webhook-received',eventId:id,type:data?.type,receivedAt:new Date().toISOString()}));
  return {accepted:true};
 }
}
