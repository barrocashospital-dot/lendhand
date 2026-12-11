// KeyboardEvent.code (navegador) -> Virtual-Key do Windows.
// Tabela fechada: tecla fora dela é ignorada, o que também serve de filtro de segurança.
const map = new Map();
const add = (code, vk, extended = false) => map.set(code, { vk, extended });

for (let i = 0; i < 26; i++) add('Key' + String.fromCharCode(65 + i), 0x41 + i);
for (let i = 0; i <= 9; i++) add('Digit' + i, 0x30 + i);
for (let i = 1; i <= 12; i++) add('F' + i, 0x6f + i);
for (let i = 0; i <= 9; i++) add('Numpad' + i, 0x60 + i);

[
  ['Backspace', 0x08], ['Tab', 0x09], ['Enter', 0x0d], ['ShiftLeft', 0xa0], ['ShiftRight', 0xa1],
  ['ControlLeft', 0xa2], ['AltLeft', 0xa4], ['Pause', 0x13], ['CapsLock', 0x14], ['Escape', 0x1b],
  ['Space', 0x20], ['NumpadMultiply', 0x6a], ['NumpadAdd', 0x6b], ['NumpadSubtract', 0x6d],
  ['NumpadDecimal', 0x6e], ['NumpadComma', 0xc2], ['ScrollLock', 0x91],
  ['Semicolon', 0xba], ['Equal', 0xbb], ['Comma', 0xbc], ['Minus', 0xbd], ['Period', 0xbe],
  ['Slash', 0xbf], ['Backquote', 0xc0], ['BracketLeft', 0xdb], ['Backslash', 0xdc],
  ['BracketRight', 0xdd], ['Quote', 0xde], ['IntlBackslash', 0xe2], ['IntlRo', 0xc1],
].forEach(([c, vk]) => add(c, vk));

[
  ['ControlRight', 0xa3], ['AltRight', 0xa5], ['MetaLeft', 0x5b], ['MetaRight', 0x5c],
  ['ContextMenu', 0x5d], ['PageUp', 0x21], ['PageDown', 0x22], ['End', 0x23], ['Home', 0x24],
  ['ArrowLeft', 0x25], ['ArrowUp', 0x26], ['ArrowRight', 0x27], ['ArrowDown', 0x28],
  ['PrintScreen', 0x2c], ['Insert', 0x2d], ['Delete', 0x2e], ['NumpadEnter', 0x0d],
  ['NumpadDivide', 0x6f], ['NumLock', 0x90],
].forEach(([c, vk]) => add(c, vk, true));

/** @returns {{vk:number, extended:boolean} | null} */
export function vkFor(code) {
  return map.get(code) ?? null;
}
