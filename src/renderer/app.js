// Ponto de montagem da interface: cria as telas e liga uma à outra.
import { $, showView, toast } from './dom.js';
import { createHomeView } from './homeView.js';
import { createHostController } from './hostController.js';
import { createViewerController } from './viewerController.js';

const api = window.api;

async function main() {
  const info = await api.info();
  if (info.elevated) $('adminBadge').classList.remove('hidden');

  const goHome = async () => {
    showView('home');
    home.render(await api.info());
  };

  const host = createHostController({ api, onExit: goHome });
  const viewer = createViewerController({ api, onExit: goHome });

  const home = createHomeView({
    api,
    onConnect: (code, name) => {
      if (name) api.setName(name);
      viewer.connect(code, name || 'Seu amigo');
    },
    onHost: async (asAdmin) => {
      const current = await api.info();
      if (asAdmin && !current.elevated) {
        toast('O Windows vai perguntar se pode abrir como administrador. Clique em "Sim".', { ms: 6000 });
        const ok = await api.elevate(current.code, $('inName').value.trim());
        if (!ok) toast('Permissão de administrador negada. Você ainda pode usar o modo normal.', { error: true });
        return;
      }
      host.start(current);
    },
  });

  document.querySelectorAll('[data-win]').forEach((b) => {
    b.addEventListener('click', () => {
      const action = b.dataset.win;
      if (action === 'close') host.stop();
      api.win[action]();
    });
  });

  // Na tela cheia, esconde a barra de título para a tela do amigo aparecer maior.
  const syncFullscreen = () => document.body.classList.toggle('fullscreen', innerHeight >= screen.height && innerWidth >= screen.width);
  window.addEventListener('resize', syncFullscreen);

  home.render(info);
  showView('home');
  if (info.autoHost) host.start(info);
}

main().catch((e) => { console.error(e); toast('Erro ao iniciar: ' + e.message, { error: true, ms: 10000 }); });
