// Reduced geometric transport: use the actual fibre centreline in tile-local cm.
// Ray/fibre intersection is geometric. Absorption, re-emission and trapping use
// illustrative reference parameters, not a calibrated yield for this detector.
const dot = (a,b) => a.reduce((sum,x,i)=>sum+x*b[i],0);
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const add = (a,b,t) => a.map((x,i)=>x+t*b[i]);
const clamp = x => Math.max(0,Math.min(1,x));

// Entry distance into a finite cylindrical fibre segment (including end caps).
export function rayFibreHit(origin, direction, length, a, b, radius) {
  const axis=sub(b,a), offset=sub(origin,a), aa=dot(axis,axis);
  if(aa<1e-12)return null;
  const ad=dot(axis,direction), ao=dot(axis,offset);
  const A=aa-ad*ad, B=aa*dot(offset,direction)-ao*ad;
  const C=aa*dot(offset,offset)-ao*ao-radius*radius*aa;
  const candidates=[];
  const disc=B*B-A*C;
  if(A>1e-12 && disc>=0) {
    const t=(-B-Math.sqrt(disc))/A, along=(ao+t*ad)/aa;
    if(t>=0 && t<=length && along>=0 && along<=1)candidates.push({distance:t,along});
  }
  for(const [point,along] of [[a,0],[b,1]]) {
    const oc=sub(origin,point), projection=dot(oc,direction);
    const d=projection*projection-dot(oc,oc)+radius*radius;
    if(d<0)continue;
    const t=-projection-Math.sqrt(d);
    if(t>=0 && t<=length)candidates.push({distance:t,along});
  }
  return candidates.sort((x,y)=>x.distance-y.distance)[0] || null;
}

export function collectFibre(path, points, radius, random) {
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+Math.hypot(...sub(points[i],points[i-1])));
  for(let j=1;j<path.length;j++) {
    const start=path[j-1], end=path[j], delta=sub(end.position,start.position);
    const length=Math.hypot(...delta);
    if(length<1e-9)continue;
    const direction=delta.map(x=>x/length);
    let best=null;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i];
      // Cheap segment bounding boxes reject most tests before the cylinder math.
      if(a.some((_,k)=>Math.max(start.position[k],end.position[k])<Math.min(a[k],b[k])-radius || Math.min(start.position[k],end.position[k])>Math.max(a[k],b[k])+radius))continue;
      const hit=rayFibreHit(start.position,direction,length,a,b,radius);
      if(hit && (!best || hit.distance<best.distance))best={...hit,index:i};
    }
    if(!best)continue;
    const position=add(start.position,direction,best.distance);
    const timeNs=start.timeNs+(end.timeNs-start.timeNs)*best.distance/length;
    const along=lengths[best.index-1]+best.along*(lengths[best.index]-lengths[best.index-1]);
    // A visible sample assumes an absorption at the intercepted core. Not every
    // real crossing is absorbed: the spectrum, dye and coupling are unmeasured.
    const emissionNs=timeNs-7*Math.log1p(-random());
    const cosine=2*random()-1; // isotropic re-emission relative to the local axis
    const trapped=Math.abs(cosine)>1.49/1.59; // reference meridional TIR cone
    const sign=cosine<0?-1:1;
    const tangent=sub(points[best.index],points[best.index-1]);
    const axis=tangent.map(x=>x/Math.hypot(...tangent));
    const reference=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0];
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const perpendicular=cross(axis,reference);
    const basis=perpendicular.map(x=>x/Math.hypot(...perpendicular));
    const second=cross(axis,basis),azimuth=random()*Math.PI*2;
    const emissionDirection=axis.map((x,k)=>cosine*x+Math.sqrt(1-cosine*cosine)*(Math.cos(azimuth)*basis[k]+Math.sin(azimuth)*second[k]));
    const speed=29.9792458/1.59*Math.abs(cosine);
    const distance=sign<0?along:lengths.at(-1)-along;
    return {path:[...path.slice(0,j),{position,timeNs}],position,timeNs,emissionNs,
      trapped,sign,along,totalLength:lengths.at(-1),speed,
      arrivalNs:trapped?emissionNs+distance/speed:Infinity,
      emissionDirection};
  }
  return null;
}

export function pointOnFibre(points, fraction) {
  const distances=[0];
  for(let i=1;i<points.length;i++)distances.push(distances.at(-1)+Math.hypot(...sub(points[i],points[i-1])));
  const target=clamp(fraction)*distances.at(-1);
  for(let i=1;i<points.length;i++)if(target<=distances[i])return add(points[i-1],sub(points[i],points[i-1]),(target-distances[i-1])/(distances[i]-distances[i-1]||1));
  return points.at(-1);
}
