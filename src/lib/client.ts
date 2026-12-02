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
const completed = new Set(['succeeded', 'success', 'complete', 'completed', 'finished']);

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
  if (typeof value !== 'string' || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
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
  // Only the confirmed single-image parameters reach the public endpoint.
  const body = await post(
    'images',
    { model, prompt, size: '1024*1024', n: 1, watermark: false, async: true },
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
    imageUrl: null as string | null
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
  if (task.finished_at === null || pending.has(innerState)) return { ...output, status: 'pending' };
  // Current worker responses can omit status; a recorded finish and the image are both required.
  const finished =
    typeof task.finished_at === 'number' &&
    Number.isFinite(task.finished_at) &&
    task.finished_at > 0;
  if (!finished && !completed.has(outerState) && !completed.has(innerState))
    return { ...output, status: 'pending' };
  const data = response?.data;
  const candidates = [response?.image_url, object(data)?.image_url];
  if (Array.isArray(data)) {
    for (const item of data) {
      const image = object(item);
      candidates.push(image?.image_url, image?.url);
    }
  }
  const imageUrl = candidates.find(isHttpsUrl);
  if (!imageUrl) throw new Error('The completed Qwen Image task has no usable HTTPS image.');
  return { ...output, status: 'succeeded', imageUrl };
}
