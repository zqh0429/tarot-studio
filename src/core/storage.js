const memory = {};
function get(k, f) {
  try {
    const v = localStorage.getItem('arcana.' + k);
    return v === null ? (memory[k] ?? f) : JSON.parse(v);
  } catch {
    return memory[k] ?? f;
  }
}
function put(k, v) {
  memory[k] = v;
  try {
    localStorage.setItem('arcana.' + k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export { get, put };
