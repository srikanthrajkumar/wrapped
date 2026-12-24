// Manodharma and the Layavinyasam in the Item editor (docs/design/item-editor.md §4, §5; DESIGN.md
// "Item editor (DD4)"). Each part is a List row with a check: off, the row is a switch a tap
// turns on; on, it follows the Item's Raga, shown muted under its name, each Raga a target that
// opens its own sheet and "+" the sheet that adds the next (docs/design/raga-add.md); its check
// turns it off, at once. The Layavinyasam is its own one-row panel, its nadais shown plainly, its
// Note under it. Their Ragas and nadais are lists (ADR 0012).

import { IconCheck, IconPlus } from '@tabler/icons-react';
import { useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  IMPROVISED_KINDS,
  unknownValue,
  type DetailValue,
  type Improvised,
  type ImprovisedKind,
} from '../../model';
import { nadaiName, PART_NAMES, valueLine } from '../item-words';
import { DetailInput, NadaiChips } from './DetailInput';
import { ROW_SHAPE } from './rows';
import { IconMridangam } from './mridangam';
import { SheetFrame } from './sheet-frame';
import { AddButton, AnotherButton, MoveLine, PickLine, ValueButton } from './values';

/** For 500ms after a row turns on, another tap on it does nothing (§4). */
const GUARD_MS = 500;

/**
 * The check on an on row, centred on the row's text (the Maintainer, 2026-11-20): its ink ends
 * on the 24px column (row.md).
 */
function Check({
  name,
  label,
  onClick,
  ref,
}: {
  name: string;
  /** Spoken in place of "<name>, on", as the Layavinyasam's with a note typed. */
  label?: string;
  onClick(): void;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked="true"
      aria-label={label ?? name}
      onClick={onClick}
      className="-mr-3.5 flex size-12 shrink-0 items-center justify-center rounded-xl focus-visible:-outline-offset-2"
    >
      <IconCheck aria-hidden className="size-5 text-foreground" />
    </button>
  );
}

/** Turned on just now: taps on the row are ignored until the guard runs out. */
function useGuard() {
  const until = useRef(new Map<string, number>());
  return {
    arm: (key: string) => until.current.set(key, Date.now() + GUARD_MS),
    held: (key: string) => (until.current.get(key) ?? 0) > Date.now(),
  };
}

/**
 * Focus the check of a row just turned on, once it is drawn: the switch moves there (§4).
 */
function useFocusCheck() {
  const pending = useRef<string | null>(null);
  return {
    ref: (key: string) => (element: HTMLButtonElement | null) => {
      if (element && pending.current === key) {
        pending.current = null;
        element.focus({ preventScroll: true });
      }
    },
    focus: (key: string) => {
      pending.current = key;
    },
  };
}

