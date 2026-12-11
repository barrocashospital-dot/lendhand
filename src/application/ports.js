// Portas: contratos que a camada de aplicação usa. As implementações reais ficam em infrastructure/.
// Assim os casos de uso podem ser testados com versões falsas, sem rede e sem Windows.

/**
 * @typedef {object} Channel  Canal com o outro PC (dados + vídeo), já criptografado.
 * @property {string} remoteId
 * @property {(msg:object)=>void} send
 * @property {(cb:(msg:object)=>void)=>void} onMessage
 * @property {(cb:()=>void)=>void} onClose
 * @property {(stream:MediaStream)=>void} sendStream      host -> viewer
 * @property {(stream:MediaStream)=>void} replaceStream   troca a imagem sem reconectar
 * @property {(cb:(stream:MediaStream)=>void)=>void} onStream
 * @property {()=>Promise<{local:string, remote:string}>} fingerprints  impressões DTLS
 * @property {()=>void} close
 */

/**
 * @typedef {object} Signaling  Encontro dos PCs pelo código.
 * @property {(peerId:string)=>Promise<void>} listen
 * @property {(cb:(ch:Channel)=>void)=>void} onIncoming
 * @property {(peerId:string)=>Promise<Channel>} connect
 * @property {()=>void} destroy
 */

/**
 * @typedef {object} ScreenSource
 * @property {()=>Promise<MediaStream>} capture
 * @property {(stream:MediaStream)=>void} release
 */

/** @typedef {{ execute:(cmd:object)=>void }} InputExecutor */
/** @typedef {{ add:(entry:{code:string,name?:string})=>Promise<void> }} RecentStore */

export const CONTROL = Object.freeze({
  HELLO: 'hello', ACCEPTED: 'accepted', DENIED: 'denied', BUSY: 'busy', BYE: 'bye',
});
