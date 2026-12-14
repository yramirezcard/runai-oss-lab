type LessonVideoProps = {
  src: string;
  title: string;
  poster?: string;
  caption?: string;
};

export function LessonVideo({ src, title, poster, caption }: LessonVideoProps) {
  return (
    <figure className="not-prose my-4 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-bg)]">
      <video
        className="h-auto w-full bg-black"
        controls
        muted
        playsInline
        preload="metadata"
        poster={poster}
        title={title}
      >
        <source src={src} type="video/mp4" />
      </video>
      {caption ? (
        <figcaption className="border-t border-[var(--color-line)] px-3 py-2 text-sm text-[var(--color-fg-mut)]">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