export function ManodharmaRows({
  parts,
  itemRaga,
  onTurnOn,
  onTurnOff,
  onOpen,
}: {
  parts: Improvised[];
  /** The Item's first Raga, which a part follows; null with none. */
  itemRaga: DetailValue | null;
  onTurnOn(kind: ImprovisedKind): void;
  onTurnOff(kind: ImprovisedKind): void;
  /** One of a part's Ragas tapped on its row, to change it; 'add' from its "+". */
  onOpen(kind: ImprovisedKind, slot: number | 'add'): void;
}) {
  const guard = useGuard();
  const checks = useFocusCheck();
  return (
    <>
      {IMPROVISED_KINDS.map((kind) => {
        const name = PART_NAMES[kind];
        const part = parts.find((heard) => heard.kind === kind);
        if (!part) {
          return (
            <li key={kind} className="hairline-b">
              <button
                type="button"
                role="switch"
                aria-checked="false"
                aria-label={name}
                onClick={() => {
                  guard.arm(kind);
                  checks.focus(kind);
                  onTurnOn(kind);
                }}
                className={ROW_SHAPE}
              >
                <span className="break-words">{name}</span>
              </button>
            </li>
          );
        }
        // On, the row reads like the Item's Raga field (raga-add.md): its name, then its Ragas,
        // each a target that changes it, then "+", which adds the next. While it follows, the
        // Item's Raga shows muted.
        const own = part.ragas.length > 0;
        const slots = own ? part.ragas : [null];
        return (
          <li key={kind} className="flex items-center hairline-b">
            <div className="row-grow-clip flex min-w-0 flex-1 flex-col pt-3">
              <span className="break-words">{name}</span>
              {/* Raised 14px into the name's line box: the targets keep 48px, the row 70px. It
                  grows in as the part turns on, so the rows under it move rather than jump, and its
                  name holds still (base.css "row-grow"). */}
              <div className="row-grow-in -mt-3.5">
                <div
                  role="list"
                  aria-label={`${name}, Ragas`}
                  className="flex flex-wrap items-center text-sub"
                >
                  {slots.map((raga, index) => {
                    const text = valueLine(raga ?? itemRaga);
                    const items = raga === null ? `${text}, the Item’s` : text;
                    const spoken = own
                      ? `${items}, ${name} Raga ${index + 1} of ${slots.length}, change`
                      : `${items}, ${name} Raga, change`;
                    return (
                      <span role="listitem" key={index} className="flex items-center">
                        <ValueButton
                          aria-label={spoken}
                          onClick={() => !guard.held(kind) && onOpen(kind, index)}
                          className="min-w-0 no-underline"
                        >
                          <span
                            className={cn(
                              'break-words underline decoration-border underline-offset-4',
                              // Muted is the Item's Raga, live, alone or in a list of its own.
                              raga === null ? 'text-muted-foreground' : 'text-foreground',
                            )}
                          >
                            {text}
                          </span>
                          {index < slots.length - 1 && (
                            <span aria-hidden className="text-muted-foreground">
                              ,
                            </span>
                          )}
                        </ValueButton>
                        {index < slots.length - 1 && <span aria-hidden className="w-2" />}
                      </span>
                    );
                  })}
                  <span role="listitem" className="flex items-center">
                    <AddButton
                      label={`Add a Raga to ${name}`}
                      className="-ml-1.5"
                      onClick={() => !guard.held(kind) && onOpen(kind, 'add')}
                    />
                  </span>
                </div>
              </div>
            </div>
            <Check ref={checks.ref(kind)} name={name} onClick={() => onTurnOff(kind)} />
          </li>
        );
      })}
    </>
  );
}

/**
 * A Manodharma part's sheet, one per Raga as the Item's own Ragas have (§4, raga-add.md).
 * 'add': a search for the next Raga, its box focused, that stays open after each pick for the
 * one after; its head lists what the part holds and the slot the pick lands in. A number: that
 * Raga, to change, with "?" and "Not sure", and, in a list of its own, Earlier, Later and Remove.
 */
