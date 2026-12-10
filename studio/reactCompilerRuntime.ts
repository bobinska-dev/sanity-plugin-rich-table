// Dev-only ESM stand-in for `react/compiler-runtime` (see sanity.cli.ts).
//
// Sanity Studio 7 runs `sanity dev` on Vite 8, whose dependency pre-bundler turns
// React's CommonJS `react/compiler-runtime` into a module with only a default
// export. React-Compiler-compiled deps import the named `c` from it, so the Studio
// crashed on load ("does not provide an export named 'c'"). React 19 exposes the
// same guard-free `c` on `React.__COMPILER_RUNTIME`, so re-export it as a real
// named export. `__COMPILER_RUNTIME` is a private React export: if a React upgrade
// renames it, this dev-only shim (not the plugin) needs updating.
import React from 'react'

const runtime = (React as unknown as {__COMPILER_RUNTIME: {c: (size: number) => unknown[]}})
  .__COMPILER_RUNTIME

export const c = (size: number): unknown[] => runtime.c(size)
