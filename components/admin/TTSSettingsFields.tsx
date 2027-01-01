import {
  type AdminTtsOptions,
  type TTSProvider,
  TTS_PROVIDERS,
  getDefaultVoiceForTtsSelection,
  getVoicesForTtsSelection,
} from '@/lib/admin-tts-options';

interface TTSSettingsFieldsProps {
  value: AdminTtsOptions;
  onChange: (value: AdminTtsOptions) => void;
  variant?: 'form' | 'modal' | 'compact';
  className?: string;
}

const variantClasses = {
  form: {
    grid: 'grid grid-cols-1 md:grid-cols-2 gap-6',
    field: 'space-y-2',
    label: 'text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk ml-1',
    input: 'w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all text-editorial-ink dark:text-editorial-darkInk',
    checkbox: 'flex items-center gap-3 px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-lg text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk',
  },
  modal: {
    grid: 'grid grid-cols-1 sm:grid-cols-2 gap-4',
    field: 'space-y-1.5',
    label: 'text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted',
    input: 'w-full rounded-lg border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh px-3 py-2 text-sm text-editorial-ink dark:text-editorial-darkInk focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none',
    checkbox: 'flex items-center gap-3 rounded-lg border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh px-3 py-2 text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted',
  },
  compact: {
    grid: 'grid grid-cols-1 md:grid-cols-2 gap-4',
    field: 'space-y-2',
    label: 'text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1',
    input: 'w-full px-4 py-2.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none text-sm text-editorial-ink dark:text-editorial-darkInk',
    checkbox: 'flex items-center gap-3 px-4 py-2.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-lg text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted',
  },
};

function parseNumberInput(value: string, fallback: number) {
  const next = parseFloat(value);
  return Number.isFinite(next) ? next : fallback;
}

export default function TTSSettingsFields({
  value,
  onChange,
  variant = 'form',
  className = '',
}: TTSSettingsFieldsProps) {
  const classes = variantClasses[variant];

  const update = (updates: Partial<AdminTtsOptions>) => {
    onChange({ ...value, ...updates });
  };

  const handleProviderChange = (provider: TTSProvider) => {
    const model = TTS_PROVIDERS[provider].models[0].id;
    onChange({
      ...value,
      provider,
      model,
      voice: getDefaultVoiceForTtsSelection(provider, model),
    });
  };

  const handleModelChange = (model: string) => {
    onChange({
      ...value,
      model,
      voice: getDefaultVoiceForTtsSelection(value.provider, model),
    });
  };

  const selectClassName = `${classes.input} appearance-none cursor-pointer`;

  return (
    <div className={`${classes.grid} ${className}`.trim()}>
      <div className={classes.field}>
        <label className={classes.label}>API 제공자</label>
        <select
          value={value.provider}
          onChange={(e) => handleProviderChange(e.target.value as TTSProvider)}
          className={selectClassName}
        >
          <option value="google">Google Cloud TTS</option>
          <option value="elevenlabs">ElevenLabs</option>
        </select>
      </div>

      <div className={classes.field}>
        <label className={classes.label}>모델</label>
        <select
          value={value.model}
          onChange={(e) => handleModelChange(e.target.value)}
          className={selectClassName}
        >
          {TTS_PROVIDERS[value.provider].models.map(model => (
            <option key={model.id} value={model.id}>{model.name}</option>
          ))}
        </select>
      </div>

      <div className={classes.field}>
        <label className={classes.label}>목소리</label>
        <select
          value={value.voice}
          onChange={(e) => update({ voice: e.target.value })}
          className={selectClassName}
        >
          {getVoicesForTtsSelection(value.provider, value.model).map(voice => (
            <option key={voice.id} value={voice.id}>{voice.name}</option>
          ))}
        </select>
      </div>

      <div className={classes.field}>
        <label className={classes.label}>재생 속도 <span className="font-medium text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70">(추천 0.9)</span></label>
        <input
          type="number"
          min="0.7"
          max="1.2"
          step="0.1"
          value={value.speed}
          onChange={(e) => update({ speed: parseNumberInput(e.target.value, 0.9) })}
          className={classes.input}
        />
      </div>

      {value.provider === 'elevenlabs' && (
        <>
          <div className={classes.field}>
            <label className={classes.label}>안정성 <span className="font-medium text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70">(추천 0.5)</span></label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.05"
              value={value.stability}
              onChange={(e) => update({ stability: parseNumberInput(e.target.value, 0) })}
              className={classes.input}
            />
          </div>

          <div className={classes.field}>
            <label className={classes.label}>유사도 <span className="font-medium text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70">(추천 0.75)</span></label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.05"
              value={value.similarityBoost}
              onChange={(e) => update({ similarityBoost: parseNumberInput(e.target.value, 0) })}
              className={classes.input}
            />
          </div>

          <div className={classes.field}>
            <label className={classes.label}>스타일 <span className="font-medium text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70">(추천 0)</span></label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.05"
              value={value.style}
              onChange={(e) => update({ style: parseNumberInput(e.target.value, 0) })}
              className={classes.input}
            />
          </div>

          <label className={classes.checkbox}>
            <input
              type="checkbox"
              checked={value.useSpeakerBoost}
              onChange={(e) => update({ useSpeakerBoost: e.target.checked })}
              className="w-4 h-4"
            />
            스피커 부스트
          </label>
        </>
      )}
    </div>
  );
}