export function PartSheet({
  open,
  onOpenChange,
  part,
  itemRaga,
  slot,
  onSave,
  onRemove,
  onAnnounce,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  part: Improvised;
  itemRaga: DetailValue | null;
  /** Which of the part's Ragas the sheet changes, or 'add' for the next. */
  slot: number | 'add';
  /** The part's whole list, as it should now be stored. */
  onSave(ragas: (DetailValue | null)[]): void;
  /** Remove the Raga in this place, at once, with no Undo. */
  onRemove(index: number): void;
  onAnnounce(text: string): void;
}) {
  const name = PART_NAMES[part.kind];
  const ragas = part.ragas;
  const own = ragas.length > 0;
  // While it follows, the part's one Raga is the Item's, live.
  const shown = own ? ragas : [null];
  const itemText = valueLine(itemRaga);
  const slotText = (raga: DetailValue | null) =>
    raga === null ? `${itemText} (Item’s)` : valueLine(raga);
  // Under the title, what the part holds, as on its row (the Item's muted), with the Raga the
  // sheet acts on marked: underlined, and 600 unless it is the Item's, which stays as quiet as on
  // the row so it still reads as following; or, adding, the dashed slot the pick lands in.
  const line = (marked: number | 'add') => (
    <p className="flex flex-wrap items-center text-foreground">
      {shown.map((raga, index) => (
        <span key={index} className="flex items-center">
          <span
            className={cn(
              raga === null && 'text-muted-foreground',
              index === marked && 'underline underline-offset-4',
              index === marked && raga !== null && 'font-semibold',
            )}
          >
            {valueLine(raga ?? itemRaga)}
            {raga === null && <span className="sr-only">, the Item’s</span>}
          </span>
          {(index < shown.length - 1 || marked === 'add') && <span className="mr-2">,</span>}
        </span>
      ))}
      {marked === 'add' && (
        <span className="font-semibold underline decoration-foreground decoration-dashed underline-offset-4">
          Raga {shown.length + 1}
        </span>
      )}
    </p>
  );
  if (slot === 'add') {
    const place = shown.length + 1;
    return (
      <DetailInput
        open={open}
        onOpenChange={onOpenChange}
        field="raga"
        title={name}
        spokenTitle={`${name}, add a Raga`}
        description={null}
        na={false}
        blank
        keepOpen
        focusBox
        head={line('add')}
        value={unknownValue()}
        placeholder="Add a Raga…"
        // Adding to a part that follows keeps the Item's Raga, live, first (ADR 0012).
        onChange={(value) => {
          onSave(own ? [...ragas, value] : [null, value]);
          onAnnounce(`${valueLine(value)} added, Raga ${place} of ${place}`);
        }}
      />
    );
  }
  const at = Math.min(slot, shown.length - 1);
  const current = shown[at] ?? null;
  const value = current ?? itemRaga ?? unknownValue();
  const several = shown.length > 1;
  return (
    <DetailInput
      open={open}
      onOpenChange={onOpenChange}
      field="raga"
      title={name}
      spokenTitle={several ? `${name}, Raga ${at + 1} of ${shown.length}` : undefined}
      description={null}
      head={line(at)}
      na={false}
      value={value}
      placeholder={`Change ${valueLine(value)}…`}
      // Changing the Raga a part follows gives it a list of its own.
      onChange={(next) =>
        onSave(own ? ragas.map((raga, index) => (index === at ? next : raga)) : [next])
      }
      kept={
        own && (
          <MoveLine
            index={at}
            count={shown.length}
            name={slotText(current)}
            onMove={(by) => {
              const to = at + by;
              const next = [...ragas];
              [next[at], next[to]] = [next[to]!, next[at]!];
              onSave(next);
              onAnnounce(`${slotText(current)}, now ${to + 1} of ${ragas.length}`);
              onOpenChange(false);
            }}
            onRemove={() => onRemove(at)}
          />
        )
      }
    />
  );
}

/** The Layavinyasam's one row, on its own panel, and its Note under it (§5). */
export function LayavinyasamRow({
  on,
  nadais,
  talaNadai,
  noteTyped,
  onTurnOn,
  onTurnOff,
  onNote,
  onOpen,
  note,
}: {
  on: boolean;
  nadais: DetailValue[];
  talaNadai: string | null;
  /** A note is typed: the check's tap goes to the note, to clear it first (2026-11-05). */
  noteTyped: boolean;
  onTurnOn(): void;
  onTurnOff(): void;
  onNote(): void;
  onOpen(): void;
  /** The Note field, shown under the row while it is on. */
  note: ReactNode;
}) {
  const guard = useGuard();
  const checks = useFocusCheck();
  if (!on) {
    return (
      <li className="hairline-b">
        <button
          type="button"
          role="switch"
          aria-checked="false"
          aria-label="Layavinyasam"
          onClick={() => {
            guard.arm('laya');
            checks.focus('laya');
            onTurnOn();
          }}
          className={ROW_SHAPE}
        >
          {/* The running order's mark, beside its word, so it is learnt where it is set. */}
          <IconMridangam aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          Layavinyasam
        </button>
      </li>
    );
  }
  const set = nadais.length > 0;
  const listed = nadais.map((nadai) => (nadai.key ? nadaiName(nadai.key) : valueLine(nadai)));
  const spoken = set
    ? `Nadais: ${listed.join(', ')}`
    : talaNadai
      ? `Nadais: the Tala’s, ${talaNadai}. Add a nadai`
      : 'No nadai. Add a nadai';
  return (
    <li className="flex flex-col hairline-b">
      <div className="flex items-center">
        <button
          type="button"
          aria-label={`Layavinyasam, ${spoken}`}
          onClick={() => !guard.held('laya') && onOpen()}
          className={cn(ROW_SHAPE, 'flex-1 flex-col items-stretch gap-0')}
        >
          <span className="flex items-center gap-2">
            {/* Rose once it is on, as the running order shows it. */}
            <IconMridangam aria-hidden className="size-5 shrink-0 text-(--motif-rose)" />
            Layavinyasam
          </span>
          {/* Under the word, past the mark (20px and the 8px gap). */}
          <span className="flex flex-wrap items-center gap-x-4 pl-7 text-sub">
            {set ? (
              <span className="break-words text-foreground">{listed.join(', ')}</span>
            ) : (
              <>
                {talaNadai && <span className="text-muted-foreground">{talaNadai}</span>}
                <span className="inline-flex items-center gap-1 text-foreground">
                  <IconPlus aria-hidden className="size-5" />
                  Nadai
                </span>
              </>
            )}
          </span>
        </button>
        <Check
          ref={checks.ref('laya')}
          name="Layavinyasam"
          label={noteTyped ? 'Clear the note to turn off Layavinyasam' : undefined}
          onClick={() => (noteTyped ? onNote() : onTurnOff())}
        />
      </div>
      {/* Grows open under its row rather than appearing at full height. */}
      {/* Its own box inside the growing one, whose padding would take the 12px under it. */}
      <div className="grow-in">
        <div>
          <div className="pb-3">{note}</div>
        </div>
      </div>
    </li>
  );
}

