import { createAction, Property } from '@activepieces/pieces-framework';
import { aceAuth } from '../auth';
import { models, submitImage } from '../client';

export const submitImageAction = createAction({
  name: 'submit_image',
  displayName: 'Submit Qwen Image',
  description: 'Submit a confirmed text or reference-image task and return its original task ID.',
  auth: aceAuth,
  props: {
    prompt: Property.LongText({ displayName: 'Image prompt', required: true }),
    model: Property.StaticDropdown({
      displayName: 'Model',
      required: false,
      options: { options: models }
    }),
    referenceImages: Property.LongText({
      displayName: 'Reference image URLs', required: false,
      description: 'Optional 1–3 public HTTPS URLs, one per line or a JSON array. Use only material you can edit.'
    }),
    outputSize: Property.ShortText({
      displayName: 'Output size', required: false,
      description: 'WIDTH*HEIGHT, such as 1536*1024. Defaults to 1024*1024; check the supported area and aspect ratio.'
    }),
    imageCount: Property.Number({
      displayName: 'Image count', required: false,
      description: '1–6; defaults to 1. The number of outputs can affect the cost.'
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
