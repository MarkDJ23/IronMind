import { useState } from 'react';
import type { CreateCampaignRequest, MapLabel, ChronicleStartData } from '../types/game';
import { TRUTH_CATEGORIES } from '../data/truths';
import { ASSETS, ASSET_CATEGORIES } from '../data/assets';
import { WizardMap } from './WizardMap';
import './CreateWizard.css';

export interface WizardMapData {
  labels: MapLabel[];
  startingLabelId: string | null;
}

interface Props {
  onCreate: (req: CreateCampaignRequest, mapData: WizardMapData) => Promise<void>;
  onCancel: () => void;
  chronicle?: ChronicleStartData;
}

const STAT_NAMES = ['edge', 'heart', 'iron', 'shadow', 'wits'] as const;
type StatName = typeof STAT_NAMES[number];

type Stats = Record<StatName, number>;

const STAT_DESCRIPTIONS: Record<StatName, { tagline: string; detail: string }> = {
  edge: {
    tagline: 'Quickness, agility, and prowess in ranged combat.',
    detail: 'Edge governs your reflexes and precision under pressure. It determines how well you strike from a distance, dodge incoming blows, and act before your enemies can react. A high Edge means you are swift, sure-handed, and deadly with a bow or thrown weapon.',
  },
  heart: {
    tagline: 'Courage, willpower, empathy, and loyalty.',
    detail: 'Heart reflects your inner fire — the strength of your convictions, your ability to inspire others, and the depth of your compassion. It drives you to keep going when all seems lost, to forge bonds that endure, and to lead through force of character rather than force of arms.',
  },
  iron: {
    tagline: 'Physical strength, endurance, and prowess in close combat.',
    detail: 'Iron is raw power and unyielding resolve. It measures your ability to hold the line in brutal melee, shrug off wounds that would fell lesser warriors, and overpower your foes through sheer force. When swords clash and shields splinter, Iron decides who is left standing.',
  },
  shadow: {
    tagline: 'Sneakiness, deceptiveness, and cunning.',
    detail: 'Shadow is the art of misdirection and subtlety. It governs your talent for moving unseen, bending the truth to your advantage, and outwitting those who rely on brute strength alone. A high Shadow means you strike from where they least expect — or avoid the fight entirely.',
  },
  wits: {
    tagline: 'Expertise, knowledge, and observation.',
    detail: 'Wits represents your sharp mind and keen senses. It determines how quickly you read a situation, spot hidden dangers, recall crucial lore, and devise plans that turn the odds in your favour. Where others see chaos, a person of Wits sees patterns and opportunity.',
  },
};

const DEFAULT_STATS: Stats = { edge: 1, heart: 1, iron: 1, shadow: 1, wits: 1 };

function totalStats(s: Stats) {
  return STAT_NAMES.reduce((sum, k) => sum + s[k], 0);
}