/**
 * The Layavinyasam's sheet (§5): the Tala's nadai, the nadais in a line with one selected, the
 * Nadai chips (a chip changes the selected nadai, or picks the first, or, after "+ Another
 * nadai", appends one), and the move line. "Other…" opens the Nadai's own sheet.
 */
export function LayavinyasamSheet({
  open,
  onOpenChange,
  nadais,
  talaNadai,
  talaNadaiKey,
  selected,
  onSelect,
  onSave,
  onRemove,
  onOther,
  onAnnounce,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  nadais: DetailValue[];
  talaNadai: string | null;
  /** The Tala's own nadai's key, which alone leaves the list empty. */
  talaNadaiKey: string | null;
  /** The selected nadai's place; 'add' after "+ Another nadai"; 0 by default. */
  selected: number | 'add';
  onSelect(selected: number | 'add'): void;
  onSave(nadais: DetailValue[]): void;
  onRemove(index: number): void;
  onOther(): void;
  onAnnounce(text: string): void;
}) {
  const set = nadais.length > 0;
  const adding = selected === 'add';
  const at = adding ? null : Math.min(selected, Math.max(nadais.length - 1, 0));
  const text = (nadai: DetailValue) => (nadai.key ? nadaiName(nadai.key) : valueLine(nadai));
  const pick = (nadai: DetailValue) => {
    if (!set) {
      // Picking only the Tala's own nadai leaves the list empty.
      if (nadai.key !== null && nadai.key === talaNadaiKey) return;
      onSave([nadai]);
      onSelect(0);
    } else if (adding) {
      onSave([...nadais, nadai]);
      onSelect(nadais.length);
    } else {
      onSave(nadais.map((value, index) => (index === at ? nadai : value)));
    }
  };
  const move = (by: -1 | 1) => {
    const to = at! + by;
    const next = [...nadais];
    [next[at!], next[to]] = [next[to]!, next[at!]!];
    onSave(next);
    onSelect(to);
    onAnnounce(`${text(nadais[at!]!)}, now nadai ${to + 1} of ${nadais.length}`);
  };
  return (
    <SheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="Layavinyasam"
      description={talaNadai ? `Tala’s nadai: ${talaNadai}` : undefined}
      below={
        set && (
          <PickLine
            label="Nadais"
            selected={at}
            onSelect={onSelect}
            items={nadais.map((nadai, index) => ({
              key: `${index}`,
              text: text(nadai),
              spoken: [
                `${text(nadai)}, nadai ${index + 1} of ${nadais.length}`,
                index === at ? 'selected' : null,
              ]
                .filter(Boolean)
                .join(', '),
            }))}
          />
        )
      }
    >
      <div className="flex flex-col gap-3 pb-2">
        <NadaiChips
          value={!set || at === null ? null : (nadais[at] ?? null)}
          allowUnknown
          unknownLabel="A nadai I couldn’t name"
          toggle={false}
          onChange={pick}
          onOther={onOther}
        />
        <div className="flex flex-col">
          {set && at !== null && (
            <MoveLine
              index={at}
              count={nadais.length}
              name={text(nadais[at]!)}
              onMove={move}
              onRemove={() => onRemove(at)}
            />
          )}
          {set && !adding && (
            <AnotherButton onClick={() => onSelect('add')}>Another nadai</AnotherButton>
          )}
        </div>
      </div>
    </SheetFrame>
  );
}
