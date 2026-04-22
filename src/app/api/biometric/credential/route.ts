import { NextRequest, NextResponse } from 'next/server';
import { dbOperations } from '@/lib/db';
import { verifySessionToken } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const cookie = request.cookies.get('session');
    if (!cookie) return NextResponse.json({ registered:false });
    const uid = verifySessionToken(cookie.value);
    if (!uid)  return NextResponse.json({ registered:false });
    const user = await dbOperations.getUserById(uid) as any;
    return NextResponse.json({ registered:!!(user?.biometric_credential_id), credentialId:user?.biometric_credential_id||null });
  } catch { return NextResponse.json({ registered:false }); }
}

export async function POST(request: NextRequest) {
  try {
    const cookie = request.cookies.get('session');
    if (!cookie) return NextResponse.json({ error:'Unauthorized' }, { status:401 });
    const uid = verifySessionToken(cookie.value);
    if (!uid)  return NextResponse.json({ error:'Unauthorized' }, { status:401 });
    const { credentialId, publicKey, deviceName } = await request.json();
    if (!credentialId) return NextResponse.json({ error:'credentialId required' }, { status:400 });
    await dbOperations.updateUser(uid, { biometric_credential_id:credentialId, biometric_public_key:publicKey||'', biometric_device_name:deviceName||'Unknown', biometric_registered_at:new Date() });
    await dbOperations.logActivity({ user_id:uid, action:'BIOMETRIC_REGISTERED', category:'security', status:'success' });
    return NextResponse.json({ success:true });
  } catch (e) { return NextResponse.json({ error:String(e) }, { status:500 }); }
}

export async function DELETE(request: NextRequest) {
  try {
    const cookie = request.cookies.get('session');
    if (!cookie) return NextResponse.json({ error:'Unauthorized' }, { status:401 });
    const uid = verifySessionToken(cookie.value);
    if (!uid)  return NextResponse.json({ error:'Unauthorized' }, { status:401 });
    await dbOperations.updateUser(uid, { biometric_credential_id:null, biometric_public_key:null, biometric_device_name:null });
    return NextResponse.json({ success:true });
  } catch (e) { return NextResponse.json({ error:String(e) }, { status:500 }); }
}
