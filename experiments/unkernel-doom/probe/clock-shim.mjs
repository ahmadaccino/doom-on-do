// Workers can return epoch-based performance.now(), and zero in module scope.
// Start a relative clock only when an event time is available.
let start;
const epoch=now=>{if(start===undefined&&now>0)start=now;return start??now;};
export const performance={
 now(){const n=Date.now();return n-epoch(n)+1;},
 get timeOrigin(){return epoch(Date.now());}
};
