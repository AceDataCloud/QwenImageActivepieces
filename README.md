# Qwen Image for Activepieces

Create a single square image from a text prompt with Qwen Image 3.0 or 3.0 Pro and pass the final image to later steps. [Public API](https://docs.acedata.cloud/openapi/qwen-image.json)

## Quick start

1. Install `@acedatacloud/piece-qwen-image` in Activepieces CE 0.94.0 or later.
2. Add **Submit Qwen Image** and configure your Ace Data Cloud application key. Enter a text prompt, choose a model, and confirm the billable generation. Leave step retries off for this create operation. [Applications](https://platform.acedata.cloud/console/applications?utm_source=activepieces&utm_medium=referral&utm_campaign=evergreen)
3. Map the returned `taskId` into **Get Qwen Image task** using the same application key. The lookup returns the current state and an HTTPS `imageUrl` after success. Check application history after a submission timeout before sending another create request.

The manual quickstart shows the original task ID mapping. It starts with an empty connection and billing confirmation disabled. [Quickstart](examples/qwen-image-quickstart.json)

## Development

Use Node.js 24. Run `npm ci`, `npm test`, and `npm pack --dry-run`. The tests use fixtures. [MIT license](LICENSE)
