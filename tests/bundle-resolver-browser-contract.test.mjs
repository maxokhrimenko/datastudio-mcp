import test from 'node:test';
import assert from 'node:assert/strict';
import {RESOLVER} from './native.mjs';

const R=Function(`${RESOLVER}\nreturn R`)();

// Two rebuilds of the ES6 bundle expose the same behaviour under different minified names.
const BUILDS={
  'a':{field:'Va',type:'Fe',reset:'sta',apply:'me',layers:'joa',meta:'ld',tree:'wc',
    serializer:'fe',unions:'Abc',enum:'QF',args:['Ja','tv'],context:'uc'},
  'b':{field:'Wb',type:'Ge',reset:'tua',apply:'ne',layers:'kpa',meta:'md',tree:'xc',
    serializer:'ge',unions:'Bcd',enum:'RG',args:['Ka','uv'],context:'vc'},
};

function build(n,extra={}){
  const schema={[n.field]:Function('a',
    'if(this.isDummy()||typeof a!=="string"||!a)return null;'
    +`var b=Object.prototype.hasOwnProperty,c;return (c=b.call(this.te.concepts,a)?this.te.concepts[a]:void 0)!=null?c:{name:a}`)};
  schema.isDummy=()=>false;schema.te={concepts:{}};
  const field={isBoolean:Function(`return this.${n.type}()===3`),[n.type]:()=>6};
  const actions={
    [n.reset]:Function('a','/* a.syncBehaviorsState(!1,!0) */return ["reset",a]'),
    [n.apply]:Function('a,b,c,d','/* g=a.getBehavior(b); "lego-change-date-range" */return ["apply",a,b,c]'),
    canReset:()=>true,
  };
  const state={
    getValue:Function('a','a=lookup(this,a,current(this,a));return a'),
    [n.layers]:Function('a','return lookup(this,a,all(this,a))'),
  };
  // ES6 class methods: source starts with the method name; the serializer has an alias
  // with the same body, and getDatasourceIds passes the tree through a module function too.
  const Model=Function('serialize','wrap','ids',`return class{
    constructor(){this.${n.tree}={queries:[{datasourceId:'ds'}],joins:[]}}
    getDatasourceIds(){return ids(this.${n.tree})}
    ${n.serializer}(){return wrap(serialize(this.${n.tree}))}
    alias(){return wrap(serialize(this.${n.tree}))}
  }`)(tree=>({blockDatasource:{tree}}),value=>value,tree=>tree.queries.map(q=>q.datasourceId));
  const types={1:'INNER_JOIN',2:'FULL_OUTER_JOIN',3:'LEFT_OUTER_JOIN',4:'RIGHT_OUTER_JOIN',5:'UNION',
    101:'CROSS_JOIN',mgb:1,fgb:2,Ngb:3,Bhb:4,Thb:5,nia:101};
  const Selector=Function('flags','types',`return class{constructor(a){this.${n.enum}=types;`
    +`this.${n.unions}=flags.unionsEnabled();this.Z9="Unions and joins cannot be used together in a blend."}}`)(
    {unionsEnabled:()=>true},types);
  const [first,second]=n.args;
  const combiner=Function('a,b',
    'var e=new Map,f=[];for(let k of a){'
    +`let n,p,q=[...((n=k.${first})!=null?n:[]),...((p=k.${second})!=null?p:[])];`
    +`f.push((...u)=>{var v=q.map(w=>u[e.get(w)+1]);k.${n.context}&&v.unshift(u[0]);return k.callback(...v)});}`);
  return {schema,field,actions,state,model:new Model(),selector:new Selector(),
    service:{[n.meta]:{getMeta:id=>id}},exports:{combiner,Selector,...extra}};
}

