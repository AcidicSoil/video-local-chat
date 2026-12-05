# Local Vision Chat

Next.js, Vercel AI SDK, Tailwind CSS, ui-sdk, and the Avara AI Chat liquid-glass component. Run locally in WSL with `pnpm dev` (http://127.0.0.1:6606). Existing `crv-local` and `cvv-local` commands and their YAML model settings are reused. Uploaded files and reports stay in `.data/`; there is no cloud model or external upload service.

Drop separate files or enable grouping for a consecutive numbered segment sequence. Select CRV, CVV, or both in the composer. Screenshots use the CRV local vision runtime. Follow-ups with no new attachments analyze the latest attached media again. Reports arrive as each job completes; progress is streamed independently. This is a local-only server, not suitable for a public Vercel deployment.

`pnpm test`, `pnpm typecheck`, `pnpm build`.
