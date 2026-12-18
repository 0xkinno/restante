# The post office, hosted: every Fiber node plus the Restante API in one container.
# Runs as a Hugging Face Docker Space (port 7860). Node RPC ports stay on 127.0.0.1 inside the container;
# only the API is public. State (node stores, encrypted keys, SQLite) is restored from and saved to a
# private dataset repo, so a rebuild keeps every held payment.
FROM node:24-bookworm-slim
ARG FNN_VERSION=v0.10.1
ARG REPO=https://github.com/0xkinno/restante.git
ARG REF=main
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git python3 python3-pip tar \
 && pip3 install --break-system-packages --no-cache-dir "huggingface_hub[cli]==0.27.1" \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@12.3.4 --activate
WORKDIR /app
RUN git clone --depth 1 --branch ${REF} ${REPO} . \
 && pnpm install --frozen-lockfile --filter "@restante/post-office..." --filter "." \
 && mkdir -p infra/fnn/bin \
 && curl -fsSL https://github.com/nervosnetwork/fiber/releases/download/${FNN_VERSION}/fnn_${FNN_VERSION}-x86_64-linux-portable.tar.gz \
    | tar -xz -C infra/fnn/bin \
 && find infra/fnn/bin -name fnn -type f -exec mv {} infra/fnn/bin/fnn \; ; chmod +x infra/fnn/bin/fnn && infra/fnn/bin/fnn --version
ENV HOST=0.0.0.0 PORT=7860 NODES_DIR=/data/nodes RESTANTE_DB=/data/restante.db
RUN mkdir -p /data && chown -R node:node /app /data
USER node
EXPOSE 7860
CMD ["bash", "infra/hf/start.sh"]
