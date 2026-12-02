import { createAction, Property } from '@activepieces/pieces-framework';
import { aceAuth } from '../auth';
import { models, submitImage } from '../client';

export const submitImageAction = createAction({
  name: 'submit_image',
  displayName: 'Submit Qwen Image',
  description: 'Submit one confirmed 1024 × 1024 image from text and return its original task ID.',
  auth: aceAuth,
  props: {
    prompt: Property.LongText({ displayName: 'Image prompt', required: true }),
    model: Property.StaticDropdown({
      displayName: 'Model',
      required: false,
      options: { options: models }
    }),
    confirmed: Property.Checkbox({
      displayName: 'Confirm billable generation',
      description: 'Confirm before submitting a new task.',
      required: false
    })
  },
  async run({ auth, propsValue }) {
    return submitImage(propsValue, auth.secret_text);
  }
});
