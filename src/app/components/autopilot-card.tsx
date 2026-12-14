import Image from 'next/image';
import octopus from './autopilot-octopus.webp';

/**
 * An invitation to Octosift Autopilot, the hosted version that also posts the replies. It is a
 * plain link: nothing is loaded from the internet and nothing is sent until someone clicks it.
 */
const AUTOPILOT_URL =
  'https://www.octosift.com/pricing?utm_source=github&utm_medium=self-hosted&utm_campaign=autopilot-card#plan-autopilot';

export function AutopilotCard({ className }: { className?: string }) {
  return (
    <section aria-labelledby="autopilot-card-title" className={className}>
      <div className="group relative pt-[76px]">
        <Image
          src={octopus}
          alt=""
          className="pointer-events-none absolute top-0 left-1/2 h-24 w-42 -translate-x-1/2 transition-transform duration-300 ease-out motion-safe:group-hover:-translate-y-1"
        />
        <div className="rounded-xl bg-autopilot px-4 pt-8 pb-4 text-autopilot-foreground ring-1 ring-autopilot-edge">
          <h2 id="autopilot-card-title" className="text-[15px] leading-5 font-semibold">
            Want this on autopilot?
          </h2>
          <p className="mt-1.5 text-[13px] leading-5 text-pretty text-autopilot-muted">
            Octosift Autopilot finds the leads and posts the replies for you, from your own Reddit
            accounts.
          </p>
          <a
            href={AUTOPILOT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3.5 flex h-9 items-center justify-center rounded-lg bg-autopilot-accent text-sm font-semibold text-autopilot-accent-foreground transition-colors hover:bg-autopilot-accent-hover focus-visible:outline-autopilot-accent"
          >
            Try Autopilot free
            <span className="sr-only"> (opens octosift.com in a new tab)</span>
          </a>
        </div>
      </div>
    </section>
  );
}
