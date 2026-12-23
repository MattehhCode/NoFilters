const MAX_AUDIO_URL_LENGTH = 2_048;
export function getDirectAudioUrl(value: string): string | null {
  const input = value.trim();
  if (!input || input.length > MAX_AUDIO_URL_LENGTH) return null;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  const isYouTubeHost = ["youtube.com", "youtube-nocookie.com", "youtu.be"]
    .some((youtubeHost) => host === youtubeHost || host.endsWith(`.${youtubeHost}`));
  if (
    url.protocol !== "https:" ||
    !host ||
    url.username ||
    url.password ||
    isYouTubeHost
  ) {
    return null;
  }

  return url.href.length <= MAX_AUDIO_URL_LENGTH ? url.href : null;
}
