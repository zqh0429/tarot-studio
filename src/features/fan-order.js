// A raised preview stays woven into its neighbours. Only a dealt card leaves the fan.
export function fanLayer(index, dealtSlot = -1) {
  return String(dealtSlot < 0 ? index + 1 : 100 + dealtSlot);
}
