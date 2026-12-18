# Restore or save the post office's state to a private Hugging Face dataset (STATE_REPO, HF_TOKEN).
# What is saved: node stores and their fnn-encrypted keys (/data/nodes) and the delivery record (SQLite).
import os, sys, tarfile, time, sqlite3, shutil
from huggingface_hub import HfApi, hf_hub_download
REPO = os.environ.get("STATE_REPO"); TOKEN = os.environ.get("HF_TOKEN")
DATA = "/data"; TAR = "/tmp/state.tar.gz"
if not REPO or not TOKEN:
    print("state: STATE_REPO or HF_TOKEN missing; running without persistence"); sys.exit(0)
api = HfApi(token=TOKEN)
if sys.argv[1] == "restore":
    try:
        p = hf_hub_download(REPO, "state.tar.gz", repo_type="dataset", token=TOKEN, local_dir="/tmp")
        with tarfile.open(p) as t: t.extractall(DATA)
        print("state: restored")
    except Exception as e:
        print("state: nothing restored:", e)
else:
    db = os.path.join(DATA, "restante.db")
    snap = os.path.join(DATA, "restante.snapshot.db")
    if os.path.exists(snap): os.remove(snap)
    if os.path.exists(db):
        src = sqlite3.connect(db); dst = sqlite3.connect(snap); src.backup(dst); dst.close(); src.close()
    with tarfile.open(TAR, "w:gz") as t:
        t.add(os.path.join(DATA, "nodes"), arcname="nodes", filter=lambda i: None if i.name.endswith((".pid", ".log", "LOCK")) else i)
        if os.path.exists(snap): t.add(snap, arcname="restante.db")
    api.upload_file(path_or_fileobj=TAR, path_in_repo="state.tar.gz", repo_id=REPO, repo_type="dataset", commit_message=f"state {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}")
    print("state: saved")
