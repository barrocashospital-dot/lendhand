// Teste ponta a ponta: duas instâncias reais do app neste PC, conectando pelo broker público.
// AJR_FAKE_INPUT=1 faz o host só registrar os comandos (não mexe no mouse de quem roda o teste).
import { _electron as electron } from 'playwright-core';
import electronPath from 'electron';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const shots = 'out/e2e-shots'; // fora do git: a captura do visualizador mostra a tela real deste PC
fs.mkdirSync(shots, { recursive: true });
const env = { ...process.env, AJR_FAKE_INPUT: '1', AJR_SELFTEST: '1' };
const exe = process.env.AJR_EXE; // testa o app empacotado quando definido
const step = (m) => console.log('•', m);

const launch = (profile) => electron.launch(exe
  ? { executablePath: exe, args: [`--profile=${profile}`], env }
  : { executablePath: electronPath, args: ['.', `--profile=${profile}`], env });

const A = await launch('e2eA');   // recebe ajuda
const B = await launch('e2eB');   // ajuda
const logsA = [];
A.process().stdout.on('data', (d) => logsA.push(String(d)));
try {
  const pa = await A.firstWindow();
  const pb = await B.firstWindow();
  for (const [n, p] of [['A', pa], ['B', pb]]) p.on('console', (m) => process.env.E2E_DEBUG && console.log(n, m.type(), m.text()));
  await pa.waitForSelector('#homeCode');
  await pa.waitForFunction(() => /\d{3} \d{3} \d{3}/.test(document.querySelector('#homeCode').textContent));
  const code = (await pa.textContent('#homeCode')).replace(/\s/g, '');
  step(`código do host: ${code}`);
  await pa.screenshot({ path: `${shots}/1-inicio.png` });
  await pa.click('#btnHomeCopy');
  const copied = await A.evaluate(({ clipboard }) => clipboard.readText());
  assert.equal(copied.replace(/\s/g, ''), code);
  step('botão de copiar código funciona');

  await pa.click('#btnHost');
  await pa.waitForFunction(() => /Pronto/.test(document.querySelector('#hostStatus').textContent), null, { timeout: 30000 });
  step('host registrado no broker');
  await pa.screenshot({ path: `${shots}/2-recebendo.png` });

  // código errado primeiro: precisa dar erro claro
  await pb.fill('#inCode', '123');
  await pb.click('#formConnect button[type=submit]');
  await pb.waitForSelector('#toast:not(.hidden)');
  assert.match(await pb.textContent('#toast'), /9 dígitos/);
  step('código inválido recusado');

  await pb.fill('#inCode', code);
  await pb.fill('#inName', 'Pedro Teste');
  await pb.click('#formConnect button[type=submit]');
  await pa.waitForSelector('#consent:not(.hidden)', { timeout: 30000 });
  assert.match(await pa.textContent('#consentName'), /Pedro Teste/);
  step('pedido de autorização apareceu');
  await pa.waitForTimeout(600);
  await pa.screenshot({ path: `${shots}/3-autorizar.png` });
  await pa.click('#btnAccept');

  await pb.waitForFunction(() => document.querySelector('#remote').videoWidth > 0, null, { timeout: 30000 });
  const dims = await pb.evaluate(() => [document.querySelector('#remote').videoWidth, document.querySelector('#remote').videoHeight]);
  step(`vídeo chegando: ${dims.join('x')}`);
  await pa.waitForSelector('#view-banner:not(.hidden)');
  await pb.waitForSelector('#viewerVerify:not(.hidden)', { timeout: 10000 });
  const vA = await pa.textContent('#bannerVerify');
  const vB = await pb.textContent('#viewerVerify');
  assert.match(vA, /^[A-Z2-9]{4}$/);
  assert.equal(vA, vB);
  step(`código de verificação igual nos dois lados: ${vA}`);
  await pb.waitForTimeout(800);
  await pb.screenshot({ path: `${shots}/4-ajudando.png` });
  await pa.screenshot({ path: `${shots}/5-faixa.png` });

  // tela do UAC: simula o Windows trocando para a tela protegida e voltando
  const desktop = (now, prev) => A.evaluate(({ BrowserWindow }, [n, p]) => BrowserWindow.getAllWindows()[0].webContents.send('host:desktop', n, p), [now, prev]);
  await desktop({ secure: true, adminWindow: false }, { secure: false, adminWindow: false });
  await pb.waitForSelector('#viewerNotice:not(.hidden)', { timeout: 10000 });
  assert.match(await pb.textContent('#viewerNotice'), /UAC/);
  await desktop({ secure: false, adminWindow: false }, { secure: true, adminWindow: false });
  await pb.waitForSelector('#viewerNotice.hidden', { state: 'attached', timeout: 10000 });
  const frames = await pb.evaluate(() => new Promise((res) => {
    const v = document.querySelector('#remote'); let n = 0;
    const tick = () => { n++; if (n < 3) v.requestVideoFrameCallback(tick); else res(n); };
    v.requestVideoFrameCallback(tick); setTimeout(() => res(n), 8000);
  }));
  // A captura só manda quadro quando a tela muda: 3 quadros após a troca bastam para provar que voltou.
  assert.ok(frames >= 3, `imagem não voltou (${frames} quadros)`);
  step('tela do UAC: aviso aparece e a imagem volta depois');
  await desktop({ secure: false, adminWindow: true }, { secure: false, adminWindow: false });
  await pb.waitForSelector('#viewerNotice:not(.hidden)', { timeout: 10000 });
  assert.match(await pb.textContent('#viewerNotice'), /administrador/);
  await desktop({ secure: false, adminWindow: false }, { secure: false, adminWindow: true });
  step('janela de administrador em foco: aviso aparece');

  // comandos: mouse e teclado chegam e são executados (registrados) no host
  const box = await pb.locator('#remote').boundingBox();
  await pb.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await pb.mouse.down(); await pb.mouse.up();
  await pb.keyboard.press('KeyA');
  await pb.waitForTimeout(1500);
  const log = logsA.join('');
  assert.match(log, /"t":"move"/);
  assert.match(log, /"t":"down","button":0/);
  assert.match(log, /"t":"key","code":"KeyA","down":true/);
  step('mouse e teclado executados no host');

  // recente salvo no lado de quem ajuda
  const recents = await pb.evaluate(() => window.api.recents.list());
  assert.equal(recents[0].code, code);
  step('sessão recente salva');

  // host encerra pela faixa
  await pa.click('#btnBannerEnd');
  await pb.waitForFunction(() => /encerrada/.test(document.querySelector('#viewerStatus').textContent), null, { timeout: 15000 });
  await pa.waitForSelector('#view-host:not(.hidden)');
  step('encerrar pela faixa funciona nos dois lados');

  await pb.click('#btnViewerCancel');
  await pb.waitForSelector('#view-home:not(.hidden)');
  await pb.waitForSelector('.recent');
  await pb.screenshot({ path: `${shots}/6-recentes.png` });

  // recusa
  await pb.click('.recent .go');
  await pa.waitForSelector('#consent:not(.hidden)', { timeout: 30000 });
  await pa.click('#btnDeny');
  await pb.waitForFunction(() => /recusou/.test(document.querySelector('#viewerStatus').textContent), null, { timeout: 15000 });
  step('recusa funciona');
  assert.equal((await pa.evaluate(() => window.api.info())).selftest, 'input ok');
  step('ponte com o Windows (koffi) carregou');
  console.log('\nE2E OK');
} catch (e) {
  console.log('FALHOU. Status B:', await B.windows()[0].textContent('#viewerStatus').catch(() => '?'), '| Status A:', await A.windows()[0].textContent('#hostStatus').catch(() => '?'));
  await B.windows()[0].screenshot({ path: 'out/fail-B.png' }).catch(() => {});
  throw e;
} finally {
  await B.close().catch(() => {});
  await A.close().catch(() => {});
}
