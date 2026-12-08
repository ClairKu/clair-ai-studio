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
     v=await p.goto(r['url'],wait_until='domcontentloaded',timeout=35000)
     if not v or v.status>=400:raise ValueError('HTTP '+str(v.status if v else '-'))
     await p.wait_for_timeout(1700)
     for t in ['Reject all','Reject All','Only necessary','Continue without accepting','仅必要','拒绝所有']:
      btn=p.get_by_role('button',name=t,exact=True).first
      if await btn.is_visible():
       try:await btn.click(timeout=2000);break
       except Exception:pass
     if 'openbb.co' in p.url:
      await p.keyboard.press('Escape')
     try:
      for cookie in ['Reject Optional Cookies','Reject non-essential cookies','Decline all','Reject non-essential','Continue without accepting']:
       el=p.get_by_role('button',name=cookie,exact=True).first
       if await el.is_visible():await el.click(timeout=1200);break
     except Exception:pass
     try:
      for txt in ['Reject','Decline','Decline all cookies','Reject all cookies','Only required cookies','Use necessary cookies only','No, thanks','Reject Optional Cookies']:
       el=p.get_by_role('button',name=txt,exact=True).first
       if await el.is_visible():await el.click(timeout=1800);break
     except Exception:pass
     if 'openbb.co' in p.url:
      try:await p.get_by_role('button',name='Close',exact=True).first.click(timeout=1700)
      except Exception:pass
     headings=await p.locator('h1,h2,h3').all_inner_texts()
     title=await p.title();body=(await p.locator('body').inner_text())[:1800];url=p.url
     if re.search(r'captcha|just a moment|access denied|verify you are human|human verification|checking your browser|page not found|error 404|安全验证',title+' '+body[:150],re.I) or re.search('/(login|signin|sign-in)(/|[?#]|$)',url):raise ValueError('unavailable')
     if len(body.strip())<60:raise ValueError('minimal visible text')
     if r.get('click'):
      btn=p.get_by_text(r['click'],exact=True)
      if not await btn.count():raise ValueError('control not present')
      await btn.first.click(timeout=3000);await p.wait_for_timeout(700)
      after=(await p.locator('body').inner_text())[:2400]
      if after[:1800]==body and p.url==url:raise ValueError('same state')
      body=after;url=p.url
      if re.search(r'手机号登录|请输入验证码|扫码登录|登录后查看',body[:460]):raise ValueError('login')
     if r['type']=='home' or k.endswith('_vis'):
      await p.evaluate("async () => {const h=Math.min(document.documentElement.scrollHeight,17000);for(let n=0;n<h;n+=680){window.scrollTo(0,n);await new Promise(r=>setTimeout(r,70))}window.scrollTo(0,0)}")
      await p.wait_for_timeout(600)
     try:
      res['nav']=(await p.locator('header a,nav a,[role=navigation] a').evaluate_all("els=>els.filter(e=>e.getClientRects().length).map(e=>[e.innerText.trim(),e.href]).filter(x=>x[0]&&x[0].length<55).slice(0,60)"))
     except Exception:pass
     height=await p.evaluate('document.documentElement.scrollHeight');full=(r['type']=='home' or k.endswith('_vis')) and height<=23000
     im=Image.open(io.BytesIO(await p.screenshot(type='jpeg',quality=83,full_page=full,timeout=16000,animations='disabled'))).convert('RGB')
     im.save(out/(k+'.webp'),quality=77,method=4);res.update({'ok':True,'final':url,'title':title,'head':[h.strip()[:110] for h in headings if h.strip()][:14],'size':im.size,'height':height})
    except Exception as e:res['error']=str(e)[:100]
    finally:await c.close()
    (out/(k+'.json')).write_text(json.dumps(res,ensure_ascii=False))
  await asyncio.gather(*(run(r) for r in rows));await b.close()
asyncio.run(main())
