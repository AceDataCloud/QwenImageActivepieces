import { createAction, Property } from '@activepieces/pieces-framework';
import { aceAuth } from '../auth';
import { retrieveTask } from '../client';

export const getQwenImageTask = createAction({
  name: 'get_qwen_image_task',
  displayName: 'Get Qwen Image task',
  description: 'Retrieve status and the completed HTTPS image by its original Qwen Image task ID.',
  auth: aceAuth,
  props: {
    taskId: Property.ShortText({ displayName: 'Original Qwen Image task ID', required: true })
  },
  async run({ auth, propsValue }) {
    return retrieveTask(propsValue.taskId, auth.secret_text);
  }
});
