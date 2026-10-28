// Narrow declaration for the existing jsdom dependency used by the test setup.
declare module "jsdom" {
  export class JSDOM {
    constructor(html?: string, options?: { url?: string });
    readonly window: { readonly localStorage: Storage };
  }
}
