// Migração do nome antigo (Ajuda Remota) para Lendhand: traz o código deste PC e as
// conexões recentes da pasta antiga, para ninguém perder nada ao atualizar.
import fs from 'node:fs';
import path from 'node:path';

const FILES = ['config.json', 'recentes.json'];

/**
 * @param {string} toDir pasta de dados nova
 * @param {string[]} fromDirs pastas antigas possíveis, em ordem de preferência
 * @returns {string|null} pasta de onde copiou, ou null se não precisou
 */
export function migrateLegacyData(toDir, fromDirs) {
  if (fs.existsSync(path.join(toDir, 'config.json'))) return null; // já tem dados novos
  const from = fromDirs.find((d) => path.resolve(d) !== path.resolve(toDir) && fs.existsSync(path.join(d, 'config.json')));
  if (!from) return null;
  fs.mkdirSync(toDir, { recursive: true });
  for (const f of FILES) {
    const src = path.join(from, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(toDir, f)); // copia: a pasta antiga fica intacta
  }
  return from;
}
