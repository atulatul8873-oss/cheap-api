import { getSessionUser } from '@/lib/session';
import { prisma } from '@/lib/db';
import { handleProxy } from '@/lib/proxy/handler';
import { acceptsPlaygroundOrigin, reportFailure } from '@/lib/proxy/service-errors';

export async function POST(request: Request) {
  if (!acceptsPlaygroundOrigin(request.headers.get('origin'),request.headers.get('host'),process.env.APP_URL)) {
    return Response.json({error:{message:'Bad origin',type:'invalid_origin'}},{status:403});
  }
  try {
    const user = await getSessionUser();
    if (!user || user.banned || !user.emailVerifiedAt) return Response.json({error:{message:'Sign in with a verified email to use chat.'}},{status:401});
    if (user.mustChangePassword) return Response.json({error:{message:'Update your temporary password before using Chat.',type:'password_change_required'}},{status:403});
    const apiKey = await prisma.apiKey.findFirst({where:{userId:user.id,revoked:false,OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},orderBy:{createdAt:'asc'}});
    if (!apiKey) return Response.json({error:{message:'Create an active API key first.'}},{status:401});
    // The proxy reads and validates the same bounded JSON body as API clients.
    return await handleProxy({request,endpoint:'chat',preauth:{user,apiKey}});
  } catch (error) {
    const reference = reportFailure('playground',error);
    return Response.json({error:{message:`Chat is temporarily unavailable. Reference: ${reference}`,type:'service_unavailable',reference}},{status:503,headers:{'Cache-Control':'no-store','X-Error-Reference':reference}});
  }
}
