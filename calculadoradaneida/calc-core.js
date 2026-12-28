(function(root,factory){const api=factory();if(typeof module!=='undefined')module.exports=api;root.NeidaCalc=api;})(typeof self!=='undefined'?self:this,function(){
const RECIPES=[
{name:'Leite em pó com creme de avelã',items:[['Leite condensado',300,'g'],['Creme de leite',200,'g'],['Leite integral',450,'ml'],['Leite em pó',80,'g'],['Liga neutra',10,'g'],['Creme de avelã',160,'g']]},
{name:'Morango cremoso',items:[['Leite condensado',280,'g'],['Creme de leite',200,'g'],['Leite integral',350,'ml'],['Morangos limpos',300,'g'],['Leite em pó',50,'g'],['Açúcar',10,'g'],['Liga neutra',10,'g']]},
{name:'Paçoca cremosa',items:[['Leite condensado',260,'g'],['Creme de leite',200,'g'],['Leite integral',500,'ml'],['Paçoca esfarelada',180,'g'],['Leite em pó',50,'g'],['Liga neutra',10,'g']]},
{name:'Biscoito de chocolate com recheio',items:[['Leite condensado',300,'g'],['Creme de leite',200,'g'],['Leite integral',480,'ml'],['Leite em pó',40,'g'],['Biscoito chocolate c/ recheio',170,'g'],['Liga neutra',10,'g']]},
{name:'Romeu e Julieta — queijo com goiabada',items:[['Leite condensado',260,'g'],['Creme de leite',200,'g'],['Leite integral',430,'ml'],['Queijo minas padrão ralado',120,'g'],['Leite em pó',30,'g'],['Liga neutra',10,'g'],['Goiabada cremosa',150,'g']]},
{name:'Chocolate maltado crocante',items:[['Leite condensado',280,'g'],['Creme de leite',200,'g'],['Leite integral',540,'ml'],['Leite em pó',40,'g'],['Chocolate maltado crocante',130,'g'],['Liga neutra',10,'g']]},
{name:'Maracujá trufado',items:[['Leite condensado',320,'g'],['Creme de leite',180,'g'],['Leite integral',300,'ml'],['Suco concentrado de maracujá',150,'ml'],['Leite em pó',40,'g'],['Liga neutra',10,'g'],['Chocolate branco',160,'g'],['Creme de leite para ganache',40,'g']]},
{name:'Coco com chocolate',items:[['Leite condensado',300,'g'],['Creme de leite',180,'g'],['Leite integral',360,'ml'],['Leite de coco',150,'ml'],['Coco ralado',80,'g'],['Liga neutra',10,'g'],['Chocolate meio amargo',120,'g']]},
{name:'Wafer de chocolate',items:[['Leite condensado',300,'g'],['Creme de leite',200,'g'],['Leite integral',460,'ml'],['Leite em pó',40,'g'],['Wafer de chocolate',190,'g'],['Liga neutra',10,'g']]},
{name:'Mousse de limão',items:[['Leite condensado',340,'g'],['Creme de leite',220,'g'],['Leite integral',450,'ml'],['Suco de limão coado',100,'ml'],['Leite em pó',50,'g'],['Açúcar',30,'g'],['Liga neutra',10,'g']]}];
const num=v=>{const n=typeof v==='string'?Number(v.replace(',','.')):Number(v);return Number.isFinite(n)?n:NaN};
function calculate(input){
 const errors=[];
 const items=(input.items||[]).map(it=>{
   const used=num(it.used),pack=num(it.packSize),price=num(it.packPrice);
   if(!(used>=0)||!(pack>0)||!(price>=0))errors.push('Confira ingrediente: '+(it.name||''));
   const cost=errors.length?0:used/pack*price;
   return {...it,used,packSize:pack,packPrice:price,cost};
 });
 const nonneg=(v,label)=>{const n=v===''||v==null?0:num(v);if(!(n>=0))errors.push(label+' inválido');return n||0};
 const packaging=nonneg(input.packaging,'Embalagens'),extras=nonneg(input.extras,'Outras despesas');
 const yieldQty=num(input.yieldQty),soldQty=num(input.soldQty),price=num(input.price),feePct=nonneg(input.feePct,'Taxa');
 if(!(yieldQty>0))errors.push('Rendimento deve ser maior que zero');
 if(!(soldQty>=0)||soldQty>yieldQty)errors.push('Quantidade vendida não pode passar do rendimento');
 if(!(price>=0))errors.push('Preço inválido');
 if(feePct>=100)errors.push('Taxa deve ser menor que 100%');
 const ingredients=items.reduce((s,i)=>s+i.cost,0),batchCost=ingredients+packaging+extras;
 const unitCost=yieldQty>0?batchCost/yieldQty:0,netPrice=price*(1-feePct/100);
 const revenue=price*soldQty,fees=revenue*feePct/100,result=revenue-fees-batchCost;
 const unitResult=netPrice-unitCost,margin=price>0?unitResult/price*100:0,markup=unitCost>0?unitResult/unitCost*100:0;
 const breakEven=netPrice>0?Math.ceil(batchCost/netPrice):null;
 const desired=num(input.desiredMargin);
 const suggested=(desired>=0&&desired+feePct<100)?unitCost/(1-(desired+feePct)/100):null;
 return {errors,items,ingredients,packaging,extras,batchCost,unitCost,revenue,fees,result,unitResult,margin,markup,breakEven,suggestedPrice:suggested};
}
return {RECIPES,calculate};
});
