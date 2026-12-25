"""Bounded, synthetic retry exercise for a disposable local PostgreSQL database."""
import json
import os
import socket
import subprocess
import sys
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from api.db import issue, migrate, transaction
from verify import database

def exercise(url):
    tokens = [issue(f"reviewer_{i}") for i in range(4)]
    def submit(index):
        # Reuse the same 25 IDs across all four reviewers. Each logical
        # submission is delivered four times with identical content.
        reviewer, item = divmod(index // 4, 25)
        data = {"id": f"review_{item}", "task": "parcel",
                "choice": "Incorrect" if reviewer % 2 else "Supported"}
        request = Request(url+"/reviews", data=json.dumps(data).encode(), headers={
            "Authorization": "Bearer "+tokens[reviewer], "Content-Type": "application/json"})
        start = time.monotonic()
        with urlopen(request, timeout=10) as response:
            if json.load(response) != data:
                raise AssertionError("Receipt mismatch")
            return response.status, (time.monotonic()-start)*1000
    with ThreadPoolExecutor(max_workers=16) as pool:
        results = list(pool.map(submit, range(400)))
    statuses = Counter(status for status, _ in results)
    with transaction() as execute:
        rows = execute("SELECT owner,COUNT(*) FROM relay_reviews GROUP BY owner ORDER BY owner").fetchall()
    if statuses != {201:100, 200:300} or rows != [(f"reviewer_{i}",25) for i in range(4)]:
        raise AssertionError((statuses,rows))
    print("400 POSTs · 16 workers · 100 creates · 300 retries · 25 records per reviewer")
    print("Local p95 including DB connect (ms)", round(sorted(ms for _,ms in results)[379],1))

if __name__ == "__main__":
    if not os.environ.get("RELAY_TEST_POSTGRES"):
        raise SystemExit("Set RELAY_TEST_POSTGRES to a disposable PostgreSQL database")
    with database(), socket.socket() as sock:
        migrate()
        sock.bind(("127.0.0.1",0))
        base = f"http://127.0.0.1:{sock.getsockname()[1]}"
        child = subprocess.Popen([sys.executable,"-m","uvicorn","api.server:app",
                                  "--fd",str(sock.fileno()),"--log-level","warning"],
                                 pass_fds=(sock.fileno(),))
        try:
            for _ in range(120):
                try:
                    with urlopen(base+"/ready",timeout=1) as response:
                        if response.status == 200:
                            break
                except OSError:
                    time.sleep(.06)
            else:
                raise RuntimeError("API did not start")
            exercise(base)
        finally:
            child.terminate()
            child.wait(timeout=10)
