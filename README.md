# Qwen Image for Activepieces

Create or edit Qwen Image 3.0 or 3.0 Pro images and pass the finished results to later steps. [Public API](https://docs.acedata.cloud/openapi/qwen-image.json)

## Quick start

1. Install `@acedatacloud/piece-qwen-image` in Activepieces CE 0.94.0 or later.
2. Add **Submit Qwen Image** and configure your Ace Data Cloud application key. Enter a prompt, choose a model, and confirm the billable generation. Optionally add 1–3 public HTTPS reference images for editing, a `WIDTH*HEIGHT` size and 1–6 outputs. Leave step retries off for this create operation. [Applications](https://platform.acedata.cloud/console/applications?utm_source=activepieces&utm_medium=referral&utm_campaign=evergreen)
3. Map the returned `taskId` into **Get Qwen Image task** using the same application key. The lookup stays pending until the task has a completion time, then returns the first HTTPS `imageUrl` and all `imageUrls`. Check application history after a submission timeout before sending another create request.

Size must have an area between 512×512 and 2048×2048 pixels and an aspect ratio between 1:8 and 8:1. The default remains one 1024×1024 image. Model, reference images, size and output count can affect the charge; use only reference material you are authorized to edit.

The manual quickstart shows the original task ID mapping. It starts with an empty connection and billing confirmation disabled. [Quickstart](examples/qwen-image-quickstart.json)

## Development

Use Node.js 24. Run `npm ci`, `npm test`, and `npm pack --dry-run`. The tests use fixtures. [MIT license](LICENSE)
