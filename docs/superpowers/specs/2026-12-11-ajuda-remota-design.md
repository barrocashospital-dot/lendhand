# Ajuda Remota — design

## Intenção
Um app grátis, de código aberto no GitHub, para o usuário ajudar amigos no PC deles,
no estilo AnyDesk: o amigo passa um código, o usuário digita, vê a tela e controla
mouse e teclado. Sem servidor próprio e sem banco de dados.

## Objetivos
- Um único app para Windows com dois modos: **Receber ajuda** e **Ajudar alguém**.
- Código de 9 dígitos (ex.: `482 913 507`) mostrado no PC de quem recebe ajuda.
- Conexão direta entre os PCs (P2P) e **criptografada de ponta a ponta**.
- Ver a tela e controlar mouse (mover, clicar, rolar) e teclado.
- Sessões recentes salvas no PC (código, apelido editável, data), com opção de apagar.
- Entregue como `.exe` portátil numa Release do GitHub.

## Fora do escopo (v1)
- Transferência de arquivos, áudio, chat, área de transferência compartilhada.
- Vários monitores (v1 mostra só o monitor principal).
- macOS e Linux.

## Não pode acontecer (anti-objetivos)
- Acesso sem o amigo aceitar. Toda conexão exige clicar em **Aceitar**.
- Acesso escondido. Enquanto houver conexão, uma faixa fica visível com o botão **Encerrar**.
- Imagem ou comandos passando por servidor de terceiros sem criptografia.

## Abordagens consideradas
1. **Código via apresentador público (PeerJS) — escolhida pelo usuário.** Mais fácil para os amigos.
   Depende de um serviço grátis que só apresenta os dois PCs.
2. Convite copiado e colado (sem apresentador). Independente de terceiros, mas trabalhoso. Descartada pelo usuário.
3. Servidor próprio de apresentação. Descartada: exige hospedagem, o que vai contra "sem servidor".

## Como funciona
- **Tecnologia:** Electron (app de desktop) + WebRTC (a mesma base das chamadas de vídeo).
- **Encontro:** o PC que recebe ajuda se registra no PeerJS público com o ID `ajudaremota-<9 dígitos>`.
  O PeerJS só repassa o "endereço" inicial; não vê imagem nem comandos.
- **Criptografia:** WebRTC criptografa tudo de forma obrigatória (DTLS para os dados, SRTP para o vídeo),
  com chaves geradas na hora em cada PC. Além disso, os dois lados mostram um **código de verificação** de
  4 caracteres derivado das chaves da conexão. Se for igual nos dois PCs, ninguém está no meio.
- **Tela:** captura do monitor principal (`desktopCapturer`) enviada como vídeo.
- **Controle:** comandos de mouse e teclado vão por um canal de dados; quem recebe ajuda os executa pela
  API do Windows (`SendInput`) usando `koffi` (não precisa compilar nada).
- **Redes que bloqueiam conexão direta:** usa STUN público (Google). Sem retransmissor pago (TURN).
  Se não conectar, mostra uma mensagem clara.
- **Sessões recentes:** arquivo JSON na pasta de dados do app (`%APPDATA%\ajuda-remota`).

## Sessão normal x sessão elevada (pedido do usuário)
- Quem recebe ajuda tem **dois botões**: **Receber ajuda** e **Receber ajuda como administrador**.
- O Windows bloqueia um programa comum de mexer em janelas de administrador (PowerShell admin,
  Gerenciador de Tarefas, instaladores). Na sessão elevada, o app reabre como administrador
  (o Windows pergunta "Sim/Não" ao amigo) e assim consegue ver e controlar essas janelas.
- Limite conhecido: a própria janela do UAC ("Deseja permitir...?") aparece numa "área de trabalho segura".
  Nenhum app portátil consegue capturá-la; só serviços instalados como SYSTEM (o que o AnyDesk instala).
  O amigo precisa clicar nela. Não vamos desligar essa proteção do Windows.
- A autorização (botão **Aceitar**) continua obrigatória nos dois modos.

## Arquitetura (pedido do usuário: clean architecture)
- `src/domain` — regras puras, sem Electron: código de acesso, comandos de entrada, sessões recentes, verificação.
- `src/application` — casos de uso (hospedar sessão, conectar, salvar recente), dependem só de interfaces (portas).
- `src/infrastructure` — implementações: PeerJS/WebRTC, captura de tela, SendInput via koffi, arquivo JSON, elevação.
- `src/main` / `src/preload` / `src/renderer` — Electron: processo principal, ponte segura, interface.
- Entrega: **um único `.exe` portátil** (electron-builder `portable`).

## Decisões deixadas para quem constrói
- Visual: escuro, limpo e com animações leves.
- Mapeamento de teclas, escala de coordenadas, tratamento de reconexão.
