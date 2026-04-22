'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { FaFingerprint, FaCheckCircle, FaTimesCircle, FaMobileAlt } from 'react-icons/fa';

interface Props {
  onSuccess: (credentialId: string) => void;
  onSkip?:   () => void;
  mode:      'register' | 'authenticate';
  userId:    string;
  userName:  string;
  bioType?:  'both' | 'fingerprint' | 'face';
}

function buf2b64(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
function b642buf(b64: string): ArrayBuffer {
  const bin = atob(b64.replace(/-/g,'+').replace(/_/g,'/'));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}

type S = 'checking'|'idle'|'scanning'|'success'|'error'|'unsupported';

export default function BiometricAuth({ onSuccess, onSkip, mode, userId, userName, bioType='both' }: Props) {
  const [status,  setStatus]  = useState<S>('checking');
  const [message, setMessage] = useState('');

  useEffect(() => {
    (async () => {
      if (typeof window === 'undefined' || !window.PublicKeyCredential) { setStatus('unsupported'); return; }
      try {
        const ok = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        setStatus(ok ? 'idle' : 'unsupported');
      } catch { setStatus('unsupported'); }
    })();
  }, []);

  const handleRegister = useCallback(async () => {
    setStatus('scanning'); setMessage('Touch sensor or look at camera…');
    try {
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rp: { name:'Secure Voting System', id:window.location.hostname },
          user: { id:new TextEncoder().encode(userId.slice(0,64)), name:userName, displayName:userName },
          pubKeyCredParams: [{alg:-7,type:'public-key'},{alg:-257,type:'public-key'}],
          authenticatorSelection: { authenticatorAttachment:'platform', userVerification:'required', requireResidentKey:false },
          timeout:60000, attestation:'none',
        },
      }) as PublicKeyCredential|null;
      if (!cred) throw new Error('Cancelled');
      const credId = buf2b64(cred.rawId);
      const r = await fetch('/api/biometric/credential', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ credentialId:credId, publicKey:buf2b64((cred.response as AuthenticatorAttestationResponse).attestationObject),
          deviceName:/iPhone/i.test(navigator.userAgent)?'iPhone':/Android/i.test(navigator.userAgent)?'Android':'Desktop' }),
      });
      if (!r.ok) throw new Error('Failed to save');
      setStatus('success'); setMessage('✅ Biometric registered!');
      setTimeout(() => onSuccess(credId), 1200);
    } catch (e: any) {
      setStatus('error');
      setMessage(e?.name==='NotAllowedError'?'Cancelled — try again.':e?.name==='InvalidStateError'?'Already registered.':e?.message||'Failed.');
    }
  }, [userId, userName, onSuccess]);

  const handleAuthenticate = useCallback(async () => {
    setStatus('scanning'); setMessage('Touch sensor or look at camera…');
    try {
      const { credentialId } = await (await fetch('/api/biometric/credential')).json();
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rpId:window.location.hostname, userVerification:'required',
          allowCredentials: credentialId ? [{id:b642buf(credentialId),type:'public-key',transports:['internal'] as AuthenticatorTransport[]}] : [],
          timeout:60000,
        },
      }) as PublicKeyCredential|null;
      if (!assertion) throw new Error('Cancelled');
      setStatus('success'); setMessage('✅ Identity verified!');
      setTimeout(() => onSuccess(buf2b64(assertion.rawId)), 1000);
    } catch (e: any) {
      setStatus('error');
      setMessage(e?.name==='NotAllowedError'?'Cancelled or timed out.':e?.message||'Failed.');
    }
  }, [onSuccess]);

  if (status==='unsupported') return (
    <div className="rounded-xl border border-gray-700/50 bg-gray-800/30 p-4 text-center">
      <FaMobileAlt className="text-gray-500 text-xl mx-auto mb-2"/>
      <p className="text-gray-400 text-sm font-medium">Biometric Not Available</p>
      <p className="text-gray-500 text-xs mt-1 mb-3">Needs HTTPS + Chrome/Safari + device with fingerprint/face.</p>
      {onSkip && <button type="button" onClick={onSkip} className="text-cyan-400 text-xs underline">Continue without biometric</button>}
    </div>
  );
  if (status==='checking') return (
    <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-center">
      <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto mb-2"/>
      <p className="text-gray-400 text-xs">Checking support…</p>
    </div>
  );

  const bioLabel = bioType==='fingerprint'?'Fingerprint':bioType==='face'?'Face ID':'Fingerprint / Face';
  const ringCls = status==='scanning'?'border-cyan-400 bg-cyan-500/20 animate-pulse':status==='success'?'border-green-400 bg-green-500/20':status==='error'?'border-red-400 bg-red-500/20':'border-gray-600 bg-gray-800';

  return (
    <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-5 text-center">
      <div className={`w-14 h-14 rounded-full border-2 flex items-center justify-center mx-auto mb-3 ${ringCls}`}>
        {status==='success'?<FaCheckCircle className="text-xl text-green-400"/>:status==='error'?<FaTimesCircle className="text-xl text-red-400"/>:
         <FaFingerprint className={`text-xl text-cyan-400 ${status==='scanning'?'animate-pulse':''}`}/>}
      </div>
      <h3 className="text-white font-semibold text-sm mb-1">{mode==='register'?`Register ${bioLabel}`:`${bioLabel} Login`}</h3>
      <p className="text-gray-400 text-xs mb-3">{mode==='register'?'Link your biometric to this account':'Touch sensor or look at camera'}</p>
      {message && <p className={`text-xs mb-3 ${status==='success'?'text-green-400':status==='error'?'text-red-400':'text-cyan-300'}`}>{message}</p>}
      {(status==='idle'||status==='error') && (
        <div className="flex gap-2 justify-center">
          <button type="button" onClick={mode==='register'?handleRegister:handleAuthenticate}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors">
            <FaFingerprint/>{mode==='register'?'Register Now':'Verify Now'}
          </button>
          {onSkip && <button type="button" onClick={onSkip} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm transition-colors">Skip</button>}
        </div>
      )}
      {status==='scanning' && <p className="text-cyan-400 text-xs animate-pulse">Waiting for biometric…</p>}
    </div>
  );
}
