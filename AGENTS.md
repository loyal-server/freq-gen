# Working on this app

It is built with loyal-server. Run `loyal-server check` after changes, and
`loyal-server test`.

- `endpoints/` holds the server's code, one endpoint in a file. It has no Node
  APIs and no browser.
- `shared/` is used by both sides. Keep it free of browser and server APIs.
- `client/` is the page, in TypeScript with Preact, which is built in. Get data
  with `call` from `loyal-server/client`, not with `fetch`.
- Do not add a way for the server or an agent to start sound or set the volume.
- Do not write that a frequency heals, treats or improves anything.
- Do not make anything on screen flash faster than twice a second.
- Give every control a label, and use `button` for what is pressed.
