# Commons dataset template

Files every new dataset in `github.com/datasets` copies in: the check-on-push workflow (standard rule 12), `config.json` (rule 10) and, for a living dataset only, the keepalive workflow (rule 7), which stops GitHub disabling the refresh job after 60 days without a commit. A frozen dataset deletes `keepalive.yml`. See [docs/dataset-standard.md](../../docs/dataset-standard.md).
