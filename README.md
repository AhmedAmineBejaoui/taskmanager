<!-- portfolio-language-guide -->
# taskmanager

**English** · [Deutsch](#deutsch) · [Français](#français)

Explore the taskmanager source code and existing documentation. · JavaScript

<details>
<summary>Deutsch</summary>

## Deutsch

Quellcode und vorhandene Dokumentation von taskmanager entdecken. · JavaScript

</details>

<details>
<summary>Français</summary>

## Français

Découvrir le code source et la documentation existante de taskmanager. · JavaScript

</details>

---

# Task Manager

A small Express REST API for managing tasks. Tasks are stored in memory and are lost when the server restarts.

## Run locally

Install Node.js and npm, then from the repository root:

```sh
npm ci
npm start
```

Always run `npm ci` first to replace the historical vendored dependencies; do not run the checked-in `node_modules` copy. The lockfile is the supported dependency source and is audited in CI.

The API listens only on IPv4 loopback (`127.0.0.1:5000`). Local CLI requests work without an Origin header; browser requests must be same-origin with the local Host. Separate-origin frontends are intentionally not supported by default.

## API

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/tasks` | List tasks |
| POST | `/tasks` | Create a task (201) |
| PUT | `/tasks/:id` | Update a task (404 if missing) |
| DELETE | `/tasks/:id` | Delete a task (204, or 404 if missing) |

Example local request:

```sh
curl -X POST http://127.0.0.1:5000/tasks -H 'Content-Type: application/json' -d '{"title":"Example","description":"Demo task","status":"pending"}'
curl http://127.0.0.1:5000/tasks
```

## Architecture and limitations

- `backend/server.js`: Express routes, JSON parsing and in-memory storage.
- No authentication or authorization is implemented. The loopback/Host/Origin controls reduce accidental exposure and cross-origin browser requests, but do not protect against other local processes. Do not expose this service through a public proxy or use real or sensitive data.
- POST and PUT accept JSON objects (32 KiB maximum), with `title` (1–200 characters), optional `description` (up to 4,000), and optional `status` (up to 64); PUT can update any non-empty subset. Unknown fields and non-canonical/unsafe numeric IDs return 400. Malformed JSON and unsupported content types receive generic errors.
- Storage is intentionally in-memory. Run `npm test` for loopback HTTP regression tests.
