// Centralized viewport constants. Don't redefine in tests; import from here.
// The values mirror what real users hit per our analytics: desktop laptop,
// 11" tablet, modern flagship phone. Keep this list short on purpose.

export type ViewportName = 'desktop' | 'tablet' | 'mobile';

export interface Viewport {
  name: ViewportName;
  width: number;
  height: number;
}

export const VIEWPORTS: Record<ViewportName, Viewport> = {
  desktop: { name: 'desktop', width: 1440, height: 900 },
  tablet: { name: 'tablet', width: 834, height: 1194 },
  mobile: { name: 'mobile', width: 390, height: 844 },
};

export const ALL_VIEWPORTS: Viewport[] = Object.values(VIEWPORTS);
