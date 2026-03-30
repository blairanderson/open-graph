# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Open Graph is a Liquid template playground for rendering OG image HTML/CSS snippets. Users edit HTML/CSS with Liquid template variables, preview in an iframe, and share via short links. The site is [www.open-graph.com](https://www.open-graph.com).

## Commands

### Development
```bash
bin/dev                    # Start all processes (web, css, js) via Procfile.dev
```
Do NOT run `rails server`, `rails console`, or `bun run dev` directly — these are managed by `bin/dev`.

### Testing
```bash
bin/rails test                        # Run all tests
bin/rails test test/path/to/file.rb   # Run a single test file
bin/rails test test/path/to/file.rb:LINE  # Run a single test
bin/rails test:system                 # System tests (Capybara + Selenium)
```

### Linting & Security
```bash
bin/rubocop                # Ruby linting (RuboCop Omakase style)
bin/brakeman               # Security scanner
bundle audit               # Gem vulnerability audit
```

### Database
```bash
bin/rails db:migrate       # Run migrations
bin/rails db:test:prepare  # Prepare test database
```
Use `bin/rails generate migration` or `bin/rails generate model` for schema changes — never create migration files manually.

### Frontend Build
```bash
bun install                # Install JS dependencies (never npm/yarn/pnpm)
bun run build              # Production build of React apps
```
Bun is the only JS toolchain. No webpack, vite, npm, yarn, or pnpm.

### Credentials
```bash
EDITOR="nano" bin/rails credentials:edit --environment development
EDITOR="nano" bin/rails credentials:edit --environment production
```
Use `Rails.application.credentials.foo.bar` — never `ENV["FOO"]`.

## Architecture

### Backend (Rails 8.1)
- **Routes**: `GET /` and `/playground` → PlaygroundController; `GET /render/:id` and `/t/:id` → Snippets::RenderController; `API /api/snippets` → Api::SnippetsController
- **Snippet model**: UUID + slug-based lookup via `find_by_identifier!`, Liquid-templated HTML/CSS content
- **Snippets::RenderService**: Parses Liquid templates, sanitizes HTML, compiles Tailwind CSS, returns a complete document with CSP headers
- **Snippets::TailwindCompiler**: Shells out to `/bin/tailwindcss` CLI to compile Tailwind classes + custom CSS
- **Asset pipeline**: Propshaft (not Sprockets). Importmap-rails for JS module loading.

### Frontend (React 19 + Bun)
React apps live in `frontend/<AppName>/` with this structure:
```
frontend/<AppName>/
  index.jsx          # exports mount(el)
  <AppName>.jsx      # main component
```

Built by Bun into `vendor/javascript/apps/<AppName>/index.js`, then pinned in `config/importmap.rb` as `apps/<alias>`. Mount points are in `app/javascript/`.

**Adding a new React app**: Create folder in `frontend/`, add to `package.json` build scripts, pin in importmap, create mount file in `app/javascript/`, add container + `javascript_import_module_tag` to the ERB view.

### Key Conventions
- PascalCase for React app folders, kebab-case for element IDs
- Tailwind CSS classes available globally from the Rails pipeline
- Solid Cache/Queue/Cable for caching, background jobs, and WebSockets
- Kamal for Docker-based deployment
