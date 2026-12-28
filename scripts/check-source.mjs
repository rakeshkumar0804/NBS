import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const files=readdirSync('dist').filter(f=>f.endsWith('.js')).map(f=>'dist/'+f);
const html=readFileSync('dist/index.html','utf8');
// DOM-parse check: tokenise tags/attributes properly instead of regexing
// ids out of raw text. A malformed attribute (e.g. class="next-brief>)
// swallows following markup in a real parser and silently eats ids, so
// unquoted/unterminated attribute values and mismatched tags fail here,
// and interface IDs come only from successfully parsed tags.
const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const RAW=new Set(['script','style','textarea','title']);
export function parseHtmlIds(source){
 const ids=[],stack=[];let i=0;
 const lineAt=pos=>source.slice(0,pos).split('\n').length;
 while(i<source.length){
  const lt=source.indexOf('<',i);if(lt<0)break;
  if(source.startsWith('<!--',lt)){const end=source.indexOf('-->',lt+4);assert.ok(end>=0,`unterminated comment at line ${lineAt(lt)}`);i=end+3;continue;}
  if(source.startsWith('<!',lt)||source.startsWith('<?',lt)){const end=source.indexOf('>',lt);assert.ok(end>=0,`unterminated declaration at line ${lineAt(lt)}`);i=end+1;continue;}
  const close=/^<\/([a-zA-Z][\w-]*)\s*>/.exec(source.slice(lt));
  if(close){
   const name=close[1].toLowerCase();
   // Optional-close elements (li/p/option/tr/td) may be implicitly closed.
   while(stack.length&&stack.at(-1)!==name&&['li','p','option','tr','td','th'].includes(stack.at(-1)))stack.pop();
   assert.equal(stack.pop(),name,`mismatched closing </${name}> at line ${lineAt(lt)} (open: ${stack.at(-1)||'none'})`);
   i=lt+close[0].length;continue;
  }
  const open=/^<([a-zA-Z][\w-]*)/.exec(source.slice(lt));
  assert.ok(open,`malformed tag at line ${lineAt(lt)}: ${source.slice(lt,lt+40)}`);
  const name=open[1].toLowerCase();let j=lt+open[0].length,selfClose=false;
  for(;;){
   while(j<source.length&&/\s/.test(source[j]))j++;
   if(source.startsWith('/>',j)){selfClose=true;j+=2;break;}
   if(source[j]==='>'){j++;break;}
   assert.ok(j<source.length,`unterminated <${name}> at line ${lineAt(lt)}`);
   const attr=/^[^\s"'<>/=]+/.exec(source.slice(j));
   assert.ok(attr,`malformed attribute in <${name}> at line ${lineAt(j)}: ${source.slice(j,j+40)}`);
   const attrName=attr[0].toLowerCase();j+=attr[0].length;
   while(j<source.length&&/\s/.test(source[j]))j++;
   if(source[j]==='='){
    j++;while(j<source.length&&/\s/.test(source[j]))j++;
    const quote=source[j];
    assert.ok(quote==='"'||quote==="'",`unquoted attribute ${attrName} in <${name}> at line ${lineAt(j)}`);
    const end=source.indexOf(quote,j+1);
    assert.ok(end>=0,`unterminated attribute ${attrName} in <${name}> at line ${lineAt(j)}`);
    const value=source.slice(j+1,end);
    assert.ok(!value.includes('<'),`attribute ${attrName} in <${name}> swallows markup at line ${lineAt(j)}: ${value.slice(0,60)}`);
    if(attrName==='id')ids.push(value);
    j=end+1;
   }
  }
  if(RAW.has(name)&&!selfClose){
   const end=source.toLowerCase().indexOf('</'+name,j);
   assert.ok(end>=0,`unterminated <${name}> at line ${lineAt(lt)}`);
   stack.push(name);i=end;continue;
  }
  if(!VOID.has(name)&&!selfClose)stack.push(name);
  i=j;
 }
 assert.deepEqual(stack,[],`unclosed elements: ${stack.join(', ')}`);
 return ids;
}
const isMain=process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href;
const parsedIds=isMain?parseHtmlIds(html):[],ids=new Set(parsedIds);
assert.equal(ids.size,parsedIds.length,'Duplicate HTML IDs');
if(isMain)for(const file of files){const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);const source=readFileSync(file,'utf8');for(const m of source.matchAll(/from\s+['"](\.\.?\/[^'"]+)['"]/g))assert.ok(existsSync(resolve(dirname(file),m[1].split('?')[0])),`${file}: missing ${m[1]}`);for(const m of source.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.has(m[1]),`${file}: missing DOM node ${m[1]}`);}
if(isMain)console.log(`Checked ${files.length} modules, local imports and ${ids.size} interface IDs (DOM-parsed).`);