export function CreateWizard({ onCreate, onCancel, chronicle }: Props) {
  const isChronicle = !!chronicle;
  const STEPS = isChronicle ? [0, 1, 2, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const stepCount = STEPS.length;
  function goNext() { setStepIdx(i => Math.min(i + 1, STEPS.length - 1)); }
  function goBack() { setStepIdx(i => Math.max(i - 1, 0)); }

  const [campaignName, setCampaignName] = useState(chronicle?.title ?? '');
  const [characterName, setCharacterName] = useState(chronicle?.characterName ?? '');
  const [characterDescription, setCharacterDescription] = useState(chronicle?.characterDescription ?? '');
  const [characterInventory, setCharacterInventory] = useState(chronicle?.characterInventory ?? '');
  const [stats, setStats] = useState<Stats>(chronicle?.stats ?? { ...DEFAULT_STATS });
  const [selectedTruths, setSelectedTruths] = useState<Record<string, number | 'custom'>>({});
  const [customTruthTexts, setCustomTruthTexts] = useState<Record<string, string>>({});
  const [startingVow, setStartingVow] = useState(chronicle?.startingVow?.name ?? '');
  const [startingVowRank, setStartingVowRank] = useState(chronicle?.startingVow?.rank ?? 'extreme');
  const chronicleBonds = chronicle?.bonds ?? [];
  const [bonds, setBonds] = useState<string[]>([
    chronicleBonds[0] ?? '', chronicleBonds[1] ?? '', chronicleBonds[2] ?? '',
  ]);
  const [selectedAssets, setSelectedAssets] = useState<string[]>(chronicle?.assets ?? []);
  const [expandedAsset, setExpandedAsset] = useState<string | null>(null);
  const [includeDelve, setIncludeDelve] = useState(chronicle?.includeDelve ?? false);
  const [narrativePerspective, setNarrativePerspective] = useState(chronicle?.narrativePerspective ?? 'second');
  const [mapLabels, setMapLabels] = useState<MapLabel[]>(chronicle?.mapLabels ?? []);
  const [startingLabelId, setStartingLabelId] = useState<string | null>(chronicle?.mapStartingLabelId ?? null);
  const [hoveredStat, setHoveredStat] = useState<StatName | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = totalStats(stats);

  const step0Valid = campaignName.trim().length > 0 && characterName.trim().length > 0;

  const step2Valid = total === 9 && STAT_NAMES.every(k => stats[k] >= 1 && stats[k] <= 3);

  const step3Valid = TRUTH_CATEGORIES.every(cat => {
    const sel = selectedTruths[cat.id];
    if (sel === undefined) return false;
    if (sel === 'custom') return (customTruthTexts[cat.id] ?? '').trim().length > 0;
    return true;
  });

  function randomizeStats() {
    const base = [3, 2, 2, 1, 1];
    for (let i = base.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [base[i], base[j]] = [base[j], base[i]];
    }
    const next: Stats = { edge: 0, heart: 0, iron: 0, shadow: 0, wits: 0 };
    STAT_NAMES.forEach((k, i) => { next[k] = base[i]; });
    setStats(next);
  }

  function setStat(k: StatName, v: number) {
    setStats(prev => ({ ...prev, [k]: Math.max(1, Math.min(3, v)) }));
  }

  function randomizeTruths() {
    const next: Record<string, number> = {};
    for (const cat of TRUTH_CATEGORIES) {
      next[cat.id] = Math.floor(Math.random() * cat.options.length);
    }
    setSelectedTruths(next);
  }

  function buildWorldTruths(): string {
    if (isChronicle && chronicle.worldTruths) return chronicle.worldTruths;
    const arr = TRUTH_CATEGORIES.map(cat => {
      const sel = selectedTruths[cat.id];
      const text = sel === 'custom'
        ? customTruthTexts[cat.id]?.trim() ?? ''
        : cat.options[sel as number]?.label ?? '';
      return { category: cat.name, text };
    });
    return JSON.stringify(arr);
  }

  function toggleAsset(name: string) {
    if (selectedAssets.includes(name)) {
      setSelectedAssets(prev => prev.filter(n => n !== name));
    } else if (selectedAssets.length < 3) {
      setSelectedAssets(prev => [...prev, name]);
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const req: CreateCampaignRequest = {
        campaignName: campaignName.trim(),
        characterName: characterName.trim(),
        characterDescription: characterDescription.trim() || undefined,
        characterInventory: characterInventory.trim() || undefined,
        edge: stats.edge,
        heart: stats.heart,
        iron: stats.iron,
        shadow: stats.shadow,
        wits: stats.wits,
        worldTruths: buildWorldTruths(),
        startingVow: startingVow.trim() || undefined,
        startingVowRank: startingVow.trim() ? startingVowRank : undefined,
        startingAssets: selectedAssets.length > 0 ? selectedAssets : undefined,
        startingBonds: bonds.filter(b => b.trim()).length > 0 ? bonds.filter(b => b.trim()) : undefined,
        includeDelve,
        narrativePerspective,
      };
      await onCreate(req, { labels: mapLabels, startingLabelId });
    } catch {
      setError('Failed to create campaign. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="wizard">
      <div className={`wizard__inner${step === 5 ? ' wizard__inner--wide' : ''}`}>
        <header className="wizard__header">
          <button className="wizard__cancel" onClick={onCancel}>← Back</button>
          <div className="wizard__steps">
            {Array.from({ length: stepCount }, (_, i) => (
              <div key={i} className={`wizard__dot${i === stepIdx ? ' wizard__dot--active' : i < stepIdx ? ' wizard__dot--done' : ''}`} />
            ))}
          </div>
        </header>

        {/* Step 0: Campaign & Character Names */}
        {step === 0 && (
          <div className="wizard__step">
            {isChronicle ? (
              <>
                <h2 className="wizard__step-title">Create Your Character</h2>
                <p className="wizard__hint">Starting chronicle: <strong>{chronicle.title}</strong>. World truths and starting vow are pre-set. Create your character below.</p>
              </>
            ) : (
              <h2 className="wizard__step-title">Name Your Journey</h2>
            )}
            <label className="wizard__label">
              Campaign name
              <input
                className="wizard__input"
                value={campaignName}
                onChange={e => setCampaignName(e.target.value)}
                placeholder="The Iron Road"
                autoFocus={!isChronicle}
              />
            </label>
            <label className="wizard__label">
              Character name
              <input
                className="wizard__input"
                value={characterName}
                onChange={e => setCharacterName(e.target.value)}
                placeholder="Kael"
                autoFocus={isChronicle}
              />
            </label>
            <label className="wizard__label">
              Description <span style={{ textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
              <textarea
                className="wizard__textarea"
                value={characterDescription}
                onChange={e => setCharacterDescription(e.target.value)}
                placeholder="A scarred wanderer haunted by visions of iron and fire..."
                rows={3}
              />
            </label>
            <label className="wizard__label">
              Inventory <span style={{ textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
              <textarea
                className="wizard__textarea"
                value={characterInventory}
                onChange={e => setCharacterInventory(e.target.value)}
                placeholder="A battered longsword, leather traveling pack, flint and steel, a faded map..."
                rows={2}
              />
            </label>

            <label className="wizard__checkbox-label">
              <input
                type="checkbox"
                checked={includeDelve}
                onChange={e => setIncludeDelve(e.target.checked)}
              />
              <div>
                <div className="wizard__checkbox-title">Include Ironsworn: Delve</div>
                <div className="wizard__checkbox-desc">Adds site exploration moves, Delve oracles, and dungeon-delving mechanics.</div>
              </div>
            </label>

            <label className="wizard__label">
              Narrative Perspective
              <div className="wizard__radio-group">
                <label className="wizard__radio-label">
                  <input type="radio" name="perspective" value="second" checked={narrativePerspective === 'second'} onChange={() => setNarrativePerspective('second')} />
                  <div>
                    <div className="wizard__checkbox-title">Second Person</div>
                    <div className="wizard__checkbox-desc">"You draw your sword and step forward."</div>
                  </div>
                </label>
                <label className="wizard__radio-label">
                  <input type="radio" name="perspective" value="third" checked={narrativePerspective === 'third'} onChange={() => setNarrativePerspective('third')} />
                  <div>
                    <div className="wizard__checkbox-title">Third Person</div>
                    <div className="wizard__checkbox-desc">"Kael draws his sword and steps forward."</div>
                  </div>
                </label>
              </div>
            </label>
            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--primary" disabled={!step0Valid} onClick={goNext}>
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Assets */}
        {step === 1 && (
          <div className="wizard__step">
            <h2 className="wizard__step-title">Starting Assets</h2>
            <p className="wizard__hint">Choose up to 3 assets. Click a row to see its description, then add or remove it.</p>

            {selectedAssets.length > 0 && (
              <div className="wizard__asset-selected">
                {selectedAssets.map(name => (
                  <span key={name} className="wizard__asset-chip">
                    {name}
                    <button className="wizard__asset-chip-remove" onClick={() => toggleAsset(name)}>✕</button>
                  </span>
                ))}
                <span className="wizard__asset-count">{selectedAssets.length}/3</span>
              </div>
            )}

            <div className="wizard__asset-accordion">
              {ASSET_CATEGORIES.map(cat => {
                const catAssets = ASSETS.filter(a => a.category === cat);
                return (
                  <div key={cat} className="wizard__asset-cat">
                    <div className="wizard__asset-cat-name">{cat}</div>
                    {catAssets.map(a => {
                      const picked = selectedAssets.includes(a.name);
                      const expanded = expandedAsset === a.name;
                      return (
                        <div key={a.name} className={`wizard__asset-row${picked ? ' wizard__asset-row--picked' : ''}${expanded ? ' wizard__asset-row--expanded' : ''}`}>
                          <button
                            className="wizard__asset-row-header"
                            onClick={() => setExpandedAsset(expanded ? null : a.name)}
                          >
                            <span className="wizard__asset-row-name">{a.name}</span>
                            <span className={`wizard__asset-row-arrow${expanded ? ' open' : ''}`}>&#9662;</span>
                          </button>
                          {expanded && (
                            <div className="wizard__asset-row-body">
                              {a.flavor && <p className="wizard__asset-row-flavor">{a.flavor}</p>}
                              <ol className="wizard__asset-row-abilities">
                                {a.abilities.map((ab, i) => (
                                  <li key={i}>{ab}</li>
                                ))}
                              </ol>
                              <button
                                className={`wizard__asset-row-toggle${picked ? ' remove' : ''}`}
                                onClick={() => toggleAsset(a.name)}
                                disabled={!picked && selectedAssets.length >= 3}
                              >
                                {picked ? 'Remove' : 'Add Asset'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            <div className="wizard__actions wizard__actions--sticky">
              <button className="wizard__btn wizard__btn--ghost" onClick={goBack}>Back</button>
              <button className="wizard__btn wizard__btn--primary" onClick={goNext}>
                {selectedAssets.length === 0 ? 'Skip' : 'Next'}
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Stats */}
        {step === 2 && (
          <div className="wizard__step">
            <h2 className="wizard__step-title">Set Your Stats</h2>
            <p className="wizard__hint">Distribute 9 points across 5 stats (min 1 each, max 3). Hover a stat to learn what it governs.</p>

            <button className="wizard__btn wizard__btn--secondary" onClick={randomizeStats}>
              Randomize
            </button>

            <div className="wizard__stats-layout">
              <div className={`wizard__stat-sidebar${hoveredStat ? ' wizard__stat-sidebar--visible' : ''}`}>
                {hoveredStat && (
                  <>
                    <div className="wizard__stat-sidebar-name">{hoveredStat.charAt(0).toUpperCase() + hoveredStat.slice(1)}</div>
                    <div className="wizard__stat-sidebar-tagline">{STAT_DESCRIPTIONS[hoveredStat].tagline}</div>
                    <div className="wizard__stat-sidebar-detail">{STAT_DESCRIPTIONS[hoveredStat].detail}</div>
                  </>
                )}
              </div>

              <div className="wizard__stats">
                {STAT_NAMES.map(k => (
                  <label
                    key={k}
                    className={`wizard__stat-row${hoveredStat === k ? ' wizard__stat-row--glow' : ''}`}
                    onMouseEnter={() => setHoveredStat(k)}
                    onMouseLeave={() => setHoveredStat(null)}
                  >
                    <span className="wizard__stat-name">{k.charAt(0).toUpperCase() + k.slice(1)}</span>
                    <div className="wizard__stat-controls">
                      <button className="wizard__stat-btn" onClick={() => setStat(k, stats[k] - 1)}>−</button>
                      <span className="wizard__stat-value">{stats[k]}</span>
                      <button className="wizard__stat-btn" onClick={() => setStat(k, stats[k] + 1)}>+</button>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className={`wizard__total${total === 9 ? ' wizard__total--ok' : total > 9 ? ' wizard__total--over' : ''}`}>
              Total: {total} / 9
            </div>

            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={goBack}>Back</button>
              <button className="wizard__btn wizard__btn--primary" disabled={!step2Valid} onClick={goNext}>
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 3: World Truths */}
        {step === 3 && (
          <div className="wizard__step wizard__step--truths">
            <h2 className="wizard__step-title">World Truths</h2>
            <p className="wizard__hint">Choose one truth for each category to shape your world.</p>

            <button className="wizard__btn wizard__btn--secondary" onClick={randomizeTruths}>
              Randomize
            </button>

            <div className="wizard__truths">
              {TRUTH_CATEGORIES.map(cat => (
                <div key={cat.id} className="wizard__truth-category">
                  <div className="wizard__truth-category-name">{cat.name}</div>
                  {cat.options.map((opt, i) => (
                    <label key={i} className={`wizard__truth-option${selectedTruths[cat.id] === i ? ' wizard__truth-option--selected' : ''}`}>
                      <input
                        type="radio"
                        name={cat.id}
                        checked={selectedTruths[cat.id] === i}
                        onChange={() => setSelectedTruths(prev => ({ ...prev, [cat.id]: i }))}
                      />
                      <div>
                        <div className="wizard__truth-label">{opt.label}</div>
                        <div className="wizard__truth-desc">{opt.description}</div>
                      </div>
                    </label>
                  ))}
                  <label className={`wizard__truth-option${selectedTruths[cat.id] === 'custom' ? ' wizard__truth-option--selected' : ''}`}>
                    <input
                      type="radio"
                      name={cat.id}
                      checked={selectedTruths[cat.id] === 'custom'}
                      onChange={() => setSelectedTruths(prev => ({ ...prev, [cat.id]: 'custom' }))}
                    />
                    <div className="wizard__truth-custom-wrap">
                      <div className="wizard__truth-label">Custom</div>
                      {selectedTruths[cat.id] === 'custom' && (
                        <textarea
                          className="wizard__truth-custom-input"
                          placeholder="Describe your own truth for this category..."
                          value={customTruthTexts[cat.id] ?? ''}
                          onChange={e => setCustomTruthTexts(prev => ({ ...prev, [cat.id]: e.target.value }))}
                          onClick={e => e.stopPropagation()}
                          rows={3}
                          autoFocus
                        />
                      )}
                    </div>
                  </label>
                </div>
              ))}
            </div>

            <div className="wizard__actions wizard__actions--sticky">
              <button className="wizard__btn wizard__btn--ghost" onClick={goBack}>Back</button>
              <button className="wizard__btn wizard__btn--primary" disabled={!step3Valid} onClick={goNext}>
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Bonds & Vows */}
        {step === 4 && (
          <div className="wizard__step">
            <h2 className="wizard__step-title">Bonds & Vows</h2>
            <p className="wizard__hint">Create up to 3 background bonds — connections to home, friends, family, or other loyalties. Then swear a starting vow if you wish.</p>

            <div className="wizard__bonds">
              <div className="wizard__label">Background Bonds</div>
              {bonds.map((b, i) => (
                <input
                  key={i}
                  className="wizard__input"
                  value={b}
                  onChange={e => setBonds(prev => prev.map((v, j) => j === i ? e.target.value : v))}
                  placeholder={
                    i === 0 ? 'e.g. The people of Ravenridge'
                    : i === 1 ? 'e.g. My sister, Thara'
                    : 'e.g. The warden Korin'
                  }
                />
              ))}
            </div>

            <label className="wizard__label">
              Starting Vow <span style={{ textTransform: 'none', letterSpacing: 0 }}>(optional)</span>
              <textarea
                className="wizard__textarea"
                value={startingVow}
                onChange={e => setStartingVow(e.target.value)}
                placeholder="I will find the ones who murdered my clan and make them answer for it..."
                rows={3}
              />
            </label>

            {(() => {
              const quests = TRUTH_CATEGORIES.flatMap(cat => {
                const sel = selectedTruths[cat.id];
                if (sel === undefined || sel === 'custom') return [];
                const opt = cat.options[sel as number];
                return opt?.questStarter ? [{ category: cat.name, text: opt.questStarter }] : [];
              });
              if (quests.length === 0) return null;
              const selectedQuest = quests.find(q => q.text === startingVow)?.text ?? '';
              return (
                <label className="wizard__label">
                  Use a quest starter from your truths
                  <select
                    className="wizard__select"
                    value={selectedQuest}
                    onChange={e => setStartingVow(e.target.value)}
                  >
                    <option value=""></option>
                    {quests.map(q => (
                      <option key={q.category} value={q.text}>{q.category}</option>
                    ))}
                  </select>
                </label>
              );
            })()}

            {startingVow.trim() && (
              <label className="wizard__label">
                Rank
                <select
                  className="wizard__select"
                  value={startingVowRank}
                  onChange={e => setStartingVowRank(e.target.value)}
                >
                  {isChronicle && <>
                    <option value="troublesome">Troublesome</option>
                    <option value="dangerous">Dangerous</option>
                    <option value="formidable">Formidable</option>
                  </>}
                  <option value="extreme">Extreme</option>
                  <option value="epic">Epic</option>
                </select>
              </label>
            )}

            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={goBack}>Back</button>
              <button className="wizard__btn wizard__btn--primary" onClick={goNext}>
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Map */}
        {step === 5 && (
          <div className="wizard__step">
            <h2 className="wizard__step-title">Your World</h2>
            <p className="wizard__hint">Place locations on the map and click a location orb to set your starting point. You can also upload your own map image using the upload button in the toolbar.</p>

            <WizardMap
              labels={mapLabels}
              startingLabelId={startingLabelId}
              onLabelsChange={setMapLabels}
              onStartingLabelChange={setStartingLabelId}
            />

            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={goBack}>Back</button>
              <button className="wizard__btn wizard__btn--primary" disabled={!startingLabelId} onClick={goNext}>
                Next
              </button>
            </div>
          </div>
        )}

        {/* Step 6: Review */}
        {step === 6 && (
          <div className="wizard__step">
            <h2 className="wizard__step-title">Ready to Begin</h2>

            <div className="wizard__review">
              <div className="wizard__review-row">
                <span className="wizard__review-label">Campaign</span>
                <span className="wizard__review-value">{campaignName}</span>
              </div>
              <div className="wizard__review-row">
                <span className="wizard__review-label">Character</span>
                <span className="wizard__review-value">{characterName}</span>
              </div>
              <div className="wizard__review-row">
                <span className="wizard__review-label">Stats</span>
                <span className="wizard__review-value">
                  {STAT_NAMES.map(k => `${k.charAt(0).toUpperCase() + k.slice(1)} ${stats[k]}`).join(' · ')}
                </span>
              </div>
              <div className="wizard__review-row">
                <span className="wizard__review-label">World Truths</span>
                <span className="wizard__review-value">{isChronicle ? 'From chronicle' : `${Object.keys(selectedTruths).length} / ${TRUTH_CATEGORIES.length} selected`}</span>
              </div>
              <div className="wizard__review-row">
                <span className="wizard__review-label">Delve</span>
                <span className="wizard__review-value">{includeDelve ? 'Enabled' : 'Disabled'}</span>
              </div>
              {selectedAssets.length > 0 && (
                <div className="wizard__review-row">
                  <span className="wizard__review-label">Assets</span>
                  <span className="wizard__review-value">{selectedAssets.join(', ')}</span>
                </div>
              )}
              {bonds.some(b => b.trim()) && (
                <div className="wizard__review-row">
                  <span className="wizard__review-label">Bonds</span>
                  <span className="wizard__review-value">{bonds.filter(b => b.trim()).join(', ')}</span>
                </div>
              )}
              {startingVow.trim() && (
                <div className="wizard__review-row">
                  <span className="wizard__review-label">Starting Vow</span>
                  <span className="wizard__review-value">{startingVow.trim()} ({startingVowRank})</span>
                </div>
              )}
              {startingLabelId && mapLabels.find(l => l.id === startingLabelId) && (
                <div className="wizard__review-row">
                  <span className="wizard__review-label">Starting Location</span>
                  <span className="wizard__review-value">{mapLabels.find(l => l.id === startingLabelId)!.text}</span>
                </div>
              )}
              <div className="wizard__review-row">
                <span className="wizard__review-label">Map Locations</span>
                <span className="wizard__review-value">{mapLabels.length} placed</span>
              </div>
            </div>

            {error && <div className="wizard__error">{error}</div>}

            <div className="wizard__actions">
              <button className="wizard__btn wizard__btn--ghost" onClick={goBack}>Back</button>
              <button
                className="wizard__btn wizard__btn--primary"
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Creating...' : 'Begin Your Journey'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
