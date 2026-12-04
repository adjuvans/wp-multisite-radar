# ==============================================================================
# Multisite Radar - Makefile
# ==============================================================================
# `make` ou `make help` liste les cibles. Paquets et publication vivent dans
# bin/build-zip.sh, bin/package.sh et bin/release.sh ; voir docs/release.md.
#
# Pas de `-include .env` : make interpréterait les `$` des mots de passe et les
# exporterait à toutes les commandes. Seul bin/release.sh lit le .env.
# ==============================================================================

SHELL := /bin/bash
.DEFAULT_GOAL := help

SLUG    := multisite-radar
VERSION_NOW = $(shell sed -n "s/^define( 'MSRADAR_VERSION', '\([^']*\)' );$$/\1/p" $(SLUG).php)
DRYFLAG := $(if $(DRY),--dry-run,)

# Port wp-env des tests de bout en bout : make e2e WP_ENV_PORT=8890 si 8888 est occupé.
WP_ENV_PORT       ?= 8888
WP_ENV_TESTS_PORT ?= $(shell echo $$(( $(WP_ENV_PORT) + 1 )))
WP_BASE_URL       ?= http://localhost:$(WP_ENV_PORT)
export WP_ENV_PORT WP_ENV_TESTS_PORT WP_BASE_URL

# Messages colorés, avec les règles de bin/lib/colors.sh (terminal seulement,
# NO_COLOR les coupe) : $(call ok,texte), $(call warn,texte).
say  = bash -c 'source bin/lib/colors.sh && $(1) "$$1"' _
ok   = $(call say,ok) $(1)
warn = $(call say,warn) $(1)

node_modules: package.json package-lock.json
	npm ci
	@touch $@

vendor: composer.json
	composer install
	@touch $@

##@ Développement

.PHONY: install build i18n

install: node_modules vendor ## Installe les dépendances npm et Composer

build: node_modules ## Compile l'interface dans build/
	npm run build

i18n: build ## Régénère le catalogue de traductions, vérifie le français et le compile (WP-CLI)
	bin/i18n.sh

##@ Qualité

.PHONY: lint test check e2e e2e-stop plugin-check test-release bench

lint: node_modules vendor ## PHPCS, PHPStan, ESLint, Stylelint, shellcheck, versions et readme
	composer lint
	composer analyse
	npm run lint:js
	npm run lint:css
	shellcheck -x bin/*.sh bin/lib/*.sh tests/bin/*.sh
	npm run version:check
	npm run readme:check

test: node_modules vendor ## Tests PHPUnit (base locale) et Vitest
	bin/test.sh
	npm run test:unit

check: lint test ## Lint et tests, avant un commit ou une publication

e2e: build ## Tests de bout en bout sur wp-env (Docker), laisse wp-env démarré
	npm run wp-env -- start
	npm run e2e:setup
	npm run test:e2e

e2e-stop: node_modules ## Arrête wp-env
	npm run wp-env -- stop

plugin-check: build ## Plugin Check sur le paquet WordPress.org, dans wp-env (démarré) ; échoue sur toute erreur ou tout avertissement
	bin/package.sh wporg dist/plugin-check/$(SLUG)
	npm run --silent wp-env -- run tests-cli wp plugin install plugin-check --activate
	npm run --silent wp-env -- run tests-cli wp plugin check wp-content/plugins/$(SLUG)/dist/plugin-check/$(SLUG) \
		--format=csv --fields=file,line,type,code,message > dist/plugin-check.csv || true
	node bin/plugin-check-report.mjs dist/plugin-check.csv

test-release: build ## Teste les paquets et bin/release.sh contre un FTP local (lftp, pyftpdlib)
	tests/bin/release.test.sh

bench: build ## Banc de performance sur un multisite jetable (BENCH_DB_* requis ; BENCH_SITES=1000 par défaut)
	bin/bench.sh

##@ Paquets

.PHONY: dist dist-wporg clean

dist: node_modules ## Paquet ADJUVANS (avec mises à jour) : dist/multisite-radar-<version>.zip et son sha256
	bin/build-zip.sh adjuvans

dist-wporg: node_modules ## Paquet WordPress.org (sans mises à jour) : dist/wporg/multisite-radar-<version>.zip
	bin/build-zip.sh wporg

clean: ## Supprime build/ et dist/
	rm -rf build dist
	@$(call ok,"build/ et dist/ supprimés")

##@ Publication

.PHONY: release release-json release-init

release: dist release-json ## Publie la version sur repo.adjuvans.fr (tag vX.Y.Z sur HEAD, confirmation « oui »)
	bin/release.sh $(DRYFLAG)

release-json: ## Écrit dist/releases.json à partir de readme.txt et de l'en-tête du plugin
	node bin/release-json.mjs

release-init: ## Crée le dossier du dépôt de releases et son .htaccess (une fois)
	bin/release.sh --init $(DRYFLAG)

##@ Divers

.PHONY: env version help

env: ## Crée .env à partir de .env.example (sans écraser l'existant)
	@if [ -f .env ]; then \
		$(call warn,".env existe déjà : laissé intact. Comparez-le à .env.example."); \
	else \
		install -m 600 .env.example .env && $(call ok,".env créé (droits 600) : renseignez le bloc REPO_*."); \
	fi

version: node_modules ## Affiche la version ; make version VERSION=x.y.z la change partout
	@if [ "$(origin VERSION)" != "command line" ]; then echo "$(VERSION_NOW)"; exit 0; fi; \
	npm run version:set -- $(VERSION) && \
	npm install --package-lock-only --ignore-scripts && \
	npm run version:check

help: ## Affiche cette aide
	@bash -c 'source bin/lib/colors.sh; \
		printf "\n%sMultisite Radar%s %sv$(VERSION_NOW)%s\n\nUsage : make %s<cible>%s\n" "$$C_BOLD$$C_CYAN" "$$C_RESET" "$$C_DIM" "$$C_RESET" "$$C_CYAN" "$$C_RESET"; \
		awk -v b="$$C_BOLD" -v c="$$C_CYAN" -v r="$$C_RESET" '"'"'BEGIN { FS = ":.*## " } \
			/^##@/ { printf "\n%s%s%s\n", b, substr($$0, 5), r; next } \
			/^[a-zA-Z0-9_-]+:.*## / { printf "  %s%-14s%s %s\n", c, $$1, r, $$2 }'"'"' $(MAKEFILE_LIST); \
		printf "\n%sDRY=1 simule la publication : make release DRY=1 (paquet réel, rien n%sest envoyé)%s\n\n" "$$C_DIM" "'"'"'" "$$C_RESET"'
