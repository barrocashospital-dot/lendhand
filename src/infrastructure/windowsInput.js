// Porta InputExecutor no processo principal: chama a API do Windows (SendInput) via koffi.
// koffi tem binário pronto, então não precisa compilar nada na instalação.
import { createRequire } from 'node:module';
import { vkFor } from '../domain/keymap.js';

const require = createRequire(import.meta.url);

const MOUSE = { MOVE: 0x1, LDOWN: 0x2, LUP: 0x4, RDOWN: 0x8, RUP: 0x10, MDOWN: 0x20, MUP: 0x40, WHEEL: 0x800, HWHEEL: 0x1000 };
const KEY = { EXTENDED: 0x1, UP: 0x2 };
const BUTTON_FLAGS = [[MOUSE.LDOWN, MOUSE.LUP], [MOUSE.MDOWN, MOUSE.MUP], [MOUSE.RDOWN, MOUSE.RUP]];

export function createWindowsInput() {
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');

  const MOUSEINPUT = koffi.struct('MOUSEINPUT', {
    dx: 'int32', dy: 'int32', mouseData: 'uint32', dwFlags: 'uint32', time: 'uint32', dwExtraInfo: 'uintptr_t',
  });
  const KEYBDINPUT = koffi.struct('KEYBDINPUT', {
    wVk: 'uint16', wScan: 'uint16', dwFlags: 'uint32', time: 'uint32', dwExtraInfo: 'uintptr_t',
  });
  const HARDWAREINPUT = koffi.struct('HARDWAREINPUT', { uMsg: 'uint32', wParamL: 'uint16', wParamH: 'uint16' });
  const INPUT = koffi.struct('INPUT', {
    type: 'uint32',
    u: koffi.union('INPUT_UNION', { mi: MOUSEINPUT, ki: KEYBDINPUT, hi: HARDWAREINPUT }),
  });
  if (koffi.sizeof(INPUT) !== 40) throw new Error('Estrutura INPUT inesperada');

  const SendInput = user32.func('uint32 __stdcall SendInput(uint32 cInputs, INPUT *pInputs, int cbSize)');
  const SetCursorPos = user32.func('int __stdcall SetCursorPos(int X, int Y)');
  const GetSystemMetrics = user32.func('int __stdcall GetSystemMetrics(int nIndex)');
  const MapVirtualKeyW = user32.func('uint32 __stdcall MapVirtualKeyW(uint32 uCode, uint32 uMapType)');

  const pressedKeys = new Set();
  const pressedButtons = new Set();

  const mouse = (flags, data = 0) =>
    SendInput(1, [{ type: 0, u: { mi: { dx: 0, dy: 0, mouseData: data >>> 0, dwFlags: flags, time: 0, dwExtraInfo: 0 } } }], 40);

  const key = (code, down) => {
    const k = vkFor(code);
    if (!k) return;
    const flags = (k.extended ? KEY.EXTENDED : 0) | (down ? 0 : KEY.UP);
    SendInput(1, [{ type: 1, u: { ki: { wVk: k.vk, wScan: MapVirtualKeyW(k.vk, 0), dwFlags: flags, time: 0, dwExtraInfo: 0 } } }], 40);
    if (down) pressedKeys.add(code); else pressedKeys.delete(code);
  };

  return {
    /** @param {object} cmd comando JÁ validado pelo domínio */
    execute(cmd) {
      switch (cmd.t) {
        case 'move': {
          // Processo com DPI por monitor: métricas e SetCursorPos usam pixels físicos do monitor principal.
          const w = GetSystemMetrics(0), h = GetSystemMetrics(1);
          SetCursorPos(Math.round(cmd.x * (w - 1)), Math.round(cmd.y * (h - 1)));
          break;
        }
        case 'down': mouse(BUTTON_FLAGS[cmd.button][0]); pressedButtons.add(cmd.button); break;
        case 'up': mouse(BUTTON_FLAGS[cmd.button][1]); pressedButtons.delete(cmd.button); break;
        case 'wheel':
          if (cmd.dy) mouse(MOUSE.WHEEL, cmd.dy);
          if (cmd.dx) mouse(MOUSE.HWHEEL, cmd.dx);
          break;
        case 'key': key(cmd.code, cmd.down); break;
      }
    },
    /** Solta tudo que ficou apertado (evita Ctrl "grudado" se a conexão cair). */
    releaseAll() {
      for (const c of [...pressedKeys]) key(c, false);
      for (const b of [...pressedButtons]) { mouse(BUTTON_FLAGS[b][1]); pressedButtons.delete(b); }
    },
  };
}
