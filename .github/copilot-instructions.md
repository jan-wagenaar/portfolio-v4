# Repository privacy and implementation rules

- Treat this repository as private and keep its visibility unchanged. Do not configure or enable a deployment.
- Use `@janwagenaar-ah` for project access and `@jan-wagenaar` as the Git commit author. Do not work around denied project access by switching identities; ask the owner to grant access.
- Use only content the owner has approved for this repository. Do not copy private prototype assets, source code or personal details without that approval. Never commit secrets, credentials, or confidential company information. Demand-map notes are excluded, except the project description shown in the prototype, which the owner approved.
- Before staging changes, review source, assets, generated artifacts, screenshots, recordings, and test output for sensitive material. Keep uncertain material out of commits until the owner confirms it is safe.
- Do not add credentials, tokens, private keys, `.env` files, or secret values to source, logs, screenshots, or documentation.
- Use `pnpm` for package management and project scripts. Do not add or invoke ESBuild directly.
- Preserve the existing privacy-reviewed `prototype-assets-pilot` research and its benchmark fixtures; do not use them as a source of private prototype content.
- Keep essential content available without JavaScript and respect reduced-motion preferences.
- For CSS, Astro components and TypeScript modules, follow the code and styling conventions in `README.md`.
