.DEFAULT_GOAL := help
SHELL := /bin/bash

BROWSERS ?= chromium firefox webkit
BASE_URL ?= http://127.0.0.1:4173

# Use `make ARGS="--debug" test` to forward args to Playwright.
ARGS ?=

help: ## List targets
	@awk 'BEGIN{FS=":.*##"} /^[a-zA-Z_-]+:.*##/ {printf "  %-22s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install node deps and Playwright browsers
	npm ci
	npx playwright install --with-deps $(BROWSERS)

serve: ## Start the demo target site
	node demo-site/server.js

test: ## Run the full Playwright suite
	BASE_URL=$(BASE_URL) npx playwright test $(ARGS)

test-visual: ## Visual regression only
	BASE_URL=$(BASE_URL) npx playwright test --grep @visual $(ARGS)

test-a11y: ## Accessibility only
	BASE_URL=$(BASE_URL) npx playwright test --grep @a11y $(ARGS)

test-perf: ## Performance only (Lighthouse via Playwright project)
	BASE_URL=$(BASE_URL) npx playwright test --project=perf $(ARGS)

test-smoke: ## Fast subset (CI gate). Exits within ~30s
	BASE_URL=$(BASE_URL) npx playwright test --grep @smoke $(ARGS)

update-baselines: ## Refresh visual baselines (read visual-baseline-policy.md first)
	BASE_URL=$(BASE_URL) npx playwright test --grep @visual --update-snapshots

lhci: ## Lighthouse CI assertions
	npx lhci autorun

unit: ## Helper unit tests
	npm run test:unit

typecheck: ## tsc --noEmit
	npm run typecheck

lint: ## ESLint + Prettier check
	npm run lint
	npm run format:check

format: ## Apply formatters
	npm run format

report: ## Open the last HTML report
	npx playwright show-report reports/html

baseline-review: ## Walk new/changed baselines and approve them
	npx tsx scripts/baseline-review.ts

baseline-purge: ## Remove orphan baselines whose specs no longer exist
	npx tsx scripts/baseline-purge.ts

clean: ## Wipe all generated artifacts
	rm -rf reports test-results playwright-report .lighthouseci

ci: install lint typecheck test lhci ## Run what CI runs, locally

.PHONY: help install serve test test-visual test-a11y test-perf test-smoke update-baselines lhci unit typecheck lint format report baseline-review baseline-purge clean ci
