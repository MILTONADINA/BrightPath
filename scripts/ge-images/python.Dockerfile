# PRIVATE DRAFT: reviewed digest-pinned Python 3.12 Debian image required.
ARG PYTHON_IMAGE
FROM ${PYTHON_IMAGE}
RUN python3 -c 'import sys; assert sys.version_info[:2] == (3, 12)'
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /workspace
ENTRYPOINT []
# GE check argv must name selected stdlib unittest modules explicitly.
# This image does not claim the Node/browser/Docker/native canonical graph battery.
