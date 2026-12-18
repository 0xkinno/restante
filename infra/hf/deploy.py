# One-time move of the post office to a Hugging Face Docker Space.
#   1. stop the local nodes and API first (the same keys must never run in two places)
#   2. python infra/hf/deploy.py
# Reads HF_TOKEN and HF_USERNAME from .env.local, and the key password and admin token from .secrets/.
# Creates <user>/restante-post (public Docker Space) and <user>/restante-state (private dataset), uploads the
# current node stores (fnn keeps their keys encrypted) and the delivery record as the first state, sets the
# Space secrets, and pushes the Dockerfile and README. The Space builds from the public GitHub repository.
import os, sys, tarfile, sqlite3, io, pathlib
from huggingface_hub import HfApi
ROOT = pathlib.Path(__file__).resolve().parents[2]
env = {}
for line in (ROOT / ".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1); env[k.strip()] = v.split("#", 1)[0].strip()
tok, user = env.get("HF_TOKEN"), env.get("HF_USERNAME")
if not tok or not user: sys.exit("HF_TOKEN and HF_USERNAME must be set in .env.local")
api = HfApi(token=tok)
space, state = f"{user}/restante-post", f"{user}/restante-state"
api.create_repo(space, repo_type="space", space_sdk="docker", private=False, exist_ok=True)
api.create_repo(state, repo_type="dataset", private=True, exist_ok=True)

nodes = ROOT / "infra/fnn/nodes"
for pid in nodes.glob("*/fnn.pid"):
    sys.exit(f"{pid} exists: stop the local nodes first (pnpm tsx scripts/nodes.ts stop)")
db = ROOT / "apps/post/data/restante.db"; snap = ROOT / "apps/post/data/seed.db"
if snap.exists(): snap.unlink()
src = sqlite3.connect(db); dst = sqlite3.connect(snap); src.backup(dst); dst.close(); src.close()
buf = io.BytesIO()
with tarfile.open(fileobj=buf, mode="w:gz") as t:
    t.add(nodes, arcname="nodes", filter=lambda i: None if i.name.endswith((".pid", ".log", "LOCK")) else i)
    t.add(snap, arcname="restante.db")
api.upload_file(path_or_fileobj=buf.getvalue(), path_in_repo="state.tar.gz", repo_id=state, repo_type="dataset", commit_message="seed state")
snap.unlink()

secrets = {"HF_TOKEN": tok, "STATE_REPO": state, "FIBER_SECRET_KEY_PASSWORD": (ROOT / ".secrets/password").read_text().strip(),  # the password the node keys are encrypted with
           "RESTANTE_ADMIN_TOKEN": (ROOT / ".secrets/admin").read_text().strip()}
for k, v in secrets.items(): api.add_space_secret(space, k, v)
for k in ("RESTANTE_FEE_BPS", "RESTANTE_DAILY_CAP_CKB", "CKB_RPC_URL"):
    if env.get(k): api.add_space_variable(space, k, env[k])
api.upload_file(path_or_fileobj=str(ROOT / "infra/hf/Dockerfile"), path_in_repo="Dockerfile", repo_id=space, repo_type="space")
api.upload_file(path_or_fileobj=str(ROOT / "infra/hf/README.md"), path_in_repo="README.md", repo_id=space, repo_type="space")
print(f"Space: https://huggingface.co/spaces/{space}  API: https://{user.lower()}-restante-post.hf.space")
