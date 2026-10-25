// D3 uses clockwise outer rings on the sphere; fix winding without moving vertices.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dist/assets/d3.min.js'),'utf8'),context);
const data=JSON.parse(fs.readFileSync(0,'utf8'));
for(const snapshot of data.safeSnapshots)for(const feature of snapshot.features){
 const g=feature.geometry,polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
 for(const coordinates of polygons){
  if(context.d3.geoArea({type:'Polygon',coordinates})>Math.PI*2)coordinates.forEach(ring=>ring.reverse());
 }
}
process.stdout.write(JSON.stringify(data));
