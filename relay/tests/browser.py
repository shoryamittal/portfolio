from playwright.sync_api import sync_playwright
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os
Path('view').mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path('../public').resolve())))
Thread(target=server.serve_forever,daemon=True).start()
address=f'http://127.0.0.1:{server.server_port}/relay/'
with sync_playwright() as pw:
 executable=os.environ.get('RELAY_TEST_CHROMIUM')
 b=pw.chromium.launch(headless=True,executable_path=executable)
 for width,height in [(1280,820),(390,844),(320,690),(768,940)]:
  p=b.new_page(viewport={'width':width,'height':height})
  errs=[]
  p.on('pageerror',lambda e:errs.append(e))
  p.set_default_timeout(7000)
  p.goto(address)
  print(width,errs,p.locator('body').inner_text()[:110])
  p.locator('#submit').wait_for();assert p.locator('#submit').is_disabled()
  p.click('#sync')
  for i,c in enumerate([1,1,2,2,0,1]):
   assert p.evaluate('document.body.scrollWidth<=innerWidth')
   p.locator('.choice').nth(c).click()
   if i==0:p.screenshot(path=f'view/{width}.png',full_page=True)
   p.click('#submit');assert p.locator('.hint').count()
   if i==0:
    p.screenshot(path=f'view/{width}feedback.png',full_page=True)
    p.reload();p.wait_for_function("document.querySelector('#sync').textContent.includes('1 queued')");continue
   p.click('#next')
  assert '5 of 6' in p.locator('h1').inner_text()
  assert p.locator('#reset').is_disabled()
  p.click('#sync');p.locator('.result').nth(1).click()
  assert p.locator('.choices .miss').text_content() == 'Review the evidence'
  p.click('#next');p.click('#reset')
  p.locator('#submit').wait_for();assert p.locator('#submit').is_disabled()
  assert not errs,errs
  p.close()
 # Shared browser storage: a second tab must never overwrite a pending first-tab review.
 context=b.new_context()
 a=context.new_page(); x=context.new_page()
 a.goto(address);a.locator('#submit').wait_for()
 a.click('#sync');a.locator('.choice').nth(1).click();a.click('#submit')
 x.goto(address);x.wait_for_function("document.querySelector('#msg').textContent.includes('Waiting')")
 assert x.locator('#sync').is_disabled() and x.locator('#submit').count()==0
 a.close()
 x.locator('h1').wait_for()
 assert '1 queued' in x.locator('#sync').inner_text()
 assert x.evaluate("JSON.parse(localStorage.getItem('relay-demo-v1')).rows[0].choice")=='Incorrect'
 x.click('#sync');x.locator('.choice').nth(0).click();x.click('#submit')
 assert '2 of 6 reviewed' in x.locator('body').inner_text()
 x.close();context.close()
 # Older browsers without Web Locks use isolated per-tab persistence.
 context=b.new_context()
 context.add_init_script("Object.defineProperty(navigator,'locks',{value:undefined})")
 a=context.new_page();x=context.new_page()
 a.goto(address);a.locator('#submit').wait_for()
 a.click('#sync');a.locator('.choice').nth(1).click();a.click('#submit')
 x.goto(address);x.locator('#submit').wait_for()
 assert '0 of 6 reviewed' in x.locator('body').inner_text()
 assert 'This tab only' in x.locator('footer').inner_text()
 a.reload();a.locator('h1').wait_for()
 assert '1 queued' in a.locator('#sync').inner_text()
 context.close()
 print('Verified shared queue handoff and isolated fallback.')
 b.close()
server.shutdown()
