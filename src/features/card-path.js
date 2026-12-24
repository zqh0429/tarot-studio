// A single arc for every deck size. Drawing and hit testing use inverse coordinates.
export function fanAngle(index,count,limit){
  return count<2 ? 0 : (2*index/(count-1)-1)*limit;
}
export function fanIndex(angle,count,limit){
  return Math.max(0, Math.min(count-1, Math.round((angle/limit+1)*(count-1)/2)));
}
