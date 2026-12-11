<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/lendhand-fundo-escuro.svg">
    <img src="assets/brand/lendhand-fundo-claro.svg" alt="LendHand" width="360">
  </picture>
</p>


> *Lend a hand*: "dar uma mão". Ajude quem você gosta, direto de PC para PC.

Acesso remoto **gratuito, de código aberto e direto de PC para PC**, para ajudar amigos e família no computador.
Seu amigo passa um código, você digita, ele clica em **Aceitar** e pronto: você vê a tela e controla mouse e teclado.

- **Um único `.exe`**: não precisa instalar nada. É só baixar e abrir.
- **P2P e criptografado**: a imagem e os comandos vão direto entre os dois PCs (WebRTC, DTLS/SRTP).
- **Sem servidor próprio e sem banco de dados**: as sessões recentes ficam salvas só no seu PC.
- **Você sempre autoriza**: nenhuma conexão acontece sem clicar em **Aceitar**. Uma faixa fica visível com o botão **Encerrar**.
- **Modo administrador**: permite que quem ajuda use o PowerShell de administrador, instaladores e o Gerenciador de Tarefas.
- **Avisos inteligentes**: quem ajuda é avisado quando o amigo está na janela do UAC ou quando uma janela de administrador bloqueia o controle. A imagem volta sozinha depois do UAC.
- **Tema claro e escuro** (ou igual ao do Windows).

## Telas

### Início (tema escuro)
Digite o código do amigo, veja o código deste computador e reconecte com um clique nas conexões recentes.

![Início no tema escuro](docs/screenshots/1-inicio-escuro.png)

### Início (tema claro), com um computador recente escolhido
O painel da direita mostra as ações do computador escolhido: controlar, dar apelido, copiar o código ou apagar da lista.

![Início no tema claro](docs/screenshots/2-inicio-claro.png)

### Recebendo ajuda
O código fica grande na tela, com um botão para copiar e mandar ao amigo.

![Recebendo ajuda](docs/screenshots/6-recebendo-claro.png)

### Pedido de autorização
Ninguém entra sem o dono do computador clicar em **Aceitar**. Sem resposta em 60 segundos, o pedido é recusado sozinho.

![Pedido de autorização](docs/screenshots/4-autorizar.png)

### Faixa durante a sessão
Fica no topo da tela de quem recebe ajuda, com o código de verificação e o botão **Encerrar**.

![Faixa durante a sessão](docs/screenshots/5-faixa.png)

### Ajustes
Tema claro, escuro ou igual ao do Windows, seu nome e o código deste computador.

![Ajustes](docs/screenshots/3-ajustes.png)

## Como usar

1. Baixe o `LendHand-x.y.z.exe` na página de [Releases](../../releases/latest) (você e seu amigo).
2. **Seu amigo** abre o app, clica no botão de copiar ao lado do código e te manda pelo WhatsApp.
   Depois clica em **Receber ajuda** (ou **Receber ajuda como administrador**).
3. **Você** digita o código em **Ajudar alguém** e clica em **Conectar**.
4. Seu amigo clica em **Aceitar**.
5. Confiram se o código de verificação de 4 letras (🔒) é **igual** nos dois PCs. Se for, ninguém está espionando no meio.

> Na primeira vez, o Windows pode mostrar "O Windows protegeu o computador", porque o app não tem assinatura digital paga.
> Clique em **Mais informações → Executar assim mesmo**.

## O que não funciona (limites conhecidos)

- **Janela do UAC** ("Deseja permitir que este app faça alterações?"): ela aparece numa área protegida do Windows
  que nenhum app portátil consegue ver nem clicar. Seu amigo precisa clicar nela. (O AnyDesk só consegue porque
  instala um serviço do Windows como SYSTEM.)
- **Ctrl+Alt+Del, Win+L e Alt+Tab** não são enviados (o Windows reserva essas teclas para o PC local).
- **Redes muito fechadas** (algumas redes 4G e corporativas) bloqueiam conexão direta. O app avisa com uma mensagem clara.
- Abrir **duas cópias do app ao mesmo tempo** no mesmo PC não funciona (limitação do `.exe` portátil). O botão de administrador já cuida disso sozinho.
- Só o **monitor principal** é transmitido. Não há transferência de arquivos, áudio nem chat nesta versão.

## Arquitetura (clean architecture)

```
src/
├── domain/          Regras puras. Não conhecem Electron, rede nem Windows.
│   ├── accessCode.js      código de 9 dígitos: gerar, validar, formatar
│   ├── inputCommands.js   validação dos comandos de mouse/teclado
│   ├── keymap.js          tecla do navegador → tecla do Windows
│   ├── recentSessions.js  lista de sessões recentes
│   ├── sessionNotice.js   avisos sobre a tela do amigo (UAC / janela de admin)
│   └── verification.js    código de verificação a partir das chaves da conexão
├── application/     Casos de uso. Dependem só de "portas" (contratos), não de implementações.
│   ├── ports.js           contratos: Signaling, Channel, ScreenSource, InputExecutor, RecentStore
│   ├── hostSession.js     "Receber ajuda": esperar → pedir autorização → transmitir → executar comandos
│   └── viewerSession.js   "Ajudar alguém": conectar → esperar aceite → ver tela → enviar comandos
├── infrastructure/  Implementações reais das portas.
│   ├── peerSignaling.js   PeerJS + WebRTC
│   ├── screenCapture.js   captura de tela
│   ├── windowsInput.js    SendInput do Windows via koffi
│   ├── jsonFile.js, jsonRecentStore.js, settingsStore.js   arquivos JSON locais
│   ├── elevation.js       detectar e reabrir como administrador
│   └── desktopWatcher.js  detectar a tela do UAC e janelas de administrador em foco
├── main/            Processo principal do Electron (janela, IPC, permissões)
├── preload/         Ponte segura entre a interface e o processo principal
└── renderer/        Interface (telas e controladores)
```

