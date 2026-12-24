// Đã đối chiếu tài liệu chính thức và thử gọi từ trình duyệt ngày 2026-12-24.
// Không có Anthropic, NVIDIA, Cerebras: API của họ không trả header CORS mà app này cần.
export const PROVIDERS = [
  { id: 'openai', name: 'OpenAI', endpoint: 'https://api.openai.com/v1' },
  { id: 'gemini', name: 'Google Gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { id: 'openrouter', name: 'OpenRouter', endpoint: 'https://openrouter.ai/api/v1' },
  { id: 'groq', name: 'Groq', endpoint: 'https://api.groq.com/openai/v1' },
  { id: 'deepseek', name: 'DeepSeek', endpoint: 'https://api.deepseek.com' },
  { id: 'mistral', name: 'Mistral', endpoint: 'https://api.mistral.ai/v1' },
  { id: 'xai', name: 'xAI Grok', endpoint: 'https://api.grok.com/v1' },
  { id: 'custom', name: 'Khác (tự nhập địa chỉ)', endpoint: '' },
];
export const providerById = id => PROVIDERS.find(p => p.id === id);
export const providerForEndpoint = endpoint => PROVIDERS.find(p => p.endpoint === endpoint) || providerById('custom');
