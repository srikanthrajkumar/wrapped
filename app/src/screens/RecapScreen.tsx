// Recap (User Story 5; DESIGN.md "Recap"): the season told back from the rasika's own diary, as a
// pile of cards to share, on the whole screen: the tabs hide while it is open (App.tsx). Opened from
// the card at the Diary's top. This is only the page's frame: what it shows is
// recap/phase2-recap.tsx, in the second download.

import { Component, useEffect, useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { mayHealCrash } from '../store/health';
import { Screen, TopBar, useBack, useFocusOnOpen } from './components/layout';
import { MESSAGES } from './messages';
import { loadRecap } from './recap-part';

type Part = Awaited<ReturnType<typeof loadRecap>>;

export function RecapScreen() {
  const back = useBack();
  const head = useFocusOnOpen<HTMLHeadingElement>('recap');
  const title = useId();
  const [corner, setCorner] = useState<HTMLElement | null>(null);
  const [part, setPart] = useState<Part | 'not here' | 'broken' | null>(null);
  useEffect(() => {
    let here = true;
    loadRecap().then(
      (loaded) => here && setPart(loaded),
      (error: unknown) => {
        console.error('Recap not loaded', error);
        if (here) setPart('not here');
      },
    );
    return () => {
      here = false;
    };
  }, []);
  const failed = part === 'not here' || part === 'broken';
  return (
    <Screen>
      <TopBar back={back} right={<div ref={setCorner} />} />
      {/* Seen only where there are no cards to say it. */}
      <h1
        ref={head}
        id={title}
        tabIndex={-1}
        className={failed ? 'pt-2 text-heading font-bold' : 'sr-only'}
      >
        {MESSAGES.recap.title}
      </h1>
      {failed ? (
        <Failed why={part} />
      ) : (
        part && (
          <RecapBoundary onBreak={() => setPart('broken')}>
            <part.Recap corner={corner} titleId={title} />
          </RecapBoundary>
        )
      )}
    </Screen>
  );
}

const Failed = ({ why }: { why: 'not here' | 'broken' }) => (
  <div role="alert" className="mt-4 flex flex-col items-start gap-4">
    <p className="text-muted-foreground">
      {MESSAGES.recap[why === 'broken' ? 'broke' : 'notHere']}
    </p>
    {/* Loaded afresh: a browser may remember a part that failed until the page reloads. */}
    <Button variant="outline" onClick={() => window.location.reload()}>
      {MESSAGES.recap.tryAgain}
    </Button>
  </div>
);

/**
 * What breaks in Recap stays in Recap: the rest of the app, logging above all, goes on. A lost
 * store is the whole app's, and goes on up to the boundary that opens it again (RescueScreen.tsx);
 * once, as that one does, so an error that only looks like it can't take the app with it.
 */
class RecapBoundary extends Component<
  { onBreak(): void; children: ReactNode },
  { lost: { error: unknown } | null; broken: boolean }
> {
  override state: { lost: { error: unknown } | null; broken: boolean } = {
    lost: null,
    broken: false,
  };

  static getDerivedStateFromError(error: unknown) {
    // More than one part can break at once: a lost store among them still counts.
    return mayHealCrash(error) ? { lost: { error }, broken: true } : { broken: true };
  }

  override componentDidCatch(error: Error) {
    console.error('Recap failed', error);
    this.props.onBreak();
  }

  override render() {
    if (this.state.lost) throw this.state.lost.error;
    return this.state.broken ? null : this.props.children;
  }
}
