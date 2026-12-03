const assert = require('node:assert/strict');
const test = require('node:test');
const { httpClient } = require('../dist/src/lib/secure-http.js');
const { submitImageAction } = require('../dist/src/lib/actions/submit-image.js');
const { getQwenImageTask } = require('../dist/src/lib/actions/get-task.js');
const { cases } = require('../scripts/ce-fixture-cases.json');
const auth = { secret_text: 'fixture-key' };
const actions = { submit_image: submitImageAction, get_qwen_image_task: getQwenImageTask };

for (const fixture of cases) {
  test(fixture.name, async () => {
    const original = httpClient.sendRequest;
    const requests = [];
    httpClient.sendRequest = async (request) => {
      requests.push(request);
      assert.ok(fixture.response);
      if (fixture.response.status >= 400)
        throw new Error(`Ace Data Cloud HTTP ${fixture.response.status}.`);
      return fixture.response;
    };
    try {
      const action = actions[fixture.action];
      const run = action.run({ auth, propsValue: fixture.input });
      if (fixture.error) await assert.rejects(run, new RegExp(fixture.error));
      else assert.deepEqual(await run, fixture.expected);
      assert.equal(requests.length, fixture.request ? 1 : 0);
      if (!fixture.request) return;
      const [request] = requests;
      assert.equal(request.url, `https://api.acedata.cloud${fixture.route}`);
      assert.equal(request.method, 'POST');
      assert.equal(request.headers.Authorization, 'Bearer fixture-key');
      assert.deepEqual(request.body, fixture.request);
    } finally {
      httpClient.sendRequest = original;
    }
  });
}

test('creates one Pro image without accepting raw size, quantity, or reference overrides', async () => {
  const original = httpClient.sendRequest;
  let request;
  httpClient.sendRequest = async (value) => {
    request = value;
    return { status: 200, body: { task_id: 'original-qwen-id' } };
  };
  try {
    await submitImageAction.run({
      auth,
      propsValue: {
        prompt: 'A compass.',
        confirmed: true,
        model: 'qwen-image-3.0-pro',
        n: 6,
        size: '256*256',
        image_urls: ['https://example.com/fixture.png']
      }
    });
    assert.deepEqual(request.body, {
      model: 'qwen-image-3.0-pro',
      prompt: 'A compass.',
      size: '1024*1024',
      n: 1,
      watermark: false,
      async: true
    });
  } finally {
    httpClient.sendRequest = original;
  }
});

test('detects an absent HTTPS image in a finished task', async () => {
  const original = httpClient.sendRequest;
  httpClient.sendRequest = async () => ({
    status: 200,
    body: {
      id: 'public-task-id',
      finished_at: 12345,
      response: { data: [{ image_url: 'http://example.com/image.png' }] }
    }
  });
  try {
    await assert.rejects(
      getQwenImageTask.run({ auth, propsValue: { taskId: 'public-task-id' } }),
      /no usable HTTPS image/
    );
  } finally {
    httpClient.sendRequest = original;
  }
});

test('a successful preview without a completion time remains pending', async () => {
  const original = httpClient.sendRequest;
  httpClient.sendRequest = async () => ({
    status: 200,
    body: {
      id: 'public-task-id',
      response: { success: true, status: 'succeeded', data: [{ image_url: 'https://example.com/preview.png' }] }
    }
  });
  try {
    const result = await getQwenImageTask.run({ auth, propsValue: { taskId: 'public-task-id' } });
    assert.equal(result.status, 'pending');
    assert.equal(result.imageUrl, null);
    assert.deepEqual(result.imageUrls, []);
  } finally {
    httpClient.sendRequest = original;
  }
});

test('accepts three mapped reference URLs and the documented output bounds', async () => {
  const original = httpClient.sendRequest;
  let request;
  httpClient.sendRequest = async (value) => { request = value; return { status: 200, body: { task_id: 'edit-id' } }; };
  try {
    await submitImageAction.run({ auth, propsValue: {
      prompt: 'Edit the subject', confirmed: true, imageCount: 6, outputSize: '2048*2048',
      referenceImages: ['https://example.com/1.png', 'https://example.com/2.png', 'https://example.com/3.png']
    } });
    assert.equal(request.body.n, 6);
    assert.equal(request.body.size, '2048*2048');
    assert.deepEqual(request.body.image_urls, ['https://example.com/1.png', 'https://example.com/2.png', 'https://example.com/3.png']);
  } finally {
    httpClient.sendRequest = original;
  }
});

test('rejects invalid completion time or a partially invalid image list', async () => {
  const original = httpClient.sendRequest;
  const responses = [
    { id: 'public-task-id', finished_at: 'later', response: { data: [{ image_url: 'https://example.com/one.png' }] } },
    { id: 'public-task-id', finished_at: 12345, response: { data: [{ image_url: 'https://example.com/one.png' }, { image_url: 'http://example.com/two.png' }] } }
  ];
  httpClient.sendRequest = async () => ({ status: 200, body: responses.shift() });
  try {
    const context = { auth, propsValue: { taskId: 'public-task-id' } };
    await assert.rejects(getQwenImageTask.run(context), /completion time/);
    await assert.rejects(getQwenImageTask.run(context), /no usable HTTPS image/);
  } finally {
    httpClient.sendRequest = original;
  }
});
