import { NextRequest, NextResponse } from 'next/server';
import { dbOperations } from '@/lib/db';
import { verifySessionToken } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const s = await dbOperations.getAllSettings();
    return NextResponse.json({ enabled:!!s.biometric_enabled, type:s.biometric_type||'both', required:!!s.biometric_required });
  } catch { return NextResponse.json({ enabled:false, type:'both', required:false }); }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookie = request.cookies.get('session');
    if (!cookie) return NextResponse.json({ error:'Unauthorized' }, { status:401 });
    const uid = verifySessionToken(cookie.value);
    if (!uid)  return NextResponse.json({ error:'Unauthorized' }, { status:401 });
    const user = await dbOperations.getUserById(uid);
    if (!user || !['admin','moderator'].includes(user.role)) return NextResponse.json({ error:'Forbidden' }, { status:403 });
    const body = await request.json();
    const updates: Record<string,any> = {};
    if (body.biometric_enabled  !== undefined) updates.biometric_enabled  = !!body.biometric_enabled;
    if (body.biometric_type     !== undefined) updates.biometric_type     = body.biometric_type;
    if (body.biometric_required !== undefined) updates.biometric_required = !!body.biometric_required;
    for (const [k,v] of Object.entries(updates)) await dbOperations.setSetting(k, v, user.email);
    await dbOperations.logActivity({ user_id:user._id.toString(), user_email:user.email, action:`BIOMETRIC_UPDATED`, category:'admin', status:'success' });
    return NextResponse.json({ success:true, updated:updates });
  } catch (e) { return NextResponse.json({ error:String(e) }, { status:500 }); }
}
