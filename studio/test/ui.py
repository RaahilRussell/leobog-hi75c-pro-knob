import json,subprocess,re
from playwright.sync_api import sync_playwright
fake=re.sub(r'^export ','',open('test/fake.mjs').read(),flags=re.M)
stock=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import{defaultLayers as d}from'./src/data.js';console.log(JSON.stringify(d().map(x=>Buffer.from(x).toString('hex'))))"]))
INIT=fake+"\nwindow.S=%s.map(h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16)));window.fb=new FakeBoard(S);fb.opened=false;const L={};Object.defineProperty(navigator,'hid',{value:{addEventListener(t,f){L[t]=f},getDevices:async()=>[],requestDevice:async()=>[fb]}});"%json.dumps(stock)
import os; U='file://'+os.path.abspath('../Hi75C-Studio.html')
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    pg=b.new_page(viewport={'width':1280,'height':860}); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.add_init_script(INIT); pg.goto(U); shot=lambda n:(pg.wait_for_timeout(350),pg.screenshot(path=f'/tmp/s_{n}.png'))
    tab=lambda t:pg.get_by_role('tab',name=t,exact=True).click()
    key=lambda i:pg.locator(f'.key[data-i="{i}"]')
    shot('start')
    key(3).click(); pg.get_by_role('button',name='Esc',exact=True).last.click(); shot('keys')
    pg.get_by_role('button',name='Connect to save').click(); pg.wait_for_selector('text=Hi75C Pro connected')
    pg.click('#commit'); pg.wait_for_selector('text=Saved and checked')
    assert pg.evaluate('[...fb.tables[0].slice(12,16)]')==[0,0,0,41]
    assert pg.evaluate("[...fb.tables[0]].filter((v,i)=>v!==S[0][i]).length")==1
    key(9).click(); pg.get_by_text('With Fn').click(); pg.get_by_role('button',name='Press a key to use it').click(); pg.keyboard.press('F5'); pg.click('#commit'); pg.wait_for_timeout(1200)
    assert pg.evaluate('[...fb.tables[1].slice(36,40)]')==[0,0,0,62]; shot('fn')
    key(59).click(); pg.get_by_text('Normal',exact=True).click(); assert pg.get_by_text('Fn stays where it is').is_visible()
    tab('Lights'); shot('lights'); pg.get_by_role('radio',name='Breathing').click(); pg.get_by_role('radio',name='Cyan').click(); pg.click('#commit'); pg.wait_for_timeout(900)
    assert pg.evaluate('[fb.config[9],fb.config[10],fb.config[61]&15]')==[0,2,5]
    pg.get_by_role('radio',name='Paint keys').click(); pg.get_by_role('radio',name='Brush amber').click()
    a=key(8).bounding_box(); c=key(26).bounding_box(); pg.mouse.move(a['x']+9,a['y']+20); pg.mouse.down(); pg.mouse.move(c['x']+20,c['y']+20,steps=12); pg.mouse.up(); shot('paint')
    pg.click('#commit'); pg.wait_for_timeout(900); assert pg.evaluate('[8,14,20,26].map(i=>[fb.painted[7+i],fb.painted[133+i],fb.painted[259+i]].join())')==['255,120,40']*4
    assert pg.evaluate('[fb.config[9],fb.config[10]]')==[1,18]
    tab('Knob'); pg.locator('.toggle').click(); shot('ask'); pg.get_by_role('button',name='Yes, it’s installed').click(); pg.wait_for_timeout(200)
    assert pg.evaluate('fb.knob()')==[90,60,0,0]; pg.get_by_role('button',name='All four').click(); pg.wait_for_timeout(250); assert pg.evaluate('fb.knob()')==[64]*4; shot('knob')
    tab('Look')
    for n in ['Ink','Paper','Harbor','Pine','Dusk','Midnight']:
        pg.get_by_role('radio',name=n).click(); shot('look_'+n)
    pg.get_by_role('button',name='Use this look on the keyboard').click(); tab('Lights'); shot('matched')
    tab('Backup')
    pg.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.clip=t}}});fb.log.length=0")
    pg.get_by_role('button',name='Copy keyboard report').click(); pg.wait_for_selector('text=Report copied')
    assert pg.evaluate("clip.includes('Model code 0xa3')&&clip.includes('Caps #3 00000029')&&!fb.log.some(c=>[3,4,6].includes(c))")
    nm=pg.get_by_label('Setup name'); nm.fill('Work <b>'); pg.get_by_role('button',name='Save current setup').click()
    pg.click('#discard'); assert pg.locator('#save').is_hidden(); shot('backup')
    pg.get_by_role('button',name='Load Work <b>').click(); pg.wait_for_selector('text=Lighting changed')
    nm=pg.get_by_label('Setup name'); nm.fill('Temp'); nm.press('Enter'); pg.get_by_role('button',name='Delete Temp').click(); pg.locator('#askYes').click(); pg.wait_for_timeout(200); assert pg.locator('.setup').count()==1
    with pg.expect_download() as d: pg.get_by_role('button',name='Download backup').click()
    d.value.save_as('/tmp/bk.json'); pg.click('#discard'); pg.set_input_files('input[type=file]','/tmp/bk.json'); pg.wait_for_selector('text=Backup loaded')
    open('/tmp/bad.json','w').write('{"app":"hi75c-studio","keys":["00"]}'); pg.set_input_files('input[type=file]','/tmp/bad.json'); pg.wait_for_selector('text=damaged')
    m=b.new_page(viewport={'width':390,'height':844}); m.goto(U); m.locator('.key[data-i="9"]').click(); m.wait_for_timeout(400); m.screenshot(path='/tmp/s_mobile.png')
    assert m.evaluate('document.documentElement.scrollWidth')<=390
    # different model: ask, continue once, stop asking, turn the check back on
    w=b.new_page(viewport={'width':1280,'height':860}); w.on('pageerror',lambda e:errs.append(str(e))); w.add_init_script(INIT+'fb.model=0x11;fb.tables[0].set([13,0,0,0],53*4);fb.tables[0].set([0,64,0,0],59*4);window.before=fb.tables[0].slice();'); w.goto(U)
    esc=lambda pg:(pg.locator('.key[data-i="3"]').click(),pg.locator('#panel').get_by_role('button',name='Esc',exact=True).click())
    w.click('#connect'); w.wait_for_selector('#ask[open]'); w.wait_for_timeout(300); w.screenshot(path='/tmp/s_model.png'); w.click('#askNo'); esc(w); w.click('#commit'); w.wait_for_selector('#ask[open]'); assert w.evaluate('!fb.log.includes(3)')
    w.click('#askYes'); w.wait_for_selector('text=Saved and checked'); assert w.evaluate('fb.tables[0][15]')==41
    w.click('#undo'); w.wait_for_selector('text=previous settings are back'); assert w.evaluate('fb.tables[0].every((v,i)=>v===before[i])')
    w.reload(); w.click('#connect'); w.wait_for_selector('#ask[open]'); w.click('#askAlways'); w.wait_for_timeout(300); w.reload(); w.click('#connect'); w.wait_for_selector('text=Unconfirmed keyboard'); w.wait_for_timeout(400); assert not w.locator('#ask[open]').count()
    w.get_by_role('tab',name='Backup').click(); w.get_by_role('button',name='Turn the model check back on').click(); w.get_by_role('button',name='Continue with this keyboard').click(); w.wait_for_selector('#ask[open]')
    # a real Hi75C Pro with an unexpected model code and a few remapped keys is recognized without a question
    q=b.new_page(); q.add_init_script(INIT+'fb.model=0x00;for(let i=7;i<20;i++)fb.tables[0].set([0,0,0,44],i*4);'); q.goto(U); q.click('#connect'); q.wait_for_selector('text=Hi75C Pro connected'); q.wait_for_timeout(300); assert not q.locator('#ask[open]').count()
    # the Windows app path, with a stand-in for its USB side
    HOST=INIT.split("const L={}")[0]+"""Object.defineProperty(navigator,'hid',{value:undefined});const Ls=[];window.calls=[];window.chrome={webview:{addEventListener:(t,f)=>Ls.push(f),async postMessage(m){calls.push(m.cmd);const un=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));let r=null,err;try{if(m.cmd==='list')r=['kb1'];if(m.cmd==='licenses')r='MIT License';if(m.cmd==='send'){const b=un(m.data);if(b.length!==520)throw Error('size');await fb.sendFeatureReport(b[0],b.slice(1))}if(m.cmd==='receive')r=[...new Uint8Array((await fb.receiveFeatureReport()).buffer)].map(v=>v.toString(16).toUpperCase().padStart(2,'0')).join('')}catch(e){err=e.message}window.emit(err?{n:m.n,error:err}:{n:m.n,result:r})}}};window.emit=d=>setTimeout(()=>Ls.forEach(f=>f({data:d})),1);"""
    n=b.new_page(viewport={'width':1280,'height':860}); n.on('pageerror',lambda e:errs.append(str(e))); n.add_init_script(HOST); n.goto(U); n.wait_for_selector('text=Hi75C Pro connected')
    esc(n); assert n.evaluate("calls.includes('dirty')"); n.click('#commit'); n.wait_for_selector('text=Saved and checked'); assert n.evaluate('fb.tables[0][15]')==41
    n.get_by_role('tab',name='Lights').click(); n.get_by_role('radio',name='Snake').click(); cfg=n.evaluate('[...fb.config]'); n.click('#commit'); n.wait_for_timeout(900); assert n.evaluate('fb.config[10]')==10; n.wait_for_timeout(200); n.screenshot(path='/tmp/s_undo.png'); n.click('#undo'); n.wait_for_timeout(900); assert n.evaluate('[...fb.config]')==cfg
    n.evaluate("emit({event:'disconnect',id:'kb1'})"); n.wait_for_selector('text=No keyboard connected'); n.evaluate("emit({event:'connect',id:'kb1'})"); n.wait_for_selector('text=Hi75C Pro connected')
    n.get_by_role('tab',name='Backup').click(); n.get_by_role('button',name='Licenses').click(); n.wait_for_selector('text=MIT License')
    print('ERRORS',errs); b.close()
print('ui ok')
