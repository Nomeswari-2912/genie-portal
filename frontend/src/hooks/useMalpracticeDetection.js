import { useEffect, useRef, useState } from "react";

export function useMalpracticeDetection({ onMalpractice, enabled = true }) {
  const [malpracticeEvents, setMalpracticeEvents] = useState([]);
  const lastCopyTimeRef = useRef(0);
  const lastPasteTimeRef = useRef(0);
  const copyCountRef = useRef(0);
  const pasteCountRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const handleCopy = (event) => {
      const now = Date.now();
      const timeSinceLastCopy = now - lastCopyTimeRef.current;
      
      // Detect rapid copying (potential cheating)
      if (timeSinceLastCopy < 2000) {
        copyCountRef.current += 1;
      } else {
        copyCountRef.current = 1;
      }
      lastCopyTimeRef.current = now;

      const malpracticeEvent = {
        type: "copy",
        timestamp: new Date().toISOString(),
        count: copyCountRef.current,
        timeSinceLastCopy,
      };

      setMalpracticeEvents((prev) => [...prev, malpracticeEvent]);
      onMalpractice?.(malpracticeEvent);
    };

    const handlePaste = (event) => {
      const now = Date.now();
      const timeSinceLastPaste = now - lastPasteTimeRef.current;
      
      // Detect rapid pasting (potential cheating)
      if (timeSinceLastPaste < 2000) {
        pasteCountRef.current += 1;
      } else {
        pasteCountRef.current = 1;
      }
      lastPasteTimeRef.current = now;

      const pastedText = event.clipboardData?.getData("text") || "";
      const malpracticeEvent = {
        type: "paste",
        timestamp: new Date().toISOString(),
        count: pasteCountRef.current,
        timeSinceLastPaste,
        pastedLength: pastedText.length,
      };

      setMalpracticeEvents((prev) => [...prev, malpracticeEvent]);
      onMalpractice?.(malpracticeEvent);
    };

    const handleContextMenu = (event) => {
      // Prevent right-click context menu during interview
      event.preventDefault();
      const malpracticeEvent = {
        type: "context_menu",
        timestamp: new Date().toISOString(),
      };
      setMalpracticeEvents((prev) => [...prev, malpracticeEvent]);
      onMalpractice?.(malpracticeEvent);
    };

    const handleKeyDown = (event) => {
      // Detect suspicious keyboard shortcuts
      const isCtrlC = (event.ctrlKey || event.metaKey) && event.key === "c";
      const isCtrlV = (event.ctrlKey || event.metaKey) && event.key === "v";
      const isCtrlX = (event.ctrlKey || event.metaKey) && event.key === "x";
      const isCtrlA = (event.ctrlKey || event.metaKey) && event.key === "a";
      const isF12 = event.key === "F12";
      const isCtrlShiftI = (event.ctrlKey || event.metaKey) && event.shiftKey && event.key === "I";

      if (isCtrlC || isCtrlV || isCtrlX || isCtrlA || isF12 || isCtrlShiftI) {
        const malpracticeEvent = {
          type: "keyboard_shortcut",
          timestamp: new Date().toISOString(),
          key: event.key,
          ctrlKey: event.ctrlKey || event.metaKey,
          shiftKey: event.shiftKey,
        };
        setMalpracticeEvents((prev) => [...prev, malpracticeEvent]);
        onMalpractice?.(malpracticeEvent);
      }
    };

    document.addEventListener("copy", handleCopy);
    document.addEventListener("paste", handlePaste);
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("paste", handlePaste);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, onMalpractice]);

  return {
    malpracticeEvents,
    copyCount: copyCountRef.current,
    pasteCount: pasteCountRef.current,
  };
}
