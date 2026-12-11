// Observa duas situações do Windows que "travam" a sessão (processo principal, via koffi):
//  1. secure:      a tela protegida do UAC/Ctrl+Alt+Del está ativa. Nenhum app comum consegue capturá-la.
//  2. adminWindow: a janela em foco é de administrador e este app não é. O Windows (UIPI)
//                  descarta nosso mouse/teclado em silêncio.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export function createDesktopWatcher({ selfElevated, intervalMs = 700, onChange }) {
  const koffi = require('koffi');
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  const advapi32 = koffi.load('advapi32.dll');

  const OpenInputDesktop = user32.func('void* __stdcall OpenInputDesktop(uint32 dwFlags, int fInherit, uint32 dwDesiredAccess)');
  const CloseDesktop = user32.func('int __stdcall CloseDesktop(void* hDesktop)');
  const GetUserObjectInformationW = user32.func('int __stdcall GetUserObjectInformationW(void* hObj, int nIndex, _Out_ uint16_t *pvInfo, uint32 nLength, _Out_ uint32 *lpnLengthNeeded)');
  const GetForegroundWindow = user32.func('void* __stdcall GetForegroundWindow()');
  const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(void* hWnd, _Out_ uint32 *lpdwProcessId)');
  const OpenProcess = kernel32.func('void* __stdcall OpenProcess(uint32 dwDesiredAccess, int bInheritHandle, uint32 dwProcessId)');
  const CloseHandle = kernel32.func('int __stdcall CloseHandle(void* h)');
  const OpenProcessToken = advapi32.func('int __stdcall OpenProcessToken(void* ProcessHandle, uint32 DesiredAccess, _Out_ void** TokenHandle)');
  const GetTokenInformation = advapi32.func('int __stdcall GetTokenInformation(void* TokenHandle, int TokenInformationClass, _Out_ uint32 *TokenInformation, uint32 TokenInformationLength, _Out_ uint32 *ReturnLength)');

  const DESKTOP_READOBJECTS = 0x0001, UOI_NAME = 2;
  const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000, TOKEN_QUERY = 0x0008, TokenElevation = 20;

  function isSecureDesktop() {
    const h = OpenInputDesktop(0, 0, DESKTOP_READOBJECTS);
    if (!h) return true; // sem acesso = Winlogon (UAC, Ctrl+Alt+Del, bloqueio)
    try {
      const buf = new Uint16Array(64);
      const need = [0];
      if (!GetUserObjectInformationW(h, UOI_NAME, buf, buf.byteLength, need)) return false;
      const name = String.fromCharCode(...buf.slice(0, buf.indexOf(0) === -1 ? buf.length : buf.indexOf(0)));
      return name.toLowerCase() !== 'default';
    } finally { CloseDesktop(h); }
  }

  function isForegroundElevated() {
    const hwnd = GetForegroundWindow();
    if (!hwnd) return false;
    const pid = [0];
    GetWindowThreadProcessId(hwnd, pid);
    if (!pid[0]) return false;
    const proc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid[0]);
    if (!proc) return true; // nem consultar conseguimos: processo protegido/elevado
    try {
      const tok = [null];
      if (!OpenProcessToken(proc, TOKEN_QUERY, tok)) return true;
      try {
        const elev = [0], len = [0];
        if (!GetTokenInformation(tok[0], TokenElevation, elev, 4, len)) return false;
        return elev[0] !== 0;
      } finally { CloseHandle(tok[0]); }
    } finally { CloseHandle(proc); }
  }

  let timer = null;
  let last = { secure: false, adminWindow: false };

  function check() {
    let secure = false, adminWindow = false;
    try { secure = isSecureDesktop(); } catch {}
    try { adminWindow = !secure && !selfElevated && isForegroundElevated(); } catch {}
    if (secure !== last.secure || adminWindow !== last.adminWindow) {
      const prev = last;
      last = { secure, adminWindow };
      onChange(last, prev);
    }
  }

  return {
    start() { if (!timer) { last = { secure: false, adminWindow: false }; timer = setInterval(check, intervalMs); } },
    stop() { clearInterval(timer); timer = null; },
    check,
    get state() { return last; },
  };
}
