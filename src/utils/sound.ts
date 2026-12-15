// Safe notification sound helper using expo-audio with lazy try/catch fallback
let lastPlayedAt = 0;

export async function playNotificationSound(): Promise<void> {
  const now = Date.now();
  if (now - lastPlayedAt < 1500) return;
  lastPlayedAt = now;

  try {
    const ExpoAudio = require('expo-audio');
    if (ExpoAudio && typeof ExpoAudio.createAudioPlayer === 'function') {
      const player = ExpoAudio.createAudioPlayer(require('../../assets/notification.mp3'));
      player.play();
      setTimeout(() => {
        try {
          player.remove?.();
        } catch {
          // ignore cleanup errors
        }
      }, 4000);
    }
  } catch {
    // Gracefully ignore if audio module is unavailable
  }
}
