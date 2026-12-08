import asyncio,json,re,threading,http.server,subprocess,tarfile,io,time,urllib.request,tempfile,functools
from pathlib import Path
from playwright.async_api import async_playwright
root=Path('research/atlas-20261208');sha='fc9455d5de5a44f4b142b9f38b38a8d13723561b';sub='docs/reports/global-ai-product-design-atlas'
out=root/'result';out.mkdir(exist_ok=True);result={}
def main():
 subprocess.run(['git','fetch','--depth=1','origin','main'],check=True,stdout=subprocess.DEVNULL)
 with tempfile.TemporaryDirectory() as temp:
  tmp=Path(temp);raw=subprocess.check_output(['git','archive',sha,sub]);tarfile.open(fileobj=io.BytesIO(raw)).extractall(tmp,filter='data')
  w=tmp/sub;s=(w/'index.html').read_text();assert 'data-clair-access-gate' in s
  (w/'index.html').write_text(re.sub(r'<script data-clair-access-gate[^>]*></script>','',s))
  srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(w)));threading.Thread(target=srv.serve_forever,daemon=True).start()
  async def test():
   async with async_playwright() as pw:
    b=await pw.chromium.launch(channel='chrome',args=['--disable-dev-shm-usage']);p=await b.new_page(accept_downloads=True);await p.goto('http://127.0.0.1:'+str(srv.server_port)+'/index.html#case-alpaca');await p.wait_for_selector('#casePanel h2')
    assert 'Alpaca' in await p.locator('#casePanel').inner_text()
    await p.locator('#casePanel [data-open]').first.click();await p.wait_for_function("document.querySelector('#vimg').naturalWidth>0");await p.locator('#vclose').click();result['gallery_and_lightbox']=True
    async with p.expect_download(timeout=130000) as download:await p.locator('#saveAtlas').click()
    file=tmp/'offline.html';await (await download.value).save_as(file);t=file.read_text()
    bank=json.loads(re.search(r'<script type="application/json" id="assets">(.*?)</script>',t,re.S)[1]);result['offline_assets']=len(bank);result['offline_bytes']=file.stat().st_size;assert len(bank)==196 and all(v.startswith('data:image/') for v in bank.values()), 'offline bank has non-image or missing data'
    assert not re.search(r'<script\s+data-clair-access-gate',t), 'production gate element in offline copy'
    await p.goto(file.as_uri()+'#case-ht');await p.wait_for_selector('#casePanel h2');assert '华泰' in await p.locator('#casePanel').inner_text()
    result.update({'offline_assets':len(bank),'offline_bytes':file.stat().st_size,'version':sha});await b.close()
  asyncio.run(test());srv.shutdown()
try:main()
except Exception as e:
 import traceback
 result['error']=traceback.format_exc()[-900:]
url='https://clairku.github.io/clair-ai-studio/reports/global-ai-product-design-atlas/?v='+sha[:8]
try:
 req=urllib.request.Request(url,headers={'User-Agent':'Research atlas publication check'});page=urllib.request.urlopen(req,timeout=20).read().decode();d=json.loads(re.search(r'<script type="application/json" id="data">(.*?)</script>',page,re.S)[1]);result['live']=d['stats'];result['public_guard']='data-clair-access-gate' in page
except Exception as e:result['live_check']=str(e)[:140]
(out/'publication-check.json').write_text(json.dumps(result));print(result)
