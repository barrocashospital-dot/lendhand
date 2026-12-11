// Avisos que o PC de quem recebe ajuda manda para quem ajuda, sobre o estado da tela dele.
// Validado como qualquer outra mensagem vinda da rede.
export function validateNotice(obj) {
  if (!obj || obj.t !== 'notice') return null;
  if (typeof obj.secure !== 'boolean' || typeof obj.adminWindow !== 'boolean') return null;
  return { t: 'notice', secure: obj.secure, adminWindow: obj.adminWindow };
}
