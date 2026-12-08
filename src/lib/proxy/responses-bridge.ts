import {object} from './provider-accounting';

export function responseToChat(body:Record<string,unknown>): Record<string,unknown>|null {
  if (!Object.keys(body).every(k=>['model','input','instructions','stream','max_output_tokens','store'].includes(k)) || (body.store!==undefined && body.store!==false) || (body.stream!==undefined && typeof body.stream!=='boolean')) return null;
  const messages:{role:string;content:string}[]=[];
  if (body.instructions!==undefined) {
    if (typeof body.instructions!=='string')return null;
    if (body.instructions)messages.push({role:'system',content:body.instructions});
  }
  if(typeof body.input==='string') messages.push({role:'user',content:body.input});
  else if(Array.isArray(body.input)) for(const value of body.input){
    const m=object(value);
    if(!m||!Object.keys(m).every(k=>['type','role','content'].includes(k))||(m.type!==undefined&&m.type!=='message')||!['user','assistant','system','developer'].includes(String(m.role)))return null;
    let content=m.content;
    if(Array.isArray(content)){
      if(!content.every(v=>{const p=object(v);return p&&Object.keys(p).every(k=>['type','text'].includes(k))&&(p.type==='input_text'||p.type==='output_text')&&typeof p.text==='string'}))return null;
      content=content.map(p=>p.text).join('');
    }
    if(typeof content!=='string'||!content)return null;
    messages.push({role:String(m.role),content});
  } else return null;
  // Buffer upstream once, using the same paid chat accounting and selected key.
  return {model:body.model,messages,max_tokens:body.max_output_tokens,stream:false};
}

export async function chatToResponse(result:Response, model:string, stream:boolean) {
  if(!result.ok)return result;
  const data=object(await result.json());
  const text=Array.isArray(data?.choices) ? object(object(data.choices[0])?.message)?.content : undefined;
  if(typeof text!=='string')return Response.json({error:{message:'The provider did not return a text response.',code:'upstream_error',type:'upstream_error'}},{status:502,headers:{'Access-Control-Allow-Origin':'*'}});
  const id=`resp_${crypto.randomUUID().replaceAll('-','')}`;
  const part={type:'output_text',text,annotations:[]};
  const message={id:`msg_${id.slice(5)}`,type:'message',role:'assistant',status:'completed',content:[part]};
  const u=object(data?.usage);
  const usage=u ? {input_tokens:u.prompt_tokens,output_tokens:u.completion_tokens,total_tokens:u.total_tokens,input_tokens_details:u.prompt_tokens_details,output_tokens_details:u.completion_tokens_details} : null;
  const response={id,object:'response',model,created_at:Math.floor(Date.now()/1000),status:'completed',output:[message],usage};
  const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
  if(!stream)return Response.json(response,{headers});
  const base={output_index:0,content_index:0,item_id:message.id};
  const initial={...response,status:'in_progress',output:[],usage:null};
  const events=[
    ['response.created',{response:initial}],['response.in_progress',{response:initial}],
    ['response.output_item.added',{output_index:0,item:{...message,status:'in_progress',content:[]}}],
    ['response.content_part.added',{...base,part:{...part,text:''}}],['response.output_text.delta',{...base,delta:text}],
    ['response.output_text.done',{...base,text}],['response.content_part.done',{...base,part}],
    ['response.output_item.done',{output_index:0,item:message}],['response.completed',{response}],
  ] as const;
  return new Response(events.map(([type,payload],sequence_number)=>`event: ${type}\ndata: ${JSON.stringify({type,sequence_number,...payload})}\n\n`).join(''),{headers:{...headers,'Content-Type':'text/event-stream; charset=utf-8'}});
}
