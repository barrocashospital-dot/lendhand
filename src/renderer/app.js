// Ponto de montagem da interface: cria as telas e liga uma à outra.
import { $, showView, toast, initials } from './dom.js';
import { initTheme } from './theme.js';
import { createHomeView } from './homeView.js';
import { createSettingsView } from './settingsView.js';
import { createHostController } from './hostController.js';
import { createViewerController } from './viewerController.js';

const api = window.api;

async function main() {
  const info = await api.info();
  const theme = initTheme(info.theme, (t) => api.setTheme(t));
  if (info.elevated) $('adminBadge').classList.remove('hidden');

  const showProfile = (name) => {
    $('profileAvatar').textContent = initials(name || 'Você');
    $('profileName').textContent = name || 'Você';
  };

  const goHome = async () => {
    const i = await api.info();
    showView('home');
    home.render(i);
    showProfile(i.myName);
  };

  const newCode = async () => {
    await api.newCode();
    const i = await api.info();
    home.render(i); settings.render(i);
    toast('Código novo gerado. O antigo não funciona mais.');
  };

  const host = createHostController({ api, onExit: goHome });
  const viewer = createViewerController({ api, onExit: goHome });

  const startHost = async (asAdmin) => {
    const current = await api.info();
    if (asAdmin && !current.elevated) {
      toast('O Windows vai perguntar se pode abrir como administrador. Clique em "Sim".', { ms: 6000 });
      const ok = await api.elevate(current.code, $('inName').value.trim());
      if (!ok) toast('Permissão de administrador negada. Você ainda pode usar o modo normal.', { error: true });
      return;
    }
    host.start(current);
  };

  const home = createHomeView({
    api,
    onConnect: (code, name) => {
      if (name) { api.setName(name); showProfile(name); }
      viewer.connect(code, name || 'Seu amigo');
    },
    onHost: startHost,
    onNewCode: newCode,
  });
  const settings = createSettingsView({
    api,
    onNameChange: (n) => { home.setName(n); showProfile(n); },
    onNewCode: newCode,
  });

  document.querySelectorAll('[data-nav]').forEach((b) => {
    b.addEventListener('click', async () => {
      const to = b.dataset.nav;
      if (to === 'host') return startHost(false);
      if (to === 'settings') settings.render(await api.info());
      if (to === 'home') return goHome();
      showView(to);
    });
  });
  $('themeQuick').onclick = () => theme.toggle();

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
  showProfile(info.myName);
  showView('home');
  if (info.autoHost) host.start(info);
}

main().catch((e) => { console.error(e); toast('Erro ao iniciar: ' + e.message, { error: true, ms: 10000 }); });
