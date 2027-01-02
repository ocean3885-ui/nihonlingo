export type TTSProvider = 'google' | 'elevenlabs';

export interface TTSOption {
  id: string;
  name: string;
}

export interface TTSVoiceOption extends TTSOption {
  supportedModels: string[];
  gender?: 'female' | 'male';
}

export interface AdminTtsOptions {
  provider: TTSProvider;
  model: string;
  voice: string;
  speed: number;
  stability: number;
  similarityBoost: number;
  style: number;
  useSpeakerBoost: boolean;
}

const ELEVENLABS_MODELS: TTSOption[] = [
  { id: 'eleven_multilingual_v2', name: 'Multilingual v2' },
  { id: 'eleven_turbo_v2_5', name: 'Turbo v2.5' },
  { id: 'eleven_flash_v2_5', name: 'Flash v2.5' },
  { id: 'eleven_multilingual_v1', name: 'Multilingual v1' },
  { id: 'eleven_monolingual_v1', name: 'Monolingual v1' },
];

const ELEVENLABS_MODEL_IDS = ELEVENLABS_MODELS.map(model => model.id);

export const TTS_PROVIDERS: Record<TTSProvider, { name: string; models: TTSOption[]; voices: TTSVoiceOption[] }> = {
  google: {
    name: 'Google Cloud TTS',
    models: [
      { id: 'neural2', name: 'Neural2' },
      { id: 'wavenet', name: 'WaveNet' },
      { id: 'standard', name: 'Standard' },
    ],
    voices: [
      { id: 'ja-JP-Neural2-B', name: '*Neural2 B - 여성', supportedModels: ['neural2'], gender: 'female' },
      { id: 'ja-JP-Neural2-C', name: '*Neural2 C - 남성', supportedModels: ['neural2'], gender: 'male' },
      { id: 'ja-JP-Neural2-D', name: 'Neural2 D - 남성', supportedModels: ['neural2'], gender: 'male' },
      { id: 'ja-JP-Wavenet-A', name: 'Wavenet A - 여성', supportedModels: ['wavenet'], gender: 'female' },
      { id: 'ja-JP-Wavenet-B', name: 'Wavenet B - 여성', supportedModels: ['wavenet'], gender: 'female' },
      { id: 'ja-JP-Wavenet-C', name: 'Wavenet C - 남성', supportedModels: ['wavenet'], gender: 'male' },
      { id: 'ja-JP-Wavenet-D', name: 'Wavenet D - 남성', supportedModels: ['wavenet'], gender: 'male' },
      { id: 'ja-JP-Standard-A', name: '*Standard A - 여성', supportedModels: ['standard'], gender: 'female' },
      { id: 'ja-JP-Standard-B', name: 'Standard B - 여성', supportedModels: ['standard'], gender: 'female' },
      { id: 'ja-JP-Standard-C', name: 'Standard C - 남성', supportedModels: ['standard'], gender: 'male' },
      { id: 'ja-JP-Standard-D', name: 'Standard D - 남성', supportedModels: ['standard'], gender: 'male' },
    ],
  },
  elevenlabs: {
    name: 'ElevenLabs',
    models: ELEVENLABS_MODELS,
    voices: [
      { id: '2Lb1en5ujrODDIqmp7F3', name: '*Jhenny - 여성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'female' },
      { id: 'jw1XYij1FCiI9FENSxIf', name: '*Martina - 여성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'female' },
      { id: 'KHCvMklQZZo0O30ERnVn', name: 'Sara Martin - 여성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'female' },
      { id: 'dq5fzy66iCKSIQWm5YMU', name: '*Cadalso - 남성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'male' },
      { id: 'eEyWolF7iBpMA65GbtAm', name: 'Marcos - 남성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'male' },
      { id: 'tomkxGQGz4b1kE0EM722', name: 'Mario - 남성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'male' },
      { id: 'YExhVa4bZONzeingloMX', name: 'Juan Carlos - 남성', supportedModels: ELEVENLABS_MODEL_IDS, gender: 'male' },
    ],
  },
};

export const defaultAdminTtsOptions: AdminTtsOptions = {
  provider: 'google',
  model: 'neural2',
  voice: 'ja-JP-Neural2-B',
  speed: 0.9,
  stability: 0.5,
  similarityBoost: 0.75,
  style: 0,
  useSpeakerBoost: true,
};

export function getVoicesForTtsSelection(provider: TTSProvider, model: string) {
  return TTS_PROVIDERS[provider].voices.filter(voice => voice.supportedModels.includes(model));
}

export function getDefaultVoiceForTtsSelection(provider: TTSProvider, model: string) {
  return getVoicesForTtsSelection(provider, model)[0]?.id || '';
}

export function getVoiceForSpeakerGender(
  provider: TTSProvider,
  model: string,
  gender?: 'female' | 'male' | null,
  excludedVoiceIds?: Set<string>
): string {
  const voices = getVoicesForTtsSelection(provider, model);
  if (voices.length === 0) return '';

  const genderMatches = gender
    ? voices.filter((voice) => voice.gender === gender)
    : voices;

  if (excludedVoiceIds && excludedVoiceIds.size > 0) {
    const unusedMatch = genderMatches.find((voice) => !excludedVoiceIds.has(voice.id));
    if (unusedMatch) return unusedMatch.id;
  }

  return genderMatches[0]?.id || voices[0]?.id || '';
}

export function normalizeTtsSelection(providerValue: unknown, modelValue?: string | null, voiceValue?: string | null) {
  const provider: TTSProvider = providerValue === 'elevenlabs' ? 'elevenlabs' : 'google';
  const models = TTS_PROVIDERS[provider].models;
  const model = models.some(option => option.id === modelValue) ? modelValue! : models[0].id;
  const voices = getVoicesForTtsSelection(provider, model);
  const voice = voices.some(option => option.id === voiceValue) ? voiceValue! : (voices[0]?.id || '');

  return { provider, model, voice };
}
