import '@testing-library/jest-dom/vitest'

// jsdom hides popovers but cannot show them yet.
HTMLElement.prototype.showPopover ??= function (this: HTMLElement) { this.removeAttribute('popover') }
