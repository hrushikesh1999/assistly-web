import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import {
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import "./demoFilm.css";

export type DemoFilmHandle = { play: () => void };

type InlineVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
};

type CaptionTrack = { src: string; srcLang: string; label: string };

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  const remainder = String(whole % 60).padStart(2, "0");
  return `${Math.floor(whole / 60)}:${remainder}`;
}

export default function DemoFilm({
  src,
  captions,
  ref,
}: {
  src: string;
  captions?: CaptionTrack;
  ref?: Ref<DemoFilmHandle>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<InlineVideo>(null);
  const posterButton = useRef<HTMLButtonElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const hideTimer = useRef<number>(undefined);

  const [hasFrame, setHasFrame] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [ended, setEnded] = useState(false);
  const [error, setError] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const showPoster = !hasFrame || ended || error;

  useEffect(() => {
    const media = video.current;
    const updateFullscreen = () =>
      setFullscreen(document.fullscreenElement === frame.current);
    setCanFullscreen(
      Boolean(
        (document.fullscreenEnabled && frame.current?.requestFullscreen) ||
          media?.webkitEnterFullscreen,
      ),
    );
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreen);
      window.clearTimeout(hideTimer.current);
    };
  }, []);

  function revealControls() {
    setShowControls(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setShowControls(false), 2400);
  }

  function showPlaybackError() {
    setError(true);
    setPlaying(false);
    setBuffering(false);
    if (frame.current?.contains(document.activeElement)) {
      requestAnimationFrame(() =>
        posterButton.current?.focus({ preventScroll: true }),
      );
    }
  }

  function startPlayback() {
    const media = video.current;
    if (!media || (!media.paused && !media.ended && !media.error)) return;
    if (media.error) media.load();
    if (media.ended) media.currentTime = 0;
    setError(false);
    setEnded(false);
    setBuffering(true);
    revealControls();
    void media.play().catch((failure: unknown) => {
      if (!(failure instanceof DOMException && failure.name === "AbortError")) {
        showPlaybackError();
      }
    });
  }

  useImperativeHandle(ref, () => ({
    play() {
      (playButton.current ?? posterButton.current)?.focus();
      startPlayback();
    },
  }));

  function togglePlayback() {
    const media = video.current;
    if (!media) return;
    if (media.paused || media.ended || error) startPlayback();
    else media.pause();
  }

  function syncDuration() {
    const seconds = video.current?.duration ?? 0;
    setDuration(Number.isFinite(seconds) ? seconds : 0);
  }

  function seek(seconds: number) {
    const media = video.current;
    if (!media || !duration) return;
    const next = Math.max(0, Math.min(duration, seconds));
    media.currentTime = next;
    setPosition(next);
  }

  async function toggleFullscreen() {
    const player = frame.current;
    if (!player) return;
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === player)
        await document.exitFullscreen();
      else if (document.fullscreenEnabled && player.requestFullscreen)
        await player.requestFullscreen();
      else video.current?.webkitEnterFullscreen?.();
    } catch {
      setFullscreenError(true);
    }
  }

  function onPlaying() {
    setHasFrame(true);
    setPlaying(true);
    setBuffering(false);
    setError(false);
    revealControls();
    if (document.activeElement === posterButton.current) {
      requestAnimationFrame(() =>
        playButton.current?.focus({ preventScroll: true }),
      );
    }
  }

  function onEnded() {
    setEnded(true);
    setPlaying(false);
    setBuffering(false);
    setHasFrame(false);
    if (frame.current?.contains(document.activeElement)) {
      requestAnimationFrame(() =>
        posterButton.current?.focus({ preventScroll: true }),
      );
    }
  }

  const elapsed = Math.min(position, duration);
  const progress = duration ? (elapsed / duration) * 100 : 0;
  const posterAction = error
    ? "Retry playback"
    : ended
      ? "Replay product film"
      : buffering
        ? "Pause product film"
        : "Play product film";

  return (
    <div
      ref={frame}
      className="demo-film"
      role="group"
      aria-label="Assistly product film"
      onPointerMove={revealControls}
      onPointerDown={revealControls}
      onFocus={revealControls}
      onKeyDown={revealControls}
    >
      <video
        ref={video}
        src={src}
        width={1920}
        height={1080}
        preload="none"
        playsInline
        disablePictureInPicture
        disableRemotePlayback
        onClick={togglePlayback}
        onPlaying={onPlaying}
        onPause={() => {
          setPlaying(false);
          setBuffering(false);
          revealControls();
        }}
        onWaiting={() => {
          if (!video.current?.paused) setBuffering(true);
        }}
        onLoadedMetadata={syncDuration}
        onDurationChange={syncDuration}
        onTimeUpdate={() => setPosition(video.current?.currentTime ?? 0)}
        onVolumeChange={() => setMuted(video.current?.muted ?? false)}
        onEnded={onEnded}
        onError={showPlaybackError}
      >
        {captions && <track kind="captions" {...captions} default />}
      </video>

      <div
        className="demo-film-poster"
        data-visible={showPoster}
        inert={!showPoster}
      >
        <span className="brand demo-film-wordmark" aria-hidden="true">
          assistly<span className="brand-dot">.</span>
        </span>
        {error && (
          <p className="demo-film-error" role="status">
            The film couldn’t play.
          </p>
        )}
        <button
          ref={posterButton}
          className="demo-film-play"
          type="button"
          aria-label={posterAction}
          onClick={togglePlayback}
        >
          {buffering ? (
            <LoaderCircle className="demo-film-spin" aria-hidden="true" />
          ) : ended || error ? (
            <RotateCcw aria-hidden="true" />
          ) : (
            <Play
              className="demo-film-play-icon"
              fill="currentColor"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {buffering && (
        <div className="demo-film-buffering" role="status">
          <span className="demo-film-sr-only">Buffering video</span>
          {!showPoster && (
            <LoaderCircle className="demo-film-spin" aria-hidden="true" />
          )}
        </div>
      )}

      {!showPoster && (
        <div
          className="demo-film-controls"
          data-visible={
            showControls || !playing || buffering || fullscreenError
          }
        >
          {fullscreenError && (
            <p className="demo-film-notice" role="status">
              Fullscreen is unavailable here.
            </p>
          )}
          <input
            className="demo-film-seek"
            type="range"
            min={0}
            max={duration}
            step="any"
            value={elapsed}
            disabled={!duration}
            aria-label="Seek through video"
            aria-valuetext={`${formatTime(elapsed)} of ${formatTime(duration)}`}
            style={{ "--film-progress": `${progress}%` } as CSSProperties}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              seek(elapsed + (event.key === "ArrowRight" ? 5 : -5));
            }}
          />
          <div className="demo-film-control-row">
            <button
              ref={playButton}
              type="button"
              aria-label={playing ? "Pause" : "Play"}
              onClick={togglePlayback}
            >
              {playing ? (
                <Pause fill="currentColor" aria-hidden="true" />
              ) : (
                <Play fill="currentColor" aria-hidden="true" />
              )}
            </button>
            <span className="demo-film-time">
              {formatTime(elapsed)} <span>/</span> {formatTime(duration)}
            </span>
            <button
              type="button"
              aria-label={muted ? "Unmute" : "Mute"}
              onClick={() => {
                if (video.current) video.current.muted = !video.current.muted;
              }}
            >
              {muted ? (
                <VolumeX aria-hidden="true" />
              ) : (
                <Volume2 aria-hidden="true" />
              )}
            </button>
            {canFullscreen && (
              <button
                type="button"
                aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                onClick={() => void toggleFullscreen()}
              >
                {fullscreen ? (
                  <Minimize aria-hidden="true" />
                ) : (
                  <Maximize aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
