// Pure prototype; not connected to live combat or persistence.
export function beginDefense({token, opensAt, closesAt, mode}) {
  if (!token || !Number.isFinite(opensAt) || !Number.isFinite(closesAt) || closesAt <= opensAt || !['dodge','parry'].includes(mode)) throw new TypeError('Invalid defense window');
  return Object.freeze({token, opensAt, closesAt, mode, resolved:false});
}
export function resolveDefense(window, {token, now, cancel=false}) {
  if (!window || window.resolved || token !== window.token || !Number.isFinite(now)) return {window, outcome:'ignored', counter:false};
  const outcome = cancel ? 'cancelled' : now < window.opensAt ? 'early' : now > window.closesAt ? 'late' : window.mode;
  return {window:Object.freeze({...window,resolved:true}), outcome, counter:outcome==='parry'};
}