for(const [name,names] of Object.entries(BUILDS)){
  test(`resolves every capability by behaviour in build ${name}`,()=>{
    const live=build(names);
    globalThis.window={default_datastudio:live.exports};
    try{
      assert.deepEqual(R.schemaField(live.schema,'revenue'),{name:'revenue'});
      assert.equal(R.fieldType(live.field),6);
      assert.equal(R.member('stateAction.reset',live.actions),names.reset);
      assert.equal(R.member('stateAction.apply',live.actions),names.apply);
      assert.equal(R.layersMember(live.state),names.layers);
      assert.equal(R.metadataKey(live.service),names.meta);
      assert.deepEqual(R.blendTree(live.model).queries,[{datasourceId:'ds'}]);
      // Aliases with identical bodies are one candidate; either name is correct.
      assert.ok([names.serializer,'alias'].includes(R.serializerMember(live.model)));
      assert.deepEqual(R.serializeBlend(live.model).blockDatasource.tree.joins,[]);
      assert.equal(R.unionsKey(live.selector),names.unions);
      assert.deepEqual(R.joinTypes(live.selector),{INNER_JOIN:1,FULL_OUTER_JOIN:2,LEFT_OUTER_JOIN:3,
        RIGHT_OUTER_JOIN:4,UNION:5,CROSS_JOIN:101});
      assert.deepEqual(R.ruleShape(),{arguments:names.args,context:names.context});
    }finally{delete globalThis.window}
  });
}

test('ambiguity and absence fail naming the contract instead of guessing',()=>{
  const live=build(BUILDS.b);
  live.actions.other=Function('a','/* a.syncBehaviorsState(!1,!0); differs */return a');
  globalThis.window={default_datastudio:{}};
  try{
    assert.throws(()=>R.member('stateAction.reset',live.actions),
      /NATIVE_CONTRACT_CHANGED\[stateAction\.reset\]: 2 candidates/);
    assert.throws(()=>R.ruleShape(),/NATIVE_CONTRACT_CHANGED\[propertyRuleCombiner\]: 0 candidates/);
    assert.throws(()=>R.schemaField({},'x'),/NATIVE_CONTRACT_CHANGED\[schema\.field\]: 0 candidates/);
  }finally{delete globalThis.window}
});

test('one function exported twice is one candidate; equal text under two objects is not',()=>{
  const live=build(BUILDS.b);
  globalThis.window={default_datastudio:{...live.exports,again:live.exports.combiner}};
  try{assert.equal(R.candidates('propertyRuleCombiner').length,1)}finally{delete globalThis.window}
  globalThis.window={default_datastudio:{...live.exports,
    copy:Function(`return (${live.exports.combiner})`)()}};
  try{assert.throws(()=>R.ruleShape(),/2 candidates/)}finally{delete globalThis.window}
});

test('resolves the viz loader, blend output builder, default theme and formula request',()=>{
  const vizLoader=Function('a,b,c',
    'return a.da.has(`${b}.${c}`)?a.da.get(`${b}.${c}`):null');
  const blendOut=Function('a,b',
    'var d=b.getDatasourceIds(),h=a.ld.getMeta(d[0]),s=`${c}_dv${k}`,x=b.sourceFieldName;return [h,s,x]');
  const theme=(font,color)=>({themeTextboxVisitedHyperLinkFillColor:{},themeSeriesColor:[],
    themePaletteColors:[],themeFillColor:{color},themeFontFamily:font});
  const classic=theme('Roboto','#FFFFFF');
  const specFn=Function('a,b',
    'var e=a.ld.getMeta(b);return {blend:void 0,bJ:[{datasourceId:b,revisionNumber:e?"1":"0",parameterOverrides:[]}]}');
  const fieldFn=Function('a','return Object.assign({},a,{name:a.name+"_validateField"})');
  globalThis.window={default_datastudio:{vizLoader,blendOut,classic,dark:theme('Google Sans Flex','#000000'),
    arial:theme('Arial','#F7F8F9'),specFn,fieldFn}};
  try{
    assert.equal(R.exported('vizRegistrationLoader'),vizLoader);
    assert.equal(R.exported('blendOutputSchemaBuilder'),blendOut);
    assert.equal(R.defaultTheme(),classic);
    const req=R.buildFormulaRequest('1 + 1','ds-example');
    assert.equal(req.formula,'1 + 1');
    assert.equal(req.name,'calc_validate_validateField');
    assert.deepEqual(req.bJ,[{datasourceId:'ds-example',revisionNumber:'0',parameterOverrides:[]}]);
  }finally{delete globalThis.window}
});
