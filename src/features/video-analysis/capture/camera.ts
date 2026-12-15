export async function openCamera(deviceId: string): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error('Open de app via HTTPS om de camera te gebruiken.')
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
        width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 },
      },
    })
  } catch {
    throw new Error('De camera is niet beschikbaar. Controleer de toestemming of kies een andere camera.')
  }
}

export function releaseCamera(video: HTMLVideoElement, stream?: MediaStream) {
  stream?.getTracks().forEach(track => track.stop())
  if (stream && video.srcObject === stream) {
    video.pause()
    video.srcObject = null
  }
}
