export type DeviceId = "desktop" | "tablet" | "mobile";
export type Device = { id: DeviceId; label: string; width: number; height: number; scale: number; mobile: boolean; ua?: string };
export const DEVICES: Device[] = [
  { id: "desktop", label: "Desktop (1440 wide)", width: 1440, height: 900, scale: 1, mobile: false },
  { id: "tablet", label: "Tablet (820 wide)", width: 820, height: 1180, scale: 1.5, mobile: true, ua: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
  { id: "mobile", label: "Mobile (390 wide)", width: 390, height: 844, scale: 2, mobile: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" },
];
export const MAX_PAGE_HEIGHT = 12000;
export const deviceById = (id: unknown) => DEVICES.find(d => d.id === id) ?? DEVICES[0];