A dependência só aponta **para dentro**: `renderer/main → application → domain`. A infraestrutura é "plugada"
nos casos de uso. Por isso os casos de uso são testados com versões falsas da rede, sem abrir janela nenhuma.

## Trade-offs de cada módulo

| Módulo | Escolha | O que ganhamos | O que perdemos |
|---|---|---|---|
| **Encontro dos PCs** (`peerSignaling`) | Broker público e gratuito do PeerJS | Não precisa de servidor nem conta; o código funciona como no AnyDesk | Depende de um serviço de terceiros que pode cair ou ficar lento. O broker vê **quem** conecta com quem (IDs e IPs), mas não vê imagem nem comandos |
| **Conexão** | WebRTC só com STUN (sem TURN) | De graça, direto e com baixa latência | Em redes que bloqueiam P2P, não conecta. Um retransmissor (TURN) resolveria, mas custa dinheiro e faria o tráfego passar por um servidor |
| **Criptografia** (`verification`) | DTLS/SRTP do WebRTC + código de verificação de 4 letras | Criptografia obrigatória e testada por todos os navegadores; o código detecta alguém no meio | A proteção contra alguém no meio só funciona se as pessoas **compararem** o código. 4 letras são práticas, mas menos fortes que comparar a chave inteira |
| **Código de acesso** (`accessCode`) | 9 dígitos fixos por PC (dá para gerar outro) | Fácil de ditar; permite "sessões recentes" | Um código fixo pode ser descoberto. Por isso o **Aceitar** é obrigatório sempre: o código sozinho não dá acesso |
| **Autorização** (`hostSession`) | Aceite a cada sessão, recusa automática em 60 s, uma sessão por vez | Ninguém entra sem o dono do PC ver e permitir | Não existe acesso sem ninguém na frente do PC (de propósito) |
| **Validação de comandos** (`inputCommands`) | Lista fechada de comandos, validada **duas vezes** (interface e processo principal) | Um app modificado do outro lado não consegue mandar nada além de mouse e teclado | Comandos novos (ex.: arquivos) exigem mexer no domínio e nos testes |
| **Controle do Windows** (`windowsInput`) | `SendInput` via koffi | Sem compilar nada; funciona em qualquer Windows 10/11 x64 | Só Windows. Teclas especiais do sistema (Ctrl+Alt+Del) não passam |
| **Modo administrador** (`elevation`) | Reabrir o próprio app como administrador | Controla janelas de administrador sem instalar serviço | Não alcança a tela do UAC. Precisa do "Sim" do amigo toda vez |
| **Avisos de UAC/admin** (`desktopWatcher`) | Verifica a cada 0,7 s qual "área de trabalho" está ativa e se a janela em foco é de administrador | Quem ajuda entende por que travou e a imagem é recapturada sozinha depois do UAC | Um pouquinho de processamento durante a sessão; não consegue mostrar a janela do UAC, só avisar |
| **Captura de tela** (`screenCapture`) | Monitor principal, até 30 fps, prioridade em nitidez | Texto legível e sem janela de escolha de tela | Sem vários monitores. Telas 4K usam mais internet |
| **Sessões recentes** (`jsonRecentStore`) | JSON local com escrita atômica, máximo de 20 | Sem banco de dados; se o arquivo corromper, o app abre com lista vazia | Não sincroniza entre PCs |
| **Faixa de sessão** | Janela sempre no topo, invisível na transmissão | O amigo sempre sabe que tem alguém conectado, e a faixa não cobre a tela de quem ajuda | Ocupa um pedaço do topo da tela do amigo |
| **Empacotamento** | electron-builder `portable` (um `.exe`) | Só baixar e abrir | Arquivo grande (~106 MB). Leva uns 12 s para abrir porque descompacta a cada uso (mostra uma tela de "Abrindo…"). Sem compressão abriria em ~7 s, mas o arquivo teria 361 MB. Sem assinatura digital, o Windows avisa na 1ª vez |
| **Tema** (`theme`) | Variáveis de cor CSS; "Sistema" segue o Windows | Trocar tema é instantâneo e salvo no PC | Toda cor nova precisa existir nos dois temas |
| **Interface** | Electron com `sandbox` e `contextIsolation`; interface sem acesso ao Node | Visual bonito com HTML/CSS e segurança em camadas | Usa mais memória que um app nativo |

## Atualizando da versão antiga (Ajuda Remota)

O app se chamava **Ajuda Remota** até a versão 1.0.1. Ao abrir o LendHand pela primeira vez, o código do seu PC e as conexões recentes são trazidos automaticamente. As versões antigas continuam se conectando com o LendHand.

## Desenvolvimento

```powershell
npm install
npm test          # testes de domínio, casos de uso e arquivos (node:test)
npm start         # abre o app
npm run e2e       # duas cópias do app se conectam de verdade pelo broker e testam tudo
npm run dist      # gera dist/LendHand-<versão>.exe
```

Para testar o `.exe` empacotado: `$env:AJR_EXE="dist\win-unpacked\LendHand.exe"; node test/e2e/session.e2e.mjs`.

## Licença

MIT
