// Types for image imports such as `import icon from './icon.png'`. Next.js also writes this line
// into next-env.d.ts, but that file is generated and not committed, so a fresh checkout (CI)
// would lint and typecheck image imports as unknown without it.
/// <reference types="next/image-types/global" />
