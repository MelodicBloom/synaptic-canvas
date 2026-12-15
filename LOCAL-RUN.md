# SynapticCanvas

Local-first browser visual studio: nine WebGL2 systems, GLSL Sandbox, local audio, persistent presets and trusted-room collaboration.

## Run
Use Node 24.19+ (<25) and npm. Run `npm ci`, then `npm run build && npm start`. Open http://127.0.0.1:3001. For development, `npm run dev` runs the frontend and API. Chromium is installed separately via `npm run browser:install`.

## Verify
Run `npm test`, `npm run build` and `SYNAPTIC_TEST_SOFTWARE_GPU=1 npm run test:e2e:built`. Software rendering checks do not establish physical GPU speed or mic support.

## Boundaries
This app is for local or trusted use, not public hosting. The preset API has no accounts or public authorization; invitations are capabilities. Keep the default loopback bind. No live data or private design sources are included. The source is a recovered local-first build; publishing or deploying it is a separate decision.
