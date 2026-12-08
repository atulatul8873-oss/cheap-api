import {object} from './provider-accounting';
const only=(o:Record<string,unknown>,keys:string[])=>Object.keys(o).every(k=>keys.includes(k));
const nameOk=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v);
const callId=(v:unknown):v is string=>typeof v==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);

export function validChatToolTurn(row:Record<string,unknown>): boolean {
  if(row.role==='tool') return only(row,['role','content','tool_call_id']) && callId(row.tool_call_id) && typeof row.content==='string';
  return row.role==='assistant' && only(row,['role','content','tool_calls']) && (row.content==null || typeof row.content==='string') && Array.isArray(row.tool_calls) && row.tool_calls.length>0 && row.tool_calls.length<=8 && row.tool_calls.every(value=>{
    const call=object(value),fn=object(call?.function);
    return !!call && only(call,['id','type','function']) && call.type==='function' && callId(call.id) && !!fn && only(fn,['name','arguments']) && nameOk(fn.name) && typeof fn.arguments==='string';
  });
}

export function validResponsesToolTurn(row:Record<string,unknown>): boolean {
  if(row.type==='function_call_output') return only(row,['type','call_id','output']) && callId(row.call_id) && typeof row.output==='string';
  return row.type==='function_call' && only(row,['type','call_id','name','arguments','id']) && callId(row.call_id) && nameOk(row.name) && typeof row.arguments==='string' && (row.id===undefined || callId(row.id));
}

export function validTools(body:Record<string,unknown>,responses:boolean) {
  if (!Array.isArray(body.tools)||body.tools.length===0||body.tools.length>8)return false;
  const names=new Set<string>();
  for(const value of body.tools){
    const tool=object(value);
    if(!tool||tool.type!=='function'||!only(tool,responses?['type','name','description','parameters','strict']:['type','function']))return false;
    const fn=responses?tool:object(tool.function);
    if(!fn||(!responses&&!only(fn,['name','description','parameters','strict']))||!nameOk(fn.name)||names.has(fn.name))return false;
    if(fn.description!==undefined&&typeof fn.description!=='string')return false;
    if(fn.strict!==undefined&&typeof fn.strict!=='boolean')return false;
    if(fn.parameters!==undefined&&(!object(fn.parameters)||Object.keys(fn.parameters as object).length===0))return false;
    names.add(fn.name);
  }
  const c=body.tool_choice;
  if(c===undefined||c==='auto'||c==='none'||c==='required')return true;
  const choice=object(c);
  if(!choice||choice.type!=='function'||!only(choice,responses?['type','name']:['type','function']))return false;
  const fn=responses?choice:object(choice.function);
  return !!fn&&(responses||only(fn,['name']))&&nameOk(fn.name)&&names.has(fn.name);
}
