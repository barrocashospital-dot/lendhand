// Arquivo JSON simples com escrita atômica (grava num .tmp e renomeia),
// para não corromper se o PC desligar no meio.
import fs from 'node:fs';
import path from 'node:path';

export function createJsonFile(file, sanitize, fallback) {
  return {
    read() {
      try { return sanitize(JSON.parse(fs.readFileSync(file, 'utf8'))); }
      catch { return sanitize(fallback()); }
    },
    write(value) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
      fs.renameSync(tmp, file);
    },
  };
}
