# Local self-hosted runner image for BrightPath CI. See docs/ops/LOCAL_ACTIONS_RUNNER.md.
# Same pinned base as before (runner 2.337.0, Ubuntu noble, linux/arm64). GitHub's hosted
# ubuntu image preinstalls the tools below; this base does not. Routed jobs need them:
#   ruby                 scripts/check-governance-bootstrap-source.mjs (Psych YAML parse)
#   python3 + pip/venv   semgrep venv, check-semgrep-errors.py, graph proof scripts
#   jq                   security-scan dependency audit
#   shellcheck           ci-local-gates.sh and workflow guard tests
#   unzip zip xz-utils   tool-cache archives (setup-go/deno/node), artifacts
#   build-essential      native npm modules (node-gyp)
#   procps uuid-runtime  ps and uuidgen, used by scripts/ops/local-actions-runner.sh (spec runs in-job)
#   curl git             post-deploy-smoke, gate scripts
#   ripgrep rsync openssh-client wget ca-certificates   gate scripts and actions
FROM myoung34/github-runner@sha256:1b947d2475cc6f4c3edf0e91dd879b091857e41a311be917016243479bb34101

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        build-essential \
        ca-certificates \
        curl \
        git \
        jq \
        openssh-client \
        procps \
        python3 \
        python3-pip \
        python3-venv \
        ripgrep \
        rsync \
        ruby \
        shellcheck \
        unzip \
        uuid-runtime \
        wget \
        xz-utils \
        zip \
    && apt-get clean \
    && find /var/lib/apt/lists -type f -delete
