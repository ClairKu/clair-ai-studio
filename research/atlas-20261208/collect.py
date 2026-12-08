import asyncio,json,re,io
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image
root=Path('research/atlas-20261208');out=root/'result';out.mkdir(exist_ok=True);rows=json.loads((root/'targets.json').read_text())
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(channel='chrome',args=['--disable-dev-shm-usage']);sem=asyncio.Semaphore(5)
  async def run(r):
   async with sem:
    c=await b.new_context(viewport={'width':1280,'height':800},device_scale_factor=1,accept_downloads=False)
    p=await c.new_page();k=r['id'];res=dict(r)
    try:
     if r['type']=='apple':
      q=await c.request.get('https://itunes.apple.com/lookup?id=407358186&country=us',timeout=20000)
      cat=(await q.json())['results'][0];items=cat.get('screenshotUrls') or cat.get('ipadScreenshotUrls') or []
      if not items:
       await p.goto(r['url'],wait_until='domcontentloaded',timeout=25000);await p.wait_for_timeout(1200)
       items=await p.locator('picture source').evaluate_all("els=>els.map(e=>e.srcset.split(',')[0].trim().split(' ')[0]).filter(s=>s.includes('mzstatic')&&(s.includes('313x')||s.includes('230x')||s.includes('Screenshot')))")
      if len(items)<2:raise ValueError('No public app screen')
      raw=await c.request.get(items[-1],timeout=15000)
      img=Image.open(io.BytesIO(await raw.body())).convert('RGB');img.thumbnail((980,1600));img.save(out/(k+'.webp'),quality=86)
      res.update({'ok':True,'final':r['url'],'title':r['label'],'size':img.size,'height':0});(out/(k+'.json')).write_text(json.dumps(res,ensure_ascii=False));return
     if r['type']=='preview':
      raw=await c.request.get(r['url'],timeout=25000)
      if raw.status!=200:raise ValueError('media download '+str(raw.status))
      img=Image.open(io.BytesIO(await raw.body())).convert('RGB');img.thumbnail((1800,1800));img.save(out/(k+'.webp'),quality=85)
      res.update({'ok':True,'final':'https://www.blackrock.com/us/financial-professionals/tools/advisor-center-360','title':r['label'],'head':[],'size':img.size,'height':0})
      (out/(k+'.json')).write_text(json.dumps(res,ensure_ascii=False));return
     if r['type']=='doc':
      import fitz
      rpdf=await c.request.get(r['url'],timeout=25000)
      if rpdf.status!=200:raise ValueError('PDF unavailable')
      pdf=fitz.open(stream=await rpdf.body(),filetype='pdf');pg=pdf[0];px=pg.get_pixmap(matrix=fitz.Matrix(1.5,1.5))
      im=Image.open(io.BytesIO(px.tobytes('png'))).convert('RGB');im.save(out/(k+'.webp'),quality=84)
      res.update({'ok':True,'final':r['url'],'title':r['label'],'head':[],'size':im.size,'height':im.height})
      (out/(k+'.json')).write_text(json.dumps(res,ensure_ascii=False));return
     v=await p.goto(r['url'],wait_until='domcontentloaded',timeout=35000)
     if not v or v.status>=400:raise ValueError('HTTP '+str(v.status if v else '-'))
     await p.wait_for_timeout(1700)
     for t in ['Reject all','Reject All','Only necessary','Continue without accepting','仅必要','拒绝所有']:
      btn=p.get_by_role('button',name=t,exact=True).first
      if await btn.is_visible():await btn.click(timeout=1200);break
     if r['k']=='black':
      # Dismiss a non-binding site-selection notification only if the public options include a simple close.
      for el in [p.get_by_role('button',name='Close investor selector',exact=True),p.get_by_role('button',name='Close',exact=True)]:
       try:
        if await el.first.is_visible():await el.first.click(timeout=1500);break
       except Exception:pass
     headings=await p.locator('h1,h2,h3').all_inner_texts()
     title=await p.title();body=(await p.locator('body').first.inner_text())[:1800];url=p.url
     if re.search(r'captcha|just a moment|access denied|verify you are human|human verification|checking your browser|page not found|error 404|安全验证',title+' '+body[:150],re.I) or re.search('/(login|signin|sign-in)(/|[?#]|$)',url):raise ValueError('unavailable')
     if len(body.strip())<60:raise ValueError('minimal visible text')
     if r.get('click'):
      btn=p.get_by_text(r['click'],exact=True)
      if not await btn.count():raise ValueError('control not present')
      await btn.first.click(timeout=3000);await p.wait_for_timeout(700)
      after=(await p.locator('body').first.inner_text())[:2400]
      if after[:1800]==body and p.url==url:raise ValueError('same state')
      body=after;url=p.url
      if re.search(r'手机号登录|请输入验证码|扫码登录|登录后查看',body[:460]):raise ValueError('login')
     if r['type']=='home':
      await p.evaluate("async () => {const h=Math.min(document.documentElement.scrollHeight,17000);for(let n=0;n<h;n+=680){window.scrollTo(0,n);await new Promise(r=>setTimeout(r,70))}window.scrollTo(0,0)}")
      await p.wait_for_timeout(600)
     try:
      res['nav']=(await p.locator('header a,nav a,[role=navigation] a').evaluate_all("els=>els.filter(e=>e.getClientRects().length).map(e=>[e.innerText.trim(),e.href]).filter(x=>x[0]&&x[0].length<55).slice(0,60)"))
     except Exception:pass
     height=await p.evaluate('document.documentElement.scrollHeight');full=r['type']=='home' and height<=15000
     im=Image.open(io.BytesIO(await p.screenshot(type='jpeg',quality=83,full_page=full,timeout=16000,animations='disabled'))).convert('RGB')
     im.save(out/(k+'.webp'),quality=77,method=4);res.update({'ok':True,'final':url,'title':title,'head':[h.strip()[:110] for h in headings if h.strip()][:14],'size':im.size,'height':height})
    except Exception as e:res['error']=str(e)[:100]
    finally:await c.close()
    (out/(k+'.json')).write_text(json.dumps(res,ensure_ascii=False))
  await asyncio.gather(*(run(r) for r in rows));await b.close()
import urllib.request,subprocess
font=Path.home()/'.local/share/fonts/NotoSansCJKsc-Regular.otf';font.parent.mkdir(parents=True,exist_ok=True)
try:
 urllib.request.urlretrieve('https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf',font)
 subprocess.run(['fc-cache','-f',str(font.parent)],check=True,timeout=20)
except Exception as e: print('font unavailable',e)
asyncio.run(main())

from PIL import ImageDraw
sheet=Image.new('RGB',(960,((len(rows)+3)//4)*165),'white');draw=ImageDraw.Draw(sheet)
for i,r in enumerate(rows):
 f=out/(r['id']+'.webp');x=(i%4)*240;y=(i//4)*165
 if f.exists():
  im=Image.open(f);im=im.crop((0,0,im.width,min(im.height,int(im.width*.64))));im.thumbnail((236,140));sheet.paste(im,(x,y))
 draw.text((x,y+143),r['id'],fill='black')
sheet.save(out/'audit-sheet.jpg',quality=78)
