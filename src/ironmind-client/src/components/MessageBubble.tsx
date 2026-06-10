import { useMemo } from 'react';
import type { ChatMessage } from '../types/game';
import { CATEGORIES, DELVE_CATEGORIES, type PaletteMove } from './MovePalette';
import './MessageBubble.css';

const OUTCOME_LABELS = {
  strong_hit: 'Strong Hit',
  weak_hit: 'Weak Hit',
  miss: 'Miss',
};

const STATS = ['edge', 'heart', 'iron', 'shadow', 'wits', 'supply'] as const;

const ALL_MOVES: PaletteMove[] = [...CATEGORIES, ...DELVE_CATEGORIES]
  .flatMap(c => c.moves);

const MOVE_BY_NAME = new Map<string, PaletteMove>(
  ALL_MOVES.map(m => [m.name.toLowerCase(), m])
);

const MOVE_NAMES_SORTED = ALL_MOVES
  .map(m => m.name)
  .sort((a, b) => b.length - a.length);

const STAT_PATTERN = `\\+\\s*(${STATS.join('|')})`;
const MOVE_PATTERN = MOVE_NAMES_SORTED.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const INLINE_RE = new RegExp(`(${MOVE_PATTERN})(?:\\s*${STAT_PATTERN})?`, 'gi');
const VOW_RE = /<<vow:\s*(.+?)\s*\|\s*(troublesome|dangerous|formidable|extreme|epic)\s*>>/gi;
const JOURNEY_RE = /<<journey:\s*(.+?)\s*\|\s*(troublesome|dangerous|formidable|extreme|epic)\s*>>/gi;
const SITE_RE = /<<site:\s*(.+?)\s*\|\s*(\w[\w\s]*?)\s*\|\s*(\w[\w\s]*?)\s*\|\s*(troublesome|dangerous|formidable|extreme|epic)\s*>>/gi;

export type TrackSuggestion = { name: string; rank: string };
export type SiteSuggestion = { name: string; theme: string; domain: string; rank: string };

type Segment =
  | { type: 'text'; text: string }
  | { type: 'move'; text: string; move: PaletteMove; stat: string }
  | { type: 'vow'; text: string; vow: TrackSuggestion }
  | { type: 'journey'; text: string; journey: TrackSuggestion }
  | { type: 'site'; text: string; site: SiteSuggestion };

function parseSegments(line: string): Segment[] {
  const markers: { start: number; end: number; segment: Segment }[] = [];

  for (const match of line.matchAll(INLINE_RE)) {
    const moveName = match[1];
    const capturedStat = match[2]?.toLowerCase();
    const move = MOVE_BY_NAME.get(moveName.toLowerCase());
    if (move && move.stat !== 'none') {
      markers.push({ start: match.index!, end: match.index! + match[0].length, segment: { type: 'move', text: match[0], move, stat: capturedStat || move.stat } });
    }
  }

  for (const match of line.matchAll(VOW_RE)) {
    markers.push({
      start: match.index!,
      end: match.index! + match[0].length,
      segment: { type: 'vow', text: match[0], vow: { name: match[1], rank: match[2].toLowerCase() } },
    });
  }

  for (const match of line.matchAll(JOURNEY_RE)) {
    markers.push({
      start: match.index!,
      end: match.index! + match[0].length,
      segment: { type: 'journey', text: match[0], journey: { name: match[1], rank: match[2].toLowerCase() } },
    });
  }

  for (const match of line.matchAll(SITE_RE)) {
    markers.push({
      start: match.index!,
      end: match.index! + match[0].length,
      segment: { type: 'site', text: match[0], site: { name: match[1], theme: match[2].toLowerCase().trim(), domain: match[3].toLowerCase().trim(), rank: match[4].toLowerCase() } },
    });
  }

  markers.sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let lastIndex = 0;
  for (const m of markers) {
    if (m.start < lastIndex) continue;
    if (m.start > lastIndex)
      segments.push({ type: 'text', text: line.slice(lastIndex, m.start) });
    segments.push(m.segment);
    lastIndex = m.end;
  }
  if (lastIndex < line.length)
    segments.push({ type: 'text', text: line.slice(lastIndex) });

  return segments;
}

interface Props {
  message: ChatMessage;
  onMoveClick?: (move: PaletteMove, stat: string) => void;
  onVowClick?: (suggestion: TrackSuggestion) => void;
  onJourneyClick?: (suggestion: TrackSuggestion) => void;
  onSiteClick?: (suggestion: SiteSuggestion) => void;
}

export function MessageBubble({ message, onMoveClick, onVowClick, onJourneyClick, onSiteClick }: Props) {
  const { role, content, rollResult } = message;

  const lines = useMemo(() => content.split('\n'), [content]);

  const lastParaStart = useMemo(() => {
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].trim() === '') return i + 1;
    }
    return 0;
  }, [lines]);

  return (
    <div className={`bubble-wrap ${role}`}>
      {rollResult && (
        <div className={`roll-result ${rollResult.outcome}`}>
          <span className="roll-outcome">{OUTCOME_LABELS[rollResult.outcome]}{rollResult.isMatch ? ' (Match!)' : ''}</span>
          <span className="roll-dice">
            [{rollResult.actionDie} + {rollResult.statValue}{rollResult.bonus > 0 ? ` + ${rollResult.bonus}` : ''} = {rollResult.actionDie + rollResult.statValue + rollResult.bonus}] vs [{rollResult.challengeDice[0]}, {rollResult.challengeDice[1]}]
          </span>
        </div>
      )}
      <div className={`bubble ${role}`}>
        {lines.map((line, i) => (
          <p key={i}>
            {role === 'assistant' && i >= lastParaStart
              ? parseSegments(line.replace(/\*\*/g, '')).map((seg, j) =>
                  seg.type === 'move' && onMoveClick ? (
                    <button
                      key={j}
                      className="bubble-move-link"
                      onClick={() => onMoveClick(seg.move, seg.stat)}
                    >
                      {seg.move.name}{seg.stat !== seg.move.stat ? ` +${seg.stat}` : ''}
                    </button>
                  ) : seg.type === 'vow' && onVowClick ? (
                    <button
                      key={j}
                      className="bubble-vow-link"
                      onClick={() => onVowClick(seg.vow)}
                    >
                      ⚔ Swear: {seg.vow.name} ({seg.vow.rank})
                    </button>
                  ) : seg.type === 'journey' && onJourneyClick ? (
                    <button
                      key={j}
                      className="bubble-journey-link"
                      onClick={() => onJourneyClick(seg.journey)}
                    >
                      🗺 Journey: {seg.journey.name} ({seg.journey.rank})
                    </button>
                  ) : seg.type === 'site' && onSiteClick ? (
                    <button
                      key={j}
                      className="bubble-journey-link"
                      onClick={() => onSiteClick(seg.site)}
                    >
                      Discover: {seg.site.name} ({seg.site.theme} {seg.site.domain}, {seg.site.rank})
                    </button>
                  ) : (
                    <span key={j}>{seg.type === 'vow' || seg.type === 'journey' || seg.type === 'site' ? '' : seg.text}</span>
                  )
                )
              : (line || ' ')
            }
          </p>
        ))}
      </div>
    </div>
  );
}
