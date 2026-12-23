const MAX_MEDIA_URL_LENGTH = 2_048;
const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
]);

export type BackgroundMedia =
  | { kind: "audio"; url: string }
  | { kind: "youtube"; url: string; videoId: string };

export function parseBackgroundMedia(value: string): BackgroundMedia | null {
  const input = value.trim();
  if (!input || input.length > MAX_MEDIA_URL_LENGTH) return null;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    !host ||
    url.username ||
    url.password
  ) {
    return null;
  }

  const isYouTubeHost = ["youtube.com", "youtube-nocookie.com"]
    .some((youtubeHost) => host === youtubeHost || host.endsWith(`.${youtubeHost}`));

  if (isYouTubeHost || host === "youtu.be") {
    if (!YOUTUBE_HOSTS.has(host)) return null;

    let videoId: string | null = null;
    if (host === "youtu.be") {
      const path = url.pathname.split("/").filter(Boolean);
      videoId = path.length === 1 ? path[0] : null;
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else {
      const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)$/);
      videoId = match?.[1] ?? null;
    }

    if (!videoId || !YOUTUBE_VIDEO_ID.test(videoId)) return null;
    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    return canonicalUrl.length <= MAX_MEDIA_URL_LENGTH
      ? { kind: "youtube", url: canonicalUrl, videoId }
      : null;
  }

  return url.href.length <= MAX_MEDIA_URL_LENGTH ? { kind: "audio", url: url.href } : null;
}
