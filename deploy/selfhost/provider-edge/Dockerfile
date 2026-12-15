FROM node:24.24.0-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4
WORKDIR /guard
COPY server.mjs budget.mjs ./
RUN mkdir /state && chown node:node /state
# SEC-125: last filesystem-changing instruction; runtime invokes Node directly.
RUN rm -r /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /usr/local/bin/pnpm /usr/local/bin/pnpx \
    && for path in /usr/local/lib/node_modules/corepack /usr/local/lib/node_modules/yarn /usr/local/lib/node_modules/pnpm /opt/yarn*; do if [ -e "$path" ]; then rm -r "$path"; fi; done
USER node
EXPOSE 8081
HEALTHCHECK --interval=5s --timeout=2s --retries=5 CMD node -e "fetch('http://127.0.0.1:8081/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "/guard/server.mjs"]
