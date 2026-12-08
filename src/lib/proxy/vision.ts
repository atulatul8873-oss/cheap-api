import { object } from './provider-accounting';

// Inline, small PNG only. No remote fetching, animations, or user-selected high detail.
function smallPng(url: unknown) {
  if (typeof url !== 'string' || url.length > 105000) return false;
  const match=/^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
  if (!match || match[1].length % 4) return false;
  try {
    const b=Buffer.from(match[1],'base64');
    if(b.length<45 || b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR')return false;
    const w=b.readUInt32BE(16),h=b.readUInt32BE(20);
    if(!w||!h||w>512||h>512)return false;
    let seenData=false;
    for(let p=8;p+12<=b.length;){
      const n=b.readUInt32BE(p), type=b.toString('ascii',p+4,p+8), next=p+12+n;
      if(next>b.length || !['IHDR','PLTE','tRNS','sRGB','gAMA','pHYs','IDAT','IEND'].includes(type))return false;
      if(type==='IDAT')seenData=true;
      if(type==='IEND')return seenData&&n===0&&next===b.length;
      p=next;
    }
  } catch { return false; }
  return false;
}

export function validVisionPart(part:Record<string,unknown>, mode:'text'|'input_text') {
  if(mode==='text'){
    const image=object(part.image_url);
    return part.type==='image_url'&&Object.keys(part).every(k=>['type','image_url'].includes(k))&&!!image&&Object.keys(image).every(k=>['url','detail'].includes(k))&&[undefined,'auto','low'].includes(image.detail as string|undefined)&&smallPng(image.url);
  }
  return part.type==='input_image'&&Object.keys(part).every(k=>['type','image_url','detail'].includes(k))&&[undefined,'auto','low'].includes(part.detail as string|undefined)&&smallPng(part.image_url);
}

export function meteredInput(input:unknown) {
  let images=0;
  const content=Array.isArray(input)?input.map(value=>{
    const row=object(value);
    if(!row||!Array.isArray(row.content))return value;
    return {...row,content:row.content.map(v=>{
      const p=object(v);
      if(p?.type==='image_url'||p?.type==='input_image'){images++;return {type:p.type};}
      return v;
    })};
  }):input;
  return {content,images};
}
