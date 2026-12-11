// Tela de ajustes: tema, nome, código deste PC e sobre.
import { $, toast } from './dom.js';
import { formatCode } from '../domain/accessCode.js';

export function createSettingsView({ api, onNameChange, onNewCode }) {
  $('setName').addEventListener('change', async () => {
    const n = $('setName').value.trim();
    await api.setName(n);
    onNameChange(n);
    toast('Nome salvo.');
  });
  $('btnSetNewCode').onclick = () => onNewCode();
  $('btnRepo').onclick = () => api.openRepo();
  return {
    render({ code, myName, version }) {
      $('setName').value = myName || '';
      $('setCode').textContent = formatCode(code);
      $('setVersion').textContent = version;
    },
  };
}
