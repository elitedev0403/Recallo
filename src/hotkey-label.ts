/** A key combination as people write it: "Control+Alt+S" becomes "Ctrl+Alt+S". */
export const hotkeyLabel = (accelerator: string): string =>
  accelerator.replace('Control', 'Ctrl').replace('Super', 'Win').replace('Return', 'Enter')
