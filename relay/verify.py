"""Test a disposable SQLite file or isolated PostgreSQL schema, never a live queue."""
import os, sys, tempfile, socket, subprocess, time, uuid
from contextlib import contextmanager
from urllib.request import urlopen
from pathlib import Path
from api.db import transaction, migrate, issue, revoke

@contextmanager
def database():
    url = os.environ.pop("RELAY_TEST_POSTGRES", None)
    os.environ.pop("DATABASE_URL", None)
    os.environ["RELAY_ENV"] = "test"
    if not url:
        with tempfile.TemporaryDirectory() as d:
            os.environ["RELAY_DB"] = str(Path(d) / "run.sqlite")
            yield
        return
    import psycopg
    schema = "test_" + uuid.uuid4().hex
    with psycopg.connect(url, autocommit=True) as admin:
        admin.execute(f"CREATE SCHEMA {schema}")
        try:
            os.environ["DATABASE_URL"] = psycopg.conninfo.make_conninfo(url,options="-csearch_path="+schema)
            yield
        finally:
            admin.execute(f"DROP SCHEMA {schema} CASCADE")

if __name__ == "__main__":
    os.chdir(Path(__file__).resolve().parent)
    with database(), socket.socket() as sock:
        migrate()
        migrate()
        old=issue("first")
        tokens={"OLD":old,"TOKEN":issue("first"),"SECOND":issue("second"),
                "EXPIRED":issue("expired"),"REVOKED":issue("revoked")}
        revoke("revoked")
        with transaction() as execute:
            execute("UPDATE relay_keys SET expires=0 WHERE owner=?",("expired",))
        sock.bind(("127.0.0.1",0))
        address = "http://127.0.0.1:" + str(sock.getsockname()[1])
        child = subprocess.Popen([sys.executable,"-m","uvicorn","api.server:app",
                                  "--fd",str(sock.fileno()),"--log-level","warning"],
                                 pass_fds=(sock.fileno(),))
        try:
            for _ in range(120):
                try:
                    with urlopen(address+"/ready",timeout=1) as response:
                        if response.status == 200: break
                except OSError: time.sleep(.06)
            else: raise RuntimeError("API did not start")
            tests = sorted(map(str,Path("tests").glob("*.test.mjs")))
            subprocess.run(["node","--test",*tests],check=True,timeout=60,
                           env={**os.environ,"RELAY_TEST_URL":address,
                                **{"RELAY_TEST_"+k:v for k,v in tokens.items()}})
            with transaction() as execute:
                rows=execute("SELECT owner,count(*) FROM relay_reviews GROUP BY owner ORDER BY owner").fetchall()
                if rows != [("first",9),("second",1)]: raise AssertionError(rows)
            print("Confirmed per-reviewer deduplication on", "PostgreSQL" if "DATABASE_URL" in os.environ else "SQLite")
        finally:
            child.terminate()
            child.wait(timeout=10)
