"""Run both test suites against a disposable database on a loopback port."""
import os, sys, tempfile, socket, subprocess, time, sqlite3
from urllib.request import urlopen
from pathlib import Path

if __name__ == '__main__':
    os.chdir(Path(__file__).resolve().parent)
    with tempfile.TemporaryDirectory() as d, socket.socket() as sock:
        db = str(Path(d) / 'run.sqlite')
        sock.bind(('127.0.0.1',0))
        address = 'http://127.0.0.1:' + str(sock.getsockname()[1])
        child = subprocess.Popen([sys.executable,'-m','uvicorn','api.server:app',
                                  '--fd',str(sock.fileno()),'--log-level','warning'],
                                 env={**os.environ,'RELAY_DB':db},pass_fds=(sock.fileno(),))
        try:
            for _ in range(100):
                try:
                    with urlopen(address+'/health',timeout=.25) as response:
                        if response.status == 200: break
                except OSError:
                    time.sleep(.05)
            else: raise RuntimeError('API did not start')
            tests = sorted(map(str,Path('tests').glob('*.test.mjs')))
            subprocess.run(['node','--test',*tests],check=True,
                           env={**os.environ,'RELAY_TEST_URL':address},timeout=60)
            con = sqlite3.connect(db)
            count = con.execute('select count(*) from reviews').fetchone()[0]
            con.close()
            if count != 9: raise AssertionError(f'Expected nine unique reviews, got {count}')
            print('Confirmed nine unique database rows including concurrent retries.')
        finally:
            child.terminate()
            child.wait(timeout=10)
