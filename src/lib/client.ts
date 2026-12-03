import { httpClient } from './secure-http';

const endpoint = 'https://api.acedata.cloud/qwen-image';
export const models = [
  { label: 'Qwen Image 3.0', value: 'qwen-image-3.0' },
  { label: 'Qwen Image 3.0 Pro', value: 'qwen-image-3.0-pro' }
];
const pending = new Set([
  'pending',
  'queued',
  'processing',
  'running',
  'in_progress',
  'submitted',
  'accepted',
  'waiting'
]);
const failed = new Set(['failed', 'failure', 'error', 'cancelled', 'canceled', 'rejected']);

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function responseObject(value: unknown) {
  if (typeof value !== 'string') return object(value);
  try {
    return object(JSON.parse(value));
  } catch {
    return undefined;
  }
}

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || /[\s\x00-\x1f\x7f\\]/.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}

function referenceImages(value: unknown): string[] | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  let items: unknown;
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === 'string') {
    const input = value.trim();
    if (!input) return undefined;
    if (input.startsWith('[')) {
      try { items = JSON.parse(input); } catch { throw new Error('Enter reference images as URLs or a JSON array.'); }
    } else {
      items = input.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    }
  } else {
    throw new Error('Enter 1–3 reference image URLs.');
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 3 || !items.every(isHttpsUrl)) {
    throw new Error('Enter 1–3 public HTTPS reference image URLs without credentials.');
  }
  return items;
}

function outputSize(value: unknown): string {
  const size = value === undefined || value === null || value === '' ? '1024*1024' : text(value).trim();
  if (!/^\d+\*\d+$/.test(size)) throw new Error('Enter size as WIDTH*HEIGHT.');
  const [width, height] = size.split('*').map(Number);
  const area = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 ||
      area < 512 * 512 || area > 2048 * 2048 || width / height < 1 / 8 || width / height > 8) {
    throw new Error('Choose a size within the supported pixel area and aspect ratio.');
  }
  return size;
}

async function post(path: 'images' | 'tasks', body: Record<string, unknown>, apiKey: string) {
  const key = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!key || /^Bearer\s/i.test(key))
    throw new Error('Enter the application API key without the Bearer prefix.');
  const response = await httpClient.sendRequest<unknown>({
    method: 'POST',
    url: `${endpoint}/${path}`,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body
  });
  return object(response.body);
}

export async function submitImage(input: Record<string, unknown>, apiKey: string) {
  const prompt = text(input.prompt).trim();
  const model = input.model ?? models[0].value;
  if (!prompt || prompt.length > 18000)
    throw new Error('Enter an image prompt of up to 18000 characters.');
  if (!models.some((option) => option.value === model))
    throw new Error('Choose Qwen Image 3.0 or 3.0 Pro.');
  if (input.confirmed !== true)
    throw new Error('Confirm the billable generation before submitting a Qwen Image task.');
  const size = outputSize(input.outputSize);
  const count = input.imageCount ?? 1;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > 6)
    throw new Error('Choose an image count from 1 to 6.');
  const references = referenceImages(input.referenceImages);
  const body = await post(
    'images',
    { model, prompt, size, n: count, watermark: false, async: true,
      ...(references ? { image_urls: references } : {}) },
    apiKey
  );
  const taskId = text(body?.task_id);
  if (
    !taskId ||
    taskId.trim() !== taskId ||
    taskId.length > 128 ||
    body?.success === false ||
    body?.error
  ) {
    throw new Error(
      'Qwen Image did not return a usable original task ID. Check application history before trying again.'
    );
  }
  return { taskId, traceId: text(body?.trace_id) };
}

export async function retrieveTask(taskIdValue: unknown, apiKey: string) {
  const taskId = text(taskIdValue).trim();
  if (!taskId || taskId.length > 128) throw new Error('Enter the original Qwen Image task ID.');
  const task = await post('tasks', { action: 'retrieve', id: taskId }, apiKey);
  if (!task || (text(task.id) || text(task.task_id)) !== taskId)
    throw new Error('Qwen Image did not return the requested original task ID.');
  const response = 'response' in task ? responseObject(task.response) : task;
  const responseId = text(response?.task_id);
  if (responseId && responseId !== taskId)
    throw new Error('Qwen Image returned a different task ID.');
  const outerState = (text(task.status) || text(task.state)).toLowerCase();
  const innerState = (text(response?.status) || text(response?.state)).toLowerCase();
  const output = {
    taskId,
    traceId: text(task.trace_id) || text(response?.trace_id),
    imageUrl: null as string | null,
    imageUrls: [] as string[]
  };
  if (pending.has(outerState)) return { ...output, status: 'pending' };
  if (
    failed.has(outerState) ||
    failed.has(innerState) ||
    task.success === false ||
    response?.success === false ||
    task.error ||
    response?.error
  ) {
    return { ...output, status: 'failed' };
  }
  if (task.finished_at === null || task.finished_at === undefined || pending.has(innerState))
    return { ...output, status: 'pending' };
  if (typeof task.finished_at !== 'number' || !Number.isFinite(task.finished_at) || task.finished_at <= 0)
    throw new Error('The task returned an invalid completion time.');
  const data = response?.data;
  const candidates = Array.isArray(data) && data.length
    ? data.map((item) => object(item)?.image_url ?? object(item)?.url)
    : [response?.image_url ?? object(data)?.image_url];
  if (!candidates.length || !candidates.every(isHttpsUrl))
    throw new Error('The completed Qwen Image task has no usable HTTPS image.');
  return { ...output, status: 'succeeded', imageUrl: candidates[0], imageUrls: candidates };
}
