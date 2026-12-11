// Código de acesso de 9 dígitos. Regra pura: não sabe nada de rede nem de Electron.
export const CODE_LENGTH = 9;
// Mantido do nome antigo (Ajuda Remota) de propósito: assim versões 1.0.x e o Lendhand se conectam entre si.
// Nunca aparece na tela.
export const PEER_PREFIX = 'ajudaremota-';

/** @param {(max:number)=>number} randomInt devolve inteiro em [0, max) */
export function generateCode(randomInt = (max) => Math.floor(Math.random() * max)) {
  let code = String(1 + randomInt(9)); // primeiro dígito 1-9: nunca começa com zero
  while (code.length < CODE_LENGTH) code += String(randomInt(10));
  return code;
}

export function normalizeCode(input) {
  const digits = String(input ?? '').replace(/[\s.\-_]/g, '');
  if (!/^\d+$/.test(digits) || digits.length !== CODE_LENGTH) {
    throw new Error('Código deve ter 9 dígitos');
  }
  return digits;
}

export function formatCode(code) {
  const c = normalizeCode(code);
  return `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6)}`;
}

export function peerIdFor(code) {
  return PEER_PREFIX + normalizeCode(code);
}
