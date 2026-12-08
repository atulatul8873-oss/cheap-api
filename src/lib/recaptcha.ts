export function recaptchaSiteKey() { return process.env.RECAPTCHA_SITE_KEY?.trim() ?? ''; }

export async function verifyRecaptcha(token: unknown): Promise<boolean> {
  const secret=process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret || typeof token !== 'string' || !token.trim() || token.length>8192) return false;
  try {
    const host=new URL(process.env.APP_URL ?? '').hostname;
    const response=await fetch('https://www.google.com/recaptcha/api/siteverify',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
      body:new URLSearchParams({secret,response:token.trim()}),
    });
    if (!response.ok) return false;
    const data=await response.json() as {success?:boolean;hostname?:string;score?:number};
    return data.success===true && data.hostname===host && data.score===undefined;
  } catch { return false; }
}
