# Commons dataset check, 2026-12-06

Standard: https://github.com/datasets/datapressr/blob/main/docs/dataset-standard.md (stock level).

235 repos: 6 fail, 131 warn, 69 pass, 29 skipped (no datapackage.json).

| Dataset | Status | Upkeep | Errors | First finding |
|---|---|---|---|---|
| [employment-by-sector](https://github.com/datasets/employment-by-sector) | fail | living, annual | 1 | refresh job failing: last workflow_dispatch run failure on 2026-12-06 |
| [eu-emissions-trading-system](https://github.com/datasets/eu-emissions-trading-system) | fail | living (inferred), monthly | 1 | refresh job failing: last push run failure on 2026-12-06 |
| [euribor](https://github.com/datasets/euribor) | fail | living (inferred), monthly | 1 | refresh job failing: last push run failure on 2026-12-06 |
| [exchange-rates-usd](https://github.com/datasets/exchange-rates-usd) | fail | frozen (inferred) | 1 | no data files found (no datapackage.json resources and nothing under data/) |
| [five-thirty-eight-datasets](https://github.com/datasets/five-thirty-eight-datasets) | fail | frozen (inferred) | 54 | datasets/airline-safety/data/airline-safety.csv: has a header but no data rows |
| [us-measles-cases](https://github.com/datasets/us-measles-cases) | fail | living, weekly | 1 | refresh job failing: last workflow_dispatch run failure on 2026-12-06 |
| [airport-codes](https://github.com/datasets/airport-codes) | warn | living (inferred), daily | 0 | resource "airport-codes" has a field that looks like an identifying column but no `schema.primaryKey` is set |
| [bond-yields-gov-long-term](https://github.com/datasets/bond-yields-gov-long-term) | warn | living (inferred), monthly | 0 | `name` "long-term-bond-yields" differs from the repo name "bond-yields-gov-long-term" |
| [bond-yields-uk-10y](https://github.com/datasets/bond-yields-uk-10y) | warn | living (inferred), quarterly | 0 | `description` is missing |
| [bond-yields-us-10y](https://github.com/datasets/bond-yields-us-10y) | warn | living (inferred), monthly | 0 | `description` is missing |
| [breast-cancer](https://github.com/datasets/breast-cancer) | warn | frozen (inferred) | 0 | `description` is missing |
| [browser-stats](https://github.com/datasets/browser-stats) | warn | frozen (inferred) | 0 | `description` is missing |
| [cash-surplus-deficit](https://github.com/datasets/cash-surplus-deficit) | warn | living, monthly | 0 | no `sources` entry with an http(s) `path`: a clear primary source is required (standard rule 4) |
| [cervical-cancer](https://github.com/datasets/cervical-cancer) | warn | frozen (inferred) | 0 | `description` is missing |
| [cirp-survey-of-freshmen](https://github.com/datasets/cirp-survey-of-freshmen) | warn | frozen (inferred) | 0 | `description` is missing |
| [clinical-trials-us](https://github.com/datasets/clinical-trials-us) | warn | frozen (inferred) | 0 | resource "nct00000102" has no `schema.fields` — column types aren't declared |
| [co2-fossil-by-nation](https://github.com/datasets/co2-fossil-by-nation) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [co2-fossil-global](https://github.com/datasets/co2-fossil-global) | warn | living (inferred), annual | 0 | `description` is missing |
| [co2-ppm](https://github.com/datasets/co2-ppm) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [co2-ppm-daily](https://github.com/datasets/co2-ppm-daily) | warn | living, weekly | 0 | `upkeep.workflow` .github/workflows/actions.yml has no `schedule:` cron |
| [cofog](https://github.com/datasets/cofog) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [commodity-prices](https://github.com/datasets/commodity-prices) | warn | living, weekly | 0 | `description` is missing |
| [continent-codes](https://github.com/datasets/continent-codes) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [core-datasets](https://github.com/datasets/core-datasets) | warn | frozen (inferred) | 0 | `name` "registry" differs from the repo name "core-datasets" |
| [corruption-perceptions-index](https://github.com/datasets/corruption-perceptions-index) | warn | frozen (inferred) | 0 | licence "CC-BY-ND-4.0" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other-pd);  |
| [country-codes](https://github.com/datasets/country-codes) | warn | living (inferred), monthly | 0 | resource "country-codes" has a field that looks like an identifying column but no `schema.primaryKey` is set |
| [country-list](https://github.com/datasets/country-list) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [covid-19](https://github.com/datasets/covid-19) | warn | frozen (inferred) | 0 | `description` is missing |
| [cpi](https://github.com/datasets/cpi) | warn | living, monthly | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [cpi-change](https://github.com/datasets/cpi-change) | warn | living, annual | 0 | `name` "annual-consumer-price-index-percent-change-1974-2016" differs from the repo name "cpi-change" |
| [cpi-gb](https://github.com/datasets/cpi-gb) | warn | living (inferred), monthly | 0 | `description` is missing |
| [cpi-us](https://github.com/datasets/cpi-us) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [crime-uk](https://github.com/datasets/crime-uk) | warn | living, annual | 0 | resource "forces" has a field that looks like an identifying column but no `schema.primaryKey` is set |
| [currency-codes](https://github.com/datasets/currency-codes) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [dac-and-crs-code-lists](https://github.com/datasets/dac-and-crs-code-lists) | warn | living (inferred), daily | 0 | resource "dac-members" has a field that looks like an identifying column but no `schema.primaryKey` is set |
| [datapackage-factory-openMV](https://github.com/datasets/datapackage-factory-openMV) | warn | frozen (inferred) | 0 | `name` "datapackage-factory-openmv" differs from the repo name "datapackage-factory-openMV" |
| [dermatology](https://github.com/datasets/dermatology) | warn | frozen (inferred) | 0 | `description` is missing |
| [diagnosed-diabetes-prevalence](https://github.com/datasets/diagnosed-diabetes-prevalence) | warn | frozen (inferred) | 0 | `name` "diagnosed-diabetes-prevalence-2004-2013" differs from the repo name "diagnosed-diabetes-prevalence" |
| [edgar](https://github.com/datasets/edgar) | warn | frozen (inferred) | 0 | resource "sec-financials-readme" has no `schema.fields` — column types aren't declared |
| [eeg-eye-state](https://github.com/datasets/eeg-eye-state) | warn | frozen (inferred) | 0 | `description` is missing |
| [emojis](https://github.com/datasets/emojis) | warn | living (inferred), daily | 0 | `description` is missing |
| [employment-us](https://github.com/datasets/employment-us) | warn | frozen | 0 | `description` is missing |
| [exchange-rates](https://github.com/datasets/exchange-rates) | warn | living (inferred), daily | 0 | `description` is missing |
| [expenditure-on-research-and-development](https://github.com/datasets/expenditure-on-research-and-development) | warn | frozen (inferred) | 0 | `description` is missing |
| [fertility](https://github.com/datasets/fertility) | warn | frozen (inferred) | 0 | `description` is missing |
| [finance-vix](https://github.com/datasets/finance-vix) | warn | living (inferred), daily | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [fips-10-4](https://github.com/datasets/fips-10-4) | warn | frozen (inferred) | 0 | no `licenses`: an open licence is required (standard rule 3) |
| [gdp-uk](https://github.com/datasets/gdp-uk) | warn | living, monthly | 0 | `description` is missing |
| [gdp-us](https://github.com/datasets/gdp-us) | warn | living, quarterly | 0 | `description` is missing |
| [genome-sequencing-costs](https://github.com/datasets/genome-sequencing-costs) | warn | frozen | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [geo-admin1-us](https://github.com/datasets/geo-admin1-us) | warn | frozen (inferred) | 0 | resource "admin1-us" has a field that looks like an identifying column but no `schema.primaryKey` is set |
| [geo-boundaries-us-110m](https://github.com/datasets/geo-boundaries-us-110m) | warn | frozen (inferred) | 0 | no `sources` entry with an http(s) `path`: a clear primary source is required (standard rule 4) |
| [geo-boundaries-world-110m](https://github.com/datasets/geo-boundaries-world-110m) | warn | frozen (inferred) | 0 | no `sources` entry with an http(s) `path`: a clear primary source is required (standard rule 4) |
| [geo-countries](https://github.com/datasets/geo-countries) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [geo-ne-admin1](https://github.com/datasets/geo-ne-admin1) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [geo-nuts-administrative-boundaries](https://github.com/datasets/geo-nuts-administrative-boundaries) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [geoip2-ipv4](https://github.com/datasets/geoip2-ipv4) | warn | frozen (inferred) | 0 | `description` is missing |
| [gini-index](https://github.com/datasets/gini-index) | warn | living, quarterly | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [glacier-mass-balance](https://github.com/datasets/glacier-mass-balance) | warn | frozen | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [global-temp](https://github.com/datasets/global-temp) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [global-temp-anomalies](https://github.com/datasets/global-temp-anomalies) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [glwd](https://github.com/datasets/glwd) | warn | frozen (inferred) | 0 | no `sources` entry with an http(s) `path`: a clear primary source is required (standard rule 4) |
| [gold-prices](https://github.com/datasets/gold-prices) | warn | living (inferred), daily | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [harmonized-system](https://github.com/datasets/harmonized-system) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [health-spending-by-country](https://github.com/datasets/health-spending-by-country) | warn | living, annual | 0 | licence "WHO-Data-Terms" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other-pd) |
| [hepatitis](https://github.com/datasets/hepatitis) | warn | frozen (inferred) | 0 | `description` is missing |
| [historical-adoption-of-technology](https://github.com/datasets/historical-adoption-of-technology) | warn | frozen (inferred) | 0 | `description` is missing |
| [homicide-rates](https://github.com/datasets/homicide-rates) | warn | living, annual | 0 | licence "United Nations Terms of Use (UNODC Legal Notice)" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA |
| [hours-worked-by-country](https://github.com/datasets/hours-worked-by-country) | warn | living, quarterly | 0 | licence "OECD Terms of Use" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other- |
| [house-prices-fr](https://github.com/datasets/house-prices-fr) | warn | frozen | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [house-prices-global](https://github.com/datasets/house-prices-global) | warn | living, quarterly | 0 | licence "BIS-terms" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other-pd); an  |
| [house-prices-uk](https://github.com/datasets/house-prices-uk) | warn | living, quarterly | 0 | `description` is missing |
| [house-prices-us](https://github.com/datasets/house-prices-us) | warn | living, monthly | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [household-income-us-historical](https://github.com/datasets/household-income-us-historical) | warn | frozen (inferred) | 0 | no `licenses`: an open licence is required (standard rule 3) |
| [ICC-Incoterms](https://github.com/datasets/ICC-Incoterms) | warn | frozen (inferred) | 0 | `name` "icc-incoterms" differs from the repo name "ICC-Incoterms" |
| [imf-weo](https://github.com/datasets/imf-weo) | warn | frozen (inferred) | 0 | `description` is missing |
| [imf-world-economic-outlook](https://github.com/datasets/imf-world-economic-outlook) | warn | living, annual | 0 | licence "IMF-Copyright-and-Usage" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD,  |
| [IMO-IMDG-Codes](https://github.com/datasets/IMO-IMDG-Codes) | warn | frozen (inferred) | 0 | `name` "imo-imdg-codes" differs from the repo name "IMO-IMDG-Codes" |
| [inflation](https://github.com/datasets/inflation) | warn | living, quarterly | 0 | `description` is missing |
| [interest-rates-gb](https://github.com/datasets/interest-rates-gb) | warn | living, monthly | 0 | `description` is missing |
| [investor-flow-of-funds-us](https://github.com/datasets/investor-flow-of-funds-us) | warn | frozen | 0 | `description` is missing |
| [ISO-Container-Codes](https://github.com/datasets/ISO-Container-Codes) | warn | frozen (inferred) | 0 | `name` "iso-container-codes" differs from the repo name "ISO-Container-Codes" |
| [land-matrix](https://github.com/datasets/land-matrix) | warn | living (inferred), monthly | 0 | `name` "land-deals" differs from the repo name "land-matrix" |
| [language-codes](https://github.com/datasets/language-codes) | warn | living (inferred), weekly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [lme-large-marine-ecosystems](https://github.com/datasets/lme-large-marine-ecosystems) | warn | frozen (inferred) | 0 | resource "GeoJSON LME Boundaries Polygon Updated 2013-08" has no `schema.fields` — column types aren't declared |
| [london-air-quality](https://github.com/datasets/london-air-quality) | warn | frozen (inferred) | 0 | `description` is missing |
| [london-crime](https://github.com/datasets/london-crime) | warn | frozen (inferred) | 0 | `description` is missing |
| [london-gva](https://github.com/datasets/london-gva) | warn | frozen | 0 | `description` is missing |
| [london-life-expectancy](https://github.com/datasets/london-life-expectancy) | warn | frozen | 0 | `description` is missing |
| [london-median-housing-affordability](https://github.com/datasets/london-median-housing-affordability) | warn | living (inferred), monthly | 0 | `description` is missing |
| [london-population](https://github.com/datasets/london-population) | warn | frozen | 0 | `description` is missing |
| [london-transport](https://github.com/datasets/london-transport) | warn | living, monthly | 0 | licence "Open Government Licence v3.0" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US |
| [london-underground-report](https://github.com/datasets/london-underground-report) | warn | frozen | 0 | licence "Open Government Licence v3.0" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US |
| [london-unemployment](https://github.com/datasets/london-unemployment) | warn | living (inferred), monthly | 0 | licence "Open Government Licence v3.0" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US |
| [lymph](https://github.com/datasets/lymph) | warn | frozen (inferred) | 0 | `description` is missing |
| [media-types](https://github.com/datasets/media-types) | warn | living (inferred), weekly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [membership-to-copyright-treaties](https://github.com/datasets/membership-to-copyright-treaties) | warn | living, annual | 0 | `description` is missing |
| [military-expenditure](https://github.com/datasets/military-expenditure) | warn | living, annual | 0 | licence "SIPRI Terms and conditions" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-P |
| [nasdaq-listings](https://github.com/datasets/nasdaq-listings) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [natural-gas](https://github.com/datasets/natural-gas) | warn | living (inferred), daily | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [nyse-other-listings](https://github.com/datasets/nyse-other-listings) | warn | living (inferred), daily | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [obesity-tobacco-alcohol-by-country](https://github.com/datasets/obesity-tobacco-alcohol-by-country) | warn | living, annual | 0 | licence "WHO-Data-Terms" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other-pd) |
| [oil-prices](https://github.com/datasets/oil-prices) | warn | living (inferred), daily | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [openml-datasets](https://github.com/datasets/openml-datasets) | warn | frozen (inferred) | 0 | resource "abalone" has no `schema.fields` — column types aren't declared |
| [pharmaceutical-drug-spending](https://github.com/datasets/pharmaceutical-drug-spending) | warn | living (inferred), quarterly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [plastic-waste-by-country](https://github.com/datasets/plastic-waste-by-country) | warn | living, annual | 0 | licence "OECD Terms of Use" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other- |
| [political_geography](https://github.com/datasets/political_geography) | warn | frozen (inferred) | 0 | `name` "political-geography" differs from the repo name "political_geography" |
| [population-city](https://github.com/datasets/population-city) | warn | living (inferred), quarterly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [population-global-historical](https://github.com/datasets/population-global-historical) | warn | frozen | 0 | `description` is missing |
| [population-growth-estimates-and-projections](https://github.com/datasets/population-growth-estimates-and-projections) | warn | living (inferred), monthly | 0 | `description` is missing |
| [population-reference-bureau](https://github.com/datasets/population-reference-bureau) | warn | frozen | 0 | README.md has an H1: DataHub already shows the title, so start with text or `##` |
| [ppp](https://github.com/datasets/ppp) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [primary-tumor](https://github.com/datasets/primary-tumor) | warn | frozen | 0 | `description` is missing |
| [publicbodies](https://github.com/datasets/publicbodies) | warn | living (inferred), weekly | 0 | `name` "public-bodies" differs from the repo name "publicbodies" |
| [race-and-ethnicity-codes-us](https://github.com/datasets/race-and-ethnicity-codes-us) | warn | frozen (inferred) | 0 | `name` "us-race-and-ethnicity-codes" differs from the repo name "race-and-ethnicity-codes-us" |
| [s-and-p-500](https://github.com/datasets/s-and-p-500) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [s-and-p-500-companies-financials](https://github.com/datasets/s-and-p-500-companies-financials) | warn | living (inferred), weekly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [sea-level-rise](https://github.com/datasets/sea-level-rise) | warn | frozen | 0 | README.md has no `## What stands out` section (one striking fact, with its number) |
| [seismic-bumps](https://github.com/datasets/seismic-bumps) | warn | frozen | 0 | `description` is missing |
| [smdg-master-terminal-facilities-list](https://github.com/datasets/smdg-master-terminal-facilities-list) | warn | living, quarterly | 0 | README.md has an H1: DataHub already shows the title, so start with text or `##` |
| [social-spending-by-country](https://github.com/datasets/social-spending-by-country) | warn | living, quarterly | 0 | licence "OECD Terms of Use" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other- |
| [speed-dating](https://github.com/datasets/speed-dating) | warn | frozen | 0 | `description` is missing |
| [tax-revenue-by-country](https://github.com/datasets/tax-revenue-by-country) | warn | living, quarterly | 0 | licence "OECD Terms of Use" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other- |
| [threatened-species](https://github.com/datasets/threatened-species) | warn | frozen | 0 | `description` is missing |
| [tic-tac-toe](https://github.com/datasets/tic-tac-toe) | warn | frozen | 0 | `description` is missing |
| [top-level-domain-names](https://github.com/datasets/top-level-domain-names) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [uk-sic-2007-condensed](https://github.com/datasets/uk-sic-2007-condensed) | warn | frozen (inferred) | 0 | `description` is missing |
| [ukraine-military-aid](https://github.com/datasets/ukraine-military-aid) | warn | living, quarterly | 0 | licence "Kiel Institute Terms of Use" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US- |
| [un-locode](https://github.com/datasets/un-locode) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [unece-package-codes](https://github.com/datasets/unece-package-codes) | warn | frozen (inferred) | 0 | no `licenses`: an open licence is required (standard rule 3) |
| [unece-units-of-measure](https://github.com/datasets/unece-units-of-measure) | warn | frozen | 0 | `description` is missing |
| [us-market-returns](https://github.com/datasets/us-market-returns) | warn | living (inferred), monthly | 0 | licence "other" is not on the open allowlist (CC0-1.0, PDDL-1.0, CC-BY-4.0, CC-BY-3.0, ODC-BY-1.0, ODbL-1.0, CC-BY-SA-4.0, OGL-UK-3.0, US-PD, other-pd); an uncl |
| [usa-education-budget-analysis](https://github.com/datasets/usa-education-budget-analysis) | warn | living (inferred), monthly | 0 | `description` is missing |
| [world-cities](https://github.com/datasets/world-cities) | warn | living (inferred), monthly | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [world-religion-projections](https://github.com/datasets/world-religion-projections) | warn | frozen (inferred) | 0 | no `upkeep`: declare `{"mode": "frozen", "snapshot": "YYYY-MM-DD"}` or `{"mode": "living", "refresh": "<cadence>", "workflow": "<file>"}` (standard rule 6) |
| [world-wealth-and-income-database](https://github.com/datasets/world-wealth-and-income-database) | warn | frozen (inferred) | 0 | `description` is missing |
| [zopa](https://github.com/datasets/zopa) | warn | frozen | 0 | `description` is missing |
| [access-to-electricity](https://github.com/datasets/access-to-electricity) | pass | living, annual | 0 |  |
| [ai-notable-models](https://github.com/datasets/ai-notable-models) | pass | living, weekly | 0 |  |
| [air-travel](https://github.com/datasets/air-travel) | pass | living, annual | 0 |  |
| [antarctic-ozone-hole](https://github.com/datasets/antarctic-ozone-hole) | pass | living, annual | 0 |  |
| [apple-iphone-sales](https://github.com/datasets/apple-iphone-sales) | pass | living, quarterly | 0 |  |
| [atlantic-hurricanes](https://github.com/datasets/atlantic-hurricanes) | pass | frozen | 0 |  |
| [automated-vehicle-crashes](https://github.com/datasets/automated-vehicle-crashes) | pass | living, monthly | 0 |  |
| [battle-deaths](https://github.com/datasets/battle-deaths) | pass | frozen | 0 |  |
| [bigtech-revenue-segments](https://github.com/datasets/bigtech-revenue-segments) | pass | living, quarterly | 0 |  |
| [burned-area-by-country](https://github.com/datasets/burned-area-by-country) | pass | living, annual | 0 |  |
| [company-operating-metrics](https://github.com/datasets/company-operating-metrics) | pass | living, quarterly | 0 |  |
| [education-and-literacy](https://github.com/datasets/education-and-literacy) | pass | living, annual | 0 |  |
| [electricity-mix](https://github.com/datasets/electricity-mix) | pass | living, monthly | 0 |  |
| [england-flying-by-income](https://github.com/datasets/england-flying-by-income) | pass | frozen | 0 |  |
| [eu-convergence-gdp-population](https://github.com/datasets/eu-convergence-gdp-population) | pass | living, annual | 0 |  |
| [extreme-poverty](https://github.com/datasets/extreme-poverty) | pass | frozen | 0 |  |
| [fed-economic-projections](https://github.com/datasets/fed-economic-projections) | pass | frozen | 0 |  |
| [forest-area](https://github.com/datasets/forest-area) | pass | living, annual | 0 |  |
| [gdp](https://github.com/datasets/gdp) | pass | living, quarterly | 0 |  |
| [gdp-by-industry](https://github.com/datasets/gdp-by-industry) | pass | frozen | 0 |  |
| [gdp-per-capita-long-run](https://github.com/datasets/gdp-per-capita-long-run) | pass | frozen | 0 |  |
| [ghg-emissions-by-country](https://github.com/datasets/ghg-emissions-by-country) | pass | frozen | 0 |  |
| [house-prices-ireland](https://github.com/datasets/house-prices-ireland) | pass | living, monthly | 0 |  |
| [human-development-index](https://github.com/datasets/human-development-index) | pass | living, annual | 0 |  |
| [international-migrant-stock](https://github.com/datasets/international-migrant-stock) | pass | frozen | 0 |  |
| [internet-users-by-country](https://github.com/datasets/internet-users-by-country) | pass | living, annual | 0 |  |
| [medicare-part-d-drug-spending](https://github.com/datasets/medicare-part-d-drug-spending) | pass | living, annual | 0 |  |
| [nuclear-warheads](https://github.com/datasets/nuclear-warheads) | pass | living, annual | 0 |  |
| [oecd-average-wages](https://github.com/datasets/oecd-average-wages) | pass | living, quarterly | 0 |  |
| [oecd-ghg-emissions](https://github.com/datasets/oecd-ghg-emissions) | pass | living, quarterly | 0 |  |
| [oecd-government-debt](https://github.com/datasets/oecd-government-debt) | pass | living, quarterly | 0 |  |
| [oecd-leading-indicators](https://github.com/datasets/oecd-leading-indicators) | pass | living, monthly | 0 |  |
| [oecd-personal-income-tax](https://github.com/datasets/oecd-personal-income-tax) | pass | living, quarterly | 0 |  |
| [oil-chokepoints](https://github.com/datasets/oil-chokepoints) | pass | frozen | 0 |  |
| [orbital-launches](https://github.com/datasets/orbital-launches) | pass | frozen | 0 |  |
| [population](https://github.com/datasets/population) | pass | living, quarterly | 0 |  |
| [project-drawdown](https://github.com/datasets/project-drawdown) | pass | frozen | 0 |  |
| [protein-structures](https://github.com/datasets/protein-structures) | pass | frozen | 0 |  |
| [refugees-by-country](https://github.com/datasets/refugees-by-country) | pass | living, annual | 0 |  |
| [s-and-p-500-companies](https://github.com/datasets/s-and-p-500-companies) | pass | living, monthly | 0 |  |
| [sea-ice-extent](https://github.com/datasets/sea-ice-extent) | pass | living, weekly | 0 |  |
| [social-platform-users](https://github.com/datasets/social-platform-users) | pass | living, quarterly | 0 |  |
| [stack-overflow-questions](https://github.com/datasets/stack-overflow-questions) | pass | frozen | 0 |  |
| [streaming-subscribers](https://github.com/datasets/streaming-subscribers) | pass | living, quarterly | 0 |  |
| [tesla-deliveries](https://github.com/datasets/tesla-deliveries) | pass | living, quarterly | 0 |  |
| [trade-and-remittances](https://github.com/datasets/trade-and-remittances) | pass | living, annual | 0 |  |
| [uk-poverty-hbai](https://github.com/datasets/uk-poverty-hbai) | pass | frozen | 0 |  |
| [unemployment-by-country](https://github.com/datasets/unemployment-by-country) | pass | living, annual | 0 |  |
| [unicode-characters](https://github.com/datasets/unicode-characters) | pass | living, monthly | 0 |  |
| [us-air-fares](https://github.com/datasets/us-air-fares) | pass | frozen | 0 |  |
| [us-airport-checkpoint-numbers](https://github.com/datasets/us-airport-checkpoint-numbers) | pass | living, weekly | 0 |  |
| [us-aviation-accidents](https://github.com/datasets/us-aviation-accidents) | pass | frozen | 0 |  |
| [us-coffee-prices](https://github.com/datasets/us-coffee-prices) | pass | frozen | 0 |  |
| [us-consumer-spending](https://github.com/datasets/us-consumer-spending) | pass | living, monthly | 0 |  |
| [us-customs-duties](https://github.com/datasets/us-customs-duties) | pass | frozen | 0 |  |
| [us-drug-overdose-deaths](https://github.com/datasets/us-drug-overdose-deaths) | pass | living, monthly | 0 |  |
| [us-energy-consumption-by-source](https://github.com/datasets/us-energy-consumption-by-source) | pass | frozen | 0 |  |
| [us-farmland-values](https://github.com/datasets/us-farmland-values) | pass | frozen | 0 |  |
| [us-federal-outlays-by-function](https://github.com/datasets/us-federal-outlays-by-function) | pass | frozen | 0 |  |
| [us-gambling-revenue](https://github.com/datasets/us-gambling-revenue) | pass | living, monthly | 0 |  |
| [us-gambling-spending](https://github.com/datasets/us-gambling-spending) | pass | frozen | 0 |  |
| [us-presidential-elections](https://github.com/datasets/us-presidential-elections) | pass | frozen | 0 |  |
| [us-road-deaths](https://github.com/datasets/us-road-deaths) | pass | frozen | 0 |  |
| [us-weather-deaths](https://github.com/datasets/us-weather-deaths) | pass | frozen | 0 |  |
| [water-risk-by-country](https://github.com/datasets/water-risk-by-country) | pass | frozen | 0 |  |
| [wikipedia-most-read-2026](https://github.com/datasets/wikipedia-most-read-2026) | pass | frozen | 0 |  |
| [world-bank-income-groups](https://github.com/datasets/world-bank-income-groups) | pass | living, annual | 0 |  |
| [world-energy-by-country](https://github.com/datasets/world-energy-by-country) | pass | living, annual | 0 |  |
| [world-population-prospects](https://github.com/datasets/world-population-prospects) | pass | frozen | 0 |  |
| [ai](https://github.com/datasets/ai) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [carbon-capture-cant-solve-climate-change](https://github.com/datasets/carbon-capture-cant-solve-climate-change) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [carbondoomsday](https://github.com/datasets/carbondoomsday) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [climate-and-environment](https://github.com/datasets/climate-and-environment) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [collective](https://github.com/datasets/collective) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [commons](https://github.com/datasets/commons) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [commons-datasets](https://github.com/datasets/commons-datasets) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [datacatalogs.org](https://github.com/datasets/datacatalogs.org) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [datadeck](https://github.com/datasets/datadeck) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [datapressr](https://github.com/datasets/datapressr) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [datasets.github.com](https://github.com/datasets/datasets.github.com) | skip | - | 0 | empty repository (no commits on the default branch) |
| [economic-history](https://github.com/datasets/economic-history) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [energy-and-commodities](https://github.com/datasets/energy-and-commodities) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [football-datasets](https://github.com/datasets/football-datasets) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [gcat-artificial-space-objects](https://github.com/datasets/gcat-artificial-space-objects) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [giveth](https://github.com/datasets/giveth) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [giving-data](https://github.com/datasets/giving-data) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [labs](https://github.com/datasets/labs) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [line-charts](https://github.com/datasets/line-charts) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [opented](https://github.com/datasets/opented) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [polls-us-presidential](https://github.com/datasets/polls-us-presidential) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [product-data](https://github.com/datasets/product-data) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [reference-staging](https://github.com/datasets/reference-staging) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [seshat](https://github.com/datasets/seshat) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [society-and-living-standards](https://github.com/datasets/society-and-living-standards) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [socrata-opendata](https://github.com/datasets/socrata-opendata) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [tables-bakeoff](https://github.com/datasets/tables-bakeoff) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [technology](https://github.com/datasets/technology) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
| [world-happiness-report](https://github.com/datasets/world-happiness-report) | skip | - | 0 | no datapackage.json (catalog, tooling or not a dataset yet) |
