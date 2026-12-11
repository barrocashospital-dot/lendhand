# Ajuda Remota Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App portátil (.exe único) de acesso remoto P2P por código, com aceite obrigatório, sessão normal e elevada, e sessões recentes.

**Architecture:** Clean architecture em camadas: `domain` (regras puras, testadas com `node --test`), `application` (casos de uso que dependem de portas), `infrastructure` (PeerJS/WebRTC, SendInput via koffi, JSON, elevação) e a casca Electron (`main`, `preload`, `renderer`). O renderer é empacotado com esbuild.

**Tech Stack:** Electron, PeerJS (broker público 0.peerjs.com), WebRTC, koffi, esbuild, electron-builder (target `portable`), node:test, playwright-core (`_electron`) para teste ponta a ponta.

**Spec:** `docs/superpowers/specs/2026-12-11-ajuda-remota-design.md`

## Global Constraints
- Só Windows 10/11 x64. Entrega: um único `AjudaRemota-<versão>.exe` portátil.
- ID no broker: `ajudaremota-<9 dígitos>`. Código mostrado como `482 913 507`.
- Toda sessão exige **Aceitar** no PC de quem recebe ajuda; faixa visível com **Encerrar** enquanto conectado.
- Dois botões: **Receber ajuda** e **Receber ajuda como administrador** (reabre com `-Verb RunAs`).
- Código de verificação de 4 caracteres derivado das impressões DTLS dos dois lados.
- Não desligar o UAC nem a área de trabalho segura.
- Textos da interface em português do Brasil. Visual escuro, limpo, animações leves.
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` em todas as janelas.

## Review Focus
- Comando de entrada malformado ou malicioso vindo do outro lado → ignorado, nunca executado (teste em `inputCommands.test.js`).
- Código digitado com espaços, traços ou tamanho errado → normalizado ou erro claro (teste em `accessCode.test.js`).
- Amigo não responde ao pedido → recusa automática após 60 s (teste em `hostSession.test.js`).
- Conexão cai no meio → os dois lados voltam à tela inicial e a faixa some (teste em `hostSession.test.js`).
- Arquivo de recentes corrompido → app abre com lista vazia, sem travar (teste em `jsonRecentStore.test.js`).

---

### Task 1: Projeto base e domínio
**Files:** `package.json`, `src/domain/{accessCode,inputCommands,keymap,recentSessions,verification}.js`, `test/domain/*.test.js`

**Produces:**
- `generateCode(randomInt?) -> string` (9 dígitos, sem zero à esquerda), `formatCode(code) -> "482 913 507"`, `normalizeCode(input) -> string` (lança `Error('Código deve ter 9 dígitos')`), `peerIdFor(code) -> "ajudaremota-"+code`.
- `validateCommand(obj) -> Command|null`. Comandos: `{t:'move',x,y}` (0..1), `{t:'down'|'up',button:0|1|2}`, `{t:'wheel',dx,dy}` (|d|≤2400), `{t:'key',code,down:boolean}` (code presente em keymap).
- `vkFor(code) -> {vk:number, extended:boolean}|null`.
- `upsertRecent(list,{code,name?},now) -> list` (máx 20, mais recente primeiro, mantém apelido antigo se name ausente), `renameRecent`, `removeRecent`.
- `async verificationCode(fpA, fpB) -> "K7Q2"` (ordena, SHA-256, alfabeto sem 0/O/1/I).
- [ ] Testes falhando → implementação → testes passando → commit.

### Task 2: Casos de uso (application)
**Files:** `src/application/{ports,hostSession,viewerSession}.js`, `test/application/*.test.js`

**Produces:**
- `createHostSession({signaling, screen, input, askConsent, timeoutMs=60000, onState})` com `start(code)`, `stop()`. Estados: `idle → waiting → asking → connected → idle`. Comandos recebidos passam por `validateCommand` antes de `input.execute`.
- `createViewerSession({signaling, recents, onState})` com `connect(code, myName)`, `send(cmd)`, `stop()`. Estados: `connecting → waiting-accept → connected | denied | failed`.
- Portas (JSDoc): `Signaling`, `ScreenSource`, `InputExecutor`, `RecentStore`.
- [ ] Testes com portas falsas (aceite, recusa, timeout, queda, comando inválido) → implementação → commit.

### Task 3: Infraestrutura
**Files:** `src/infrastructure/{peerSignaling,windowsInput,jsonRecentStore,elevation,settingsStore}.js`, `test/infrastructure/jsonRecentStore.test.js`
- `peerSignaling` (renderer): PeerJS + STUN Google; mensagens JSON no DataConnection; host liga a chamada de mídia para o viewer após aceite; expõe impressões DTLS do SDP.
- `windowsInput` (main): koffi → `user32.SetCursorPos`, `SendInput`; coordenadas = normalizadas × tamanho físico do monitor principal.
- `jsonRecentStore` / `settingsStore` (main): JSON em `app.getPath('userData')`; arquivo corrompido → padrão.
- `elevation` (main): `isElevated()` via `shell32.IsUserAnAdmin`; `relaunchElevated()` via PowerShell `Start-Process -Verb RunAs` usando `PORTABLE_EXECUTABLE_FILE || process.execPath`.
- [ ] Teste do store → implementação → commit.

### Task 4: Casca Electron e interface
**Files:** `src/main/main.js`, `src/preload/preload.cjs`, `src/renderer/{index.html,styles.css,app.js}`, `scripts/build-renderer.mjs`
- Telas: início (dois cartões: Receber ajuda / Ajudar alguém), receber (código grande, botão elevado, novo código), pedido de aceite, faixa de sessão (janela pequena sempre no topo), visualizador (vídeo, barra com verificação e Encerrar), recentes (apelido, apagar).
- [ ] App abre e navega; commit.

### Task 5: Teste ponta a ponta e empacotamento
**Files:** `test/e2e/session.e2e.mjs`, `electron-builder.yml`, `README.md`
- Duas instâncias (`--profile=A`, `--profile=B`) conectam pelo broker, aceitam, recebem vídeo, códigos de verificação iguais.
- `npm run dist` gera um único `.exe` portátil; executa e abre.
- [ ] Commit, repositório no GitHub, Release com o `.exe`.
