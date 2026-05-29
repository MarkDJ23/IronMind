const VALID_RANKS = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'];
const LIKELIHOODS = ['almost_certain', 'likely', 'fifty_fifty', 'unlikely', 'small_chance'];

const ORACLE_ALIASES: Record<string, string> = {
  'pay_the_price': 'pay_the_price',
  'ptp': 'pay_the_price',
  'action': 'action_and_theme_action',
  'theme': 'action_and_theme_theme',
  'region': 'region',
  'location': 'location',
  'names': 'ironlander_names',
  'name': 'ironlander_names',
  'combat_action': 'combat_action',
  'elf_names': 'elf_names',
  'settlement_name': 'settlement_name',
};

export type SlashAction =
  | { type: 'combat_add'; foes: { name: string; rank: string }[] }
  | { type: 'combat_end' }
  | { type: 'oracle'; tableId: string }
  | { type: 'ask'; likelihood: string }
  | { type: 'unknown'; raw: string };

export function parseSlashCommand(input: string): SlashAction | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith('/')) return null;

  const parts = trimmed.slice(1).split(/\s+/);
  const command = parts[0]?.toLowerCase();

  if (command === 'combat' || command === 'foe' || command === 'enemy') {
    return parseCombatCommand(parts.slice(1));
  }

  if (command === 'oracle' || command === 'roll') {
    const tableKey = parts.slice(1).join('_').toLowerCase();
    const tableId = ORACLE_ALIASES[tableKey] ?? tableKey;
    if (!tableId) return { type: 'unknown', raw: trimmed };
    return { type: 'oracle', tableId };
  }

  if (command === 'ask') {
    const likelihood = parts[1]?.toLowerCase().replace(/ /g, '_') ?? 'fifty_fifty';
    const resolved = LIKELIHOODS.includes(likelihood) ? likelihood : 'fifty_fifty';
    return { type: 'ask', likelihood: resolved };
  }

  return { type: 'unknown', raw: trimmed };
}

function parseCombatCommand(args: string[]): SlashAction {
  if (args.length === 0) return { type: 'unknown', raw: '/combat' };

  if (args[0]?.toLowerCase() === 'end' || args[0]?.toLowerCase() === 'clear') {
    return { type: 'combat_end' };
  }

  let count = 1;
  let startIdx = 0;
  const firstNum = parseInt(args[0]);
  if (!isNaN(firstNum) && firstNum > 0 && firstNum <= 10) {
    count = firstNum;
    startIdx = 1;
  }

  if (startIdx >= args.length) return { type: 'unknown', raw: '/combat ' + args.join(' ') };

  const lastWord = args[args.length - 1].toLowerCase();
  const rank = VALID_RANKS.includes(lastWord) ? lastWord : 'dangerous';
  const nameEnd = VALID_RANKS.includes(lastWord) ? args.length - 1 : args.length;
  const baseName = args.slice(startIdx, nameEnd).join(' ');

  if (!baseName) return { type: 'unknown', raw: '/combat ' + args.join(' ') };

  const foes: { name: string; rank: string }[] = [];
  if (count === 1) {
    foes.push({ name: baseName, rank });
  } else {
    for (let i = 1; i <= count; i++) {
      foes.push({ name: `${baseName} ${i}`, rank });
    }
  }

  return { type: 'combat_add', foes };
}
