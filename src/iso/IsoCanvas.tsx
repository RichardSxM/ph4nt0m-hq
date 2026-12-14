import { useEffect, useRef, useState } from "react";
import { IsoScene } from "./IsoScene";
import { look, LOOK_EVENT } from "./looks";

/** Mounts the isometric office, and rebuilds it when the look changes. The scene reads live state from the stores. */
export function IsoCanvas() {
  const host = useRef<HTMLDivElement>(null);
  const [lookId, setLookId] = useState(look.id);
  useEffect(() => {
    const onLook = () => setLookId(look.id);
    window.addEventListener(LOOK_EVENT, onLook);
    return () => window.removeEventListener(LOOK_EVENT, onLook);
  }, []);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const scene = new IsoScene();
    void scene.init(el);
    return () => scene.destroy();
  }, [lookId]);
  return <div ref={host} className="fixed inset-0" aria-label="Isometric view of the PH4NT0M HQ office" role="img" />;
}
