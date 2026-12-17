// Loads page scripts the way native_script() runs them: with the real resolver R in scope.
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL(`../src/datastudio_mcp/${file}`,import.meta.url),'utf8');
export const RESOLVER=read('bundle.py').match(/RESOLVER = r"""([\s\S]*?)"""/)[1];
export const compile=script=>Function(`${RESOLVER}\nreturn (${script})`)();
export const script=(file,name)=>read(file).match(new RegExp(`${name} = r?"""([\\s\\S]*?)"""`))[1];
export const load=(file,name)=>compile(script(file,name));

// Fakes carry the behaviour R resolves by, under arbitrary minified names.
export const schemaOf=field=>({Va(a){/* var b=Object.prototype.hasOwnProperty; b.call(this.te.concepts,a)?this.te.concepts[a]:void 0 */return field(a)}});
export const fieldOf=(valid,type=0)=>({isValid:()=>valid,isBoolean(){return this.Xq()===3},Xq:()=>type});
export function propertyRuleCombiner(a,b){
  // Mirrors the native combiner's text: arguments = Ja ++ tv, uc prepends context.
  var e=new Map,f=[];for(let k of a){let n,p,q=[...((n=k.Ja)!=null?n:[]),...((p=k.tv)!=null?p:[])];
    f.push((...u)=>{var v=q.map(w=>u[e.get(w)+1]);k.uc&&v.unshift(u[0]);return k.callback(...v)})}
  return f;
}
