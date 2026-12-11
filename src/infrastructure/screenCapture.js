// Porta ScreenSource no renderer. O processo principal escolhe o monitor principal
// (setDisplayMediaRequestHandler), então nenhuma janela de seleção aparece.
export function createScreenCapture() {
  return {
    async capture() {
      return navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: false,
      });
    },
    release(stream) { stream?.getTracks().forEach((t) => t.stop()); },
  };
}
