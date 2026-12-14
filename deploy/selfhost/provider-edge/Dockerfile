FROM node:24.22.1-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53
WORKDIR /guard
COPY server.mjs budget.mjs ./
RUN mkdir /state && chown node:node /state
USER node
EXPOSE 8081
HEALTHCHECK --interval=5s --timeout=2s --retries=5 CMD node -e "fetch('http://127.0.0.1:8081/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "/guard/server.mjs"]
