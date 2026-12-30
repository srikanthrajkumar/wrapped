// Recap (User Story 5; DESIGN.md "Recap"): the season told back from the rasika's own diary, as
// totals and a list of cards to share. Opened from the card at the Diary's top. This is only the
// page's frame: what it shows is recap/phase2-recap.tsx, in the second download.

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Screen, TopBar, useBack, useFocusOnOpen } from './components/layout';
import { MESSAGES } from './messages';
import { loadRecap } from './recap-part';

type Part = Awaited<ReturnType<typeof loadRecap>>;

export function RecapScreen() {
  const back = useBack();
  const head = useFocusOnOpen<HTMLHeadingElement>('recap');
  const [part, setPart] = useState<Part | 'failed' | null>(null);
  useEffect(() => {
    let here = true;
    loadRecap().then(
      (loaded) => here && setPart(loaded),
      (error: unknown) => {
        console.error('Recap not loaded', error);
        if (here) setPart('failed');
      },
    );
    return () => {
      here = false;
    };
  }, []);
  return (
    <Screen>
      <TopBar back={back} />
      <h1 ref={head} tabIndex={-1} className="pt-2 text-heading font-bold">
        {MESSAGES.recap.title}
      </h1>
      {part === 'failed' ? (
        <div role="alert" className="mt-4 flex flex-col items-start gap-4">
          <p className="text-muted-foreground">{MESSAGES.recap.notHere}</p>
          {/* Loaded afresh: a browser may remember a part that failed until the page reloads. */}
          <Button variant="outline" onClick={() => window.location.reload()}>
            {MESSAGES.recap.tryAgain}
          </Button>
        </div>
      ) : (
        part && <part.Recap />
      )}
    </Screen>
  );
}
