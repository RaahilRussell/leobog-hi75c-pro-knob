// [matrix, x, y, w, label, KeyboardEvent.code]
export const LAYOUT = [
[0,0,0,1,'Esc','Escape'],[12,2,0,1,'F1','F1'],[18,3,0,1,'F2','F2'],[24,4,0,1,'F3','F3'],[30,5,0,1,'F4','F4'],[36,6.5,0,1,'F5','F5'],[42,7.5,0,1,'F6','F6'],[48,8.5,0,1,'F7','F7'],[54,9.5,0,1,'F8','F8'],[60,11,0,1,'F9','F9'],[66,12,0,1,'F10','F10'],[72,13,0,1,'F11','F11'],[78,14,0,1,'F12','F12'],[84,15.25,0,1,'Knob','AudioVolumeMute'],
[1,0,1.25,1,'`','Backquote'],[7,1,1.25,1,'1','Digit1'],[13,2,1.25,1,'2','Digit2'],[19,3,1.25,1,'3','Digit3'],[25,4,1.25,1,'4','Digit4'],[31,5,1.25,1,'5','Digit5'],[37,6,1.25,1,'6','Digit6'],[43,7,1.25,1,'7','Digit7'],[49,8,1.25,1,'8','Digit8'],[55,9,1.25,1,'9','Digit9'],[61,10,1.25,1,'0','Digit0'],[67,11,1.25,1,'-','Minus'],[73,12,1.25,1,'=','Equal'],[79,13,1.25,2,'Backspace','Backspace'],[85,15.25,1.25,1,'Del','Delete'],
[2,0,2.25,1.5,'Tab','Tab'],[8,1.5,2.25,1,'Q','KeyQ'],[14,2.5,2.25,1,'W','KeyW'],[20,3.5,2.25,1,'E','KeyE'],[26,4.5,2.25,1,'R','KeyR'],[32,5.5,2.25,1,'T','KeyT'],[38,6.5,2.25,1,'Y','KeyY'],[44,7.5,2.25,1,'U','KeyU'],[50,8.5,2.25,1,'I','KeyI'],[56,9.5,2.25,1,'O','KeyO'],[62,10.5,2.25,1,'P','KeyP'],[68,11.5,2.25,1,'[','BracketLeft'],[74,12.5,2.25,1,']','BracketRight'],[80,13.5,2.25,1.5,'\\','Backslash'],[86,15.25,2.25,1,'End','End'],
[3,0,3.25,1.75,'Caps','CapsLock'],[9,1.75,3.25,1,'A','KeyA'],[15,2.75,3.25,1,'S','KeyS'],[21,3.75,3.25,1,'D','KeyD'],[27,4.75,3.25,1,'F','KeyF'],[33,5.75,3.25,1,'G','KeyG'],[39,6.75,3.25,1,'H','KeyH'],[45,7.75,3.25,1,'J','KeyJ'],[51,8.75,3.25,1,'K','KeyK'],[57,9.75,3.25,1,'L','KeyL'],[63,10.75,3.25,1,';','Semicolon'],[69,11.75,3.25,1,"'",'Quote'],[81,12.75,3.25,2.25,'Enter','Enter'],[87,15.25,3.25,1,'PgUp','PageUp'],
[4,0,4.25,2.25,'Shift','ShiftLeft'],[10,2.25,4.25,1,'Z','KeyZ'],[16,3.25,4.25,1,'X','KeyX'],[22,4.25,4.25,1,'C','KeyC'],[28,5.25,4.25,1,'V','KeyV'],[34,6.25,4.25,1,'B','KeyB'],[40,7.25,4.25,1,'N','KeyN'],[46,8.25,4.25,1,'M','KeyM'],[52,9.25,4.25,1,',','Comma'],[58,10.25,4.25,1,'.','Period'],[64,11.25,4.25,1,'/','Slash'],[70,12.25,4.25,1.75,'Shift','ShiftRight'],[82,14.25,4.5,1,'↑','ArrowUp'],[88,15.25,4.25,1,'PgDn','PageDown'],
[5,0,5.25,1.25,'Ctrl','ControlLeft'],[11,1.25,5.25,1.25,'Win','MetaLeft'],[17,2.5,5.25,1.25,'Alt','AltLeft'],[35,3.75,5.25,6.25,'Space','Space'],[53,10,5.25,1,'Alt','AltRight'],[59,11,5.25,1,'Fn',''],[65,12,5.25,1,'Ctrl','ControlRight'],[77,13.25,5.5,1,'←','ArrowLeft'],[83,14.25,5.5,1,'↓','ArrowDown'],[89,15.25,5.5,1,'→','ArrowRight']];
const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((l, i) => [4 + i, l]);
const nums = [...'1234567890'].map((l, i) => [30 + i, l]);
export const GROUPS = [
['Common',[[41,'Esc'],[43,'Tab'],[57,'Caps Lock'],[44,'Space'],[40,'Enter'],[42,'Backspace'],[76,'Delete'],[73,'Insert'],[70,'Print Screen'],[71,'Scroll Lock'],[72,'Pause'],[101,'Menu']]],
['Navigation',[[80,'←'],[81,'↓'],[82,'↑'],[79,'→'],[74,'Home'],[77,'End'],[75,'Page Up'],[78,'Page Down']]],
['Media',[[0x10e2,'Mute'],[0x10ea,'Volume down'],[0x10e9,'Volume up'],[0x10cd,'Play or pause'],[0x10b6,'Previous track'],[0x10b5,'Next track'],[0x1192,'Calculator'],[0x1070,'Screen dimmer'],[0x106f,'Screen brighter']]],
['Modifiers',[[224,'Left Ctrl'],[225,'Left Shift'],[226,'Left Alt'],[227,'Left Win'],[228,'Right Ctrl'],[229,'Right Shift'],[230,'Right Alt'],[231,'Right Win']]],
['Letters',letters],['Numbers',nums],
['Symbols',[[53,'`'],[45,'-'],[46,'='],[47,'['],[48,']'],[49,'\\'],[51,';'],[52,"'"],[54,','],[55,'.'],[56,'/']]],
['Function keys',Array.from({length:12},(_,i)=>[58+i,'F'+(i+1)])]];
const NAMES = new Map(GROUPS.flatMap(g => g[1]));
const CODES = {Insert:73,Home:74,PrintScreen:70,ScrollLock:71,Pause:72,ContextMenu:101,MetaRight:231};
const STOCKCODE = {Escape:41,Backquote:53,Minus:45,Equal:46,Backspace:42,Delete:76,Tab:43,BracketLeft:47,BracketRight:48,Backslash:49,End:77,CapsLock:57,Semicolon:51,Quote:52,Enter:40,PageUp:75,ShiftLeft:225,Comma:54,Period:55,Slash:56,ShiftRight:229,ArrowUp:82,PageDown:78,ControlLeft:224,MetaLeft:227,AltLeft:226,Space:44,AltRight:230,ControlRight:228,ArrowLeft:80,ArrowDown:81,ArrowRight:79};
export function usageFromCode(c) {
  if (/^Key/.test(c)) return 4 + c.charCodeAt(3) - 65;
  if (/^Digit/.test(c)) return 30 + (+c[5] + 9) % 10;
  if (/^F([1-9]|1[0-2])$/.test(c)) return 57 + +c.slice(1);
  return STOCKCODE[c] ?? CODES[c];
}
export function encode(usage, mods = 0) {
  if (usage === 0x1192) return [2, 0, 1, 0x92];
  if (usage >= 0x1000) return [2, 0, 0, usage & 255];
  if (usage >= 224 && usage <= 231) return [0, mods | 1 << (usage - 224), 0, 0];
  return [0, mods, 0, usage];
}
const MODS = ['Ctrl','Shift','Alt','Win','Right Ctrl','Right Shift','Right Alt','Right Win'];
export function describe([t, m, x, u]) {
  if (t === 13) return 'Fn';
  if (t === 2) return NAMES.get(x === 1 ? 0x1100 | u : 0x1000 | u) || 'Media key';
  if (t) return 'Built-in';
  if (!m && u >= 224) return MODS[u - 224];
  const p = MODS.filter((_, i) => m & 1 << i); if (u) p.push(NAMES.get(u) || 'Key ' + u);
  return p.join(' + ') || 'Nothing';
}
export const EFFECTS = [[1,'Static'],[2,'Breathing'],[3,'Rainbow wave'],[4,'Spectrum'],[5,'Rain'],[7,'Ripple'],[8,'Starlight'],[10,'Snake'],[11,'Aurora'],[12,'Reactive'],[13,'Marquee'],[15,'Windmill'],[16,'Rain down'],[17,'Blossom'],[0,'Off']];
export const NOCOLOR = new Set([0,3,15,16,17]);
export const SLOTS = [['Red',[255,0,0]],['Green',[0,255,0]],['Blue',[0,0,255]],['Yellow',[255,255,0]],['Purple',[255,0,255]],['Cyan',[0,255,255]],['White',[255,255,255]]];

// Default layers for the on-screen demo, generated from the layout. Never written to a keyboard.
export function defaultLayers() {
  const base = new Uint8Array(512);
  for (const [i, , , , , code] of LAYOUT) base.set(i === 59 ? [13, 0, 0, 0] : i === 84 ? encode(0x10e2) : encode(usageFromCode(code)), i * 4);
  const fn = base.slice();
  [[12, 0x1070], [18, 0x106f], [48, 0x10b6], [54, 0x10cd], [60, 0x10b5], [66, 0x10e2], [72, 0x10ea], [78, 0x10e9]].forEach(([i, u]) => fn.set(encode(u), i * 4));
  return [base, fn];
}

// The key matrix identifies the board better than its model code. Fn sits at 59 on the Hi75C Pro,
// and even a heavily remapped board keeps most keys where they started.
export function layoutMatches(table) {
  const stock = defaultLayers()[0], at = (t, i) => t.slice(i * 4, i * 4 + 4).join();
  return table[59 * 4] === 13 && LAYOUT.filter(([i]) => at(table, i) === at(stock, i)).length >= 50;
}
