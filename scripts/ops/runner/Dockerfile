# Local self-hosted runner image for BrightPath CI. See docs/ops/LOCAL_ACTIONS_RUNNER.md.
# Pinned base: runner 2.338.2, Ubuntu noble, linux/arm64 (tag 2.338.2-ubuntu-noble, 2026-10-26). GitHub's hosted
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
#   node 24.21.0 (system, npm 11.19.0)  the workflows' exact setup-node pin. Steps that run before
#                        setup-node (pnpm/action-setup's @pnpm/exe installer crashes on the base
#                        Node 18) and jobs that skip setup-node get the pinned Node and npm; npm
#                        10.9.3 under Node 22 rejected dev's lockfile on 2026-12-10.
#   gitleaks 8.30.1      on PATH for scripts/gitleaks-database-uri-rule.test.mjs and the secret-scan
#                        gates (release tarball, SHA-256 checked for this architecture)
#   typescript 5.9.3     tsc on PATH for gate scripts; the repository's own pin (package.json)
#   playwright 1.64.0    Chromium OS dependencies installed as root at build time, not in jobs
#   job-started hook     /opt/bp/job-started.sh refuses a job before its first step when the system
#                        node/npm differ from the pin or gitleaks/tsc are missing
#   openjdk-21-jdk-headless  JDK for OpenAPI Generator 7.20.0 (Local gates [27]); no gate pins a
#                        Java version, the build asserts major 21
#   luajit               the Envoy query-apikey filter test (Local gates [71]); Envoy runs LuaJIT
#   trivy 0.77.0         the container and IaC scan (Local gates [81]); release tarball, SHA-256 checked
#                        for this architecture, exact version compared like the gate does
#   gate-tool check      the last root RUN fails the build unless every tool the Local gates preflight
#                        (scripts/ci-local-gates-preflight.sh) demands and the job does not install
#                        itself is on PATH; scripts/ci/runner-image-gate-tools.test.mjs derives that
#                        list from the preflight, so a new preflight tool without an image update fails
#
# Jobs run as runner (1001:121), without sudo membership and with RUN_AS_ROOT=false.
# Root-only helpers prepare and clean VM workdirs; jobs receive the socket's measured GID.
# The mounted docker.sock remains root-equivalent inside the dedicated VM: trusted branches,
# no secret-bearing jobs, ephemeral containers and no host share remain the security boundary.
# See docs/ops/LOCAL_ACTIONS_RUNNER.md "Security model".
FROM node:24.21.0-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS node

FROM myoung34/github-runner@sha256:23e3a4a1da30de5b462ad0ae13d901288e803a688075c3b9b5bb79b7148c07fa

RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        build-essential \
        ca-certificates \
        curl \
        git \
        jq \
        luajit \
        openjdk-21-jdk-headless \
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

# System Node 24.21.0 + npm/npx/corepack ahead of the base image's Node 18 on PATH, then tsc.
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -sf ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && ln -sf ../lib/node_modules/corepack/dist/corepack.js /usr/local/bin/corepack \
    && [ "$(node --version)" = "v24.21.0" ] \
    && [ "$(npm --version)" = "11.19.0" ] \
    && npm install --global --no-audit --no-fund typescript@5.9.3 \
    && [ "$(tsc --version)" = "Version 5.9.3" ]

RUN npx -y playwright@1.64.0 install-deps chromium \
    && apt-get clean \
    && find /var/lib/apt/lists -type f -delete

# gitleaks 8.30.1 from the upstream release, refused unless its SHA-256 matches the release's
# gitleaks_8.30.1_checksums.txt entry for this architecture.
RUN case "$(dpkg --print-architecture)" in \
        arm64) gl_arch=arm64; gl_sha=e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080 ;; \
        amd64) gl_arch=x64; gl_sha=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb ;; \
        *) echo "unsupported architecture for gitleaks" >&2; exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/gitleaks.tar.gz \
        "https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_${gl_arch}.tar.gz" \
    && echo "${gl_sha}  /tmp/gitleaks.tar.gz" | sha256sum -c - \
    && tar --no-same-owner -xzf /tmp/gitleaks.tar.gz -C /usr/local/bin gitleaks \
    && rm -f /tmp/gitleaks.tar.gz \
    && [ "$(gitleaks version)" = "8.30.1" ]

# trivy 0.77.0 (the pin in scripts/check-container-iac-scan.mjs, which gate [81] compares exactly)
# from the upstream release, refused unless its SHA-256 matches the release's
# trivy_0.77.0_checksums.txt entry for this architecture. The archive stores the binary as uid
# 1001 (the job user here): --no-same-owner keeps it root-owned so a job cannot replace the scanner.
RUN case "$(dpkg --print-architecture)" in \
        arm64) tv_arch=ARM64; tv_sha=fd74c0251b136a68532f1cdbe38c3a52c2da1b4f11b0b81f643babfbc36ca595 ;; \
        amd64) tv_arch=64bit; tv_sha=c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6 ;; \
        *) echo "unsupported architecture for trivy" >&2; exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/trivy.tar.gz \
        "https://github.com/aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_Linux-${tv_arch}.tar.gz" \
    && echo "${tv_sha}  /tmp/trivy.tar.gz" | sha256sum -c - \
    && tar --no-same-owner -xzf /tmp/trivy.tar.gz -C /usr/local/bin trivy \
    && rm -f /tmp/trivy.tar.gz \
    && [ "$(trivy --version | awk '/^Version:/ { print $2; exit }')" = "0.77.0" ]

# Gate-tool check: every tool scripts/ci-local-gates-preflight.sh demands that the Local gates job
# does not install itself (pnpm, deno, dart, flutter and semgrep come from its own steps), with
# Java's major version. Gate [71] also needs openssl in a system directory, and docker compose v2.
RUN for t in diff docker gitleaks getconf git java luajit node npm npx perl python3 ruby shasum \
        shellcheck tar trivy tsc; do \
        command -v "$t" >/dev/null || { echo "gate tool missing from the image: $t" >&2; exit 1; }; \
    done \
    && PATH=/usr/bin:/bin:/usr/sbin:/sbin command -v openssl >/dev/null \
    && docker compose version >/dev/null \
    && java -version 2>&1 | grep -q '^openjdk version "21\.' \
    && javac -version 2>&1 | grep -q '^javac 21\.'

COPY job-started.sh /opt/bp/job-started.sh
RUN chmod 0755 /opt/bp/job-started.sh
ENV ACTIONS_RUNNER_HOOK_JOB_STARTED=/opt/bp/job-started.sh

# The pinned base's runner is uid 1001, gid 121. Keep docker membership, not sudo:
# the VM socket is used instead of the entrypoint's sudo-based Docker-in-Docker service.
RUN gpasswd -d runner sudo
RUN mkdir -p /actions-runner /home/runner /opt/hostedtoolcache /_work \
    && chown -R 1001:121 /actions-runner /home/runner /opt/hostedtoolcache /_work
USER 1001:121
