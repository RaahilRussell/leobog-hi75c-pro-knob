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
    # wrong model stays locked
    w=b.new_page(); w.add_init_script(INIT+'fb.model=0x11;'); w.goto(U); w.click('#connect'); w.wait_for_selector('text=Unconfirmed keyboard'); w.locator('.key[data-i="3"]').click(); w.get_by_role('button',name='Esc',exact=True).last.click(); w.click('#commit'); w.wait_for_selector('text=Confirm the keyboard model'); assert w.evaluate('!fb.log.includes(3)')
    print('ERRORS',errs); b.close()
print('ui ok')
