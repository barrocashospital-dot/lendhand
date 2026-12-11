// Código de verificação: os dois PCs calculam a partir das impressões digitais (fingerprints)
// das chaves DTLS da conexão. Se alguém estiver no meio, as chaves diferem e o código também.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O/1/I para não confundir

export function fingerprintFromSdp(sdp) {
  const m = /a=fingerprint:sha-256 ([0-9A-F:]+)/i.exec(sdp ?? '');
  return m ? m[1].toUpperCase() : null;
}

export async function verificationCode(fpA, fpB) {
  if (!fpA || !fpB) throw new Error('Impressões digitais ausentes');
  const joined = [fpA.toUpperCase(), fpB.toUpperCase()].sort().join('|');
  const digest = new Uint8Array(
    await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(joined)),
  );
  let out = '';
  for (let i = 0; i < 4; i++) out += ALPHABET[digest[i] % ALPHABET.length];
  return out;
}
