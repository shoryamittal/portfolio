from playwright.sync_api import sync_playwright
from pathlib import Path
Path('view').mkdir(exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True)
 for width,height in [(1280,820),(390,844),(320,690),(768,940)]:
  p=b.new_page(viewport={'width':width,'height':height})
  errs=[]
  p.on('pageerror',lambda e:errs.append(e))
  p.set_default_timeout(7000)
  p.goto(Path('../public/relay/index.html').resolve().as_uri())
  print(width,errs,p.locator('body').inner_text()[:110])
  assert p.locator('#submit').is_disabled()
  p.click('#sync')
  for i,c in enumerate([1,1,2,2,0,1]):
   assert p.evaluate('document.body.scrollWidth<=innerWidth')
   p.locator('.choice').nth(c).click()
   if i==0:p.screenshot(path=f'view/{width}.png',full_page=True)
   p.click('#submit');assert p.locator('.hint').count()
   if i==0:
    p.screenshot(path=f'view/{width}feedback.png',full_page=True)
    p.reload();assert '1 queued' in p.locator('#sync').inner_text();continue
   p.click('#next')
  assert '5 of 6' in p.locator('h1').inner_text()
  assert p.locator('#reset').is_disabled()
  p.click('#sync');p.locator('.result').nth(1).click()
  assert p.locator('.choices .miss').text_content() == 'Review the evidence'
  p.click('#next');p.click('#reset')
  assert p.locator('#submit').is_disabled()
  assert not errs,errs
  p.close()
 b.close()
