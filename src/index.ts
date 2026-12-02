import { createPiece } from '@activepieces/pieces-framework';
import { aceAuth } from './lib/auth';
import { submitImageAction } from './lib/actions/submit-image';
import { getQwenImageTask } from './lib/actions/get-task';

export const qwenImage = createPiece({
  displayName: 'Qwen Image',
  description:
    'Create a Qwen image from text and retrieve its original task through Ace Data Cloud.',
  logoUrl:
    'https://raw.githubusercontent.com/AceDataCloud/QwenImageDify/17122668ded260cd2ad193bc8841277d8e1554f2/_assets/icon.png',
  authors: ['Ace Data Cloud'],
  minimumSupportedRelease: '0.94.0',
  auth: aceAuth,
  actions: [submitImageAction, getQwenImageTask],
  triggers: []
});
