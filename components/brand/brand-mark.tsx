import Image from "next/image";

// The PortifyBD icon (cap + P + briefcase). Use this instead of the old blue "P" square.
export default function BrandMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return <Image src="/icon-192.png" alt="" width={size} height={size} priority className={`shrink-0 object-contain ${className}`} style={{ width: size, height: size }} />;
}
