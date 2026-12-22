import { useEffect, useState } from "react";
import { Download } from "lucide-react";

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export default function InstallButton() {
  const [deferred, setDeferred] = useState(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [iosHelp, setIosHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!deferred && !isIos())) return null;

  async function install() {
    if (!deferred) return setIosHelp((v) => !v);
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  }

  return (
    <>
      <button className="install-btn" onClick={install}>
        <Download size={16} /> Install app
      </button>
      {iosHelp && <p className="install-help">Tap Share, then "Add to Home Screen".</p>}
    </>
  );
}