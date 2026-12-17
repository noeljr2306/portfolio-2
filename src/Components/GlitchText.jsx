import { useRef, useLayoutEffect } from "react";
import gsap from "gsap";
import PropTypes from "prop-types";

const GLYPHS = "!<>-_\\/[]{}—=+*^?#01";
const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

// Builds one frame of scrambled text: revealed characters from the target,
// random glyphs for the rest, at a given length.
const scrambleFrame = (target, len, revealCount) => {
  let out = "";
  for (let i = 0; i < len; i++) {
    const ch = target[i];
    if (ch === " ") out += " ";
    else if (ch !== undefined && i < revealCount) out += ch;
    else out += randomGlyph();
  }
  return out;
};

const GlitchText = ({
  text,
  words,
  loop = false,
  as: Tag = "span",
  className = "",
  holdDuration = 2.2,
  scrambleDuration = 0.9,
}) => {
  const wrapRef = useRef(null);
  const sizerRef = useRef(null);
  const visualRef = useRef(null);
  const tweenRef = useRef(null);
  const hasRevealed = useRef(false);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const sizer = sizerRef.current;
    const visual = visualRef.current;
    if (!wrap || !sizer || !visual) return;

    let tl = null;
    let observer = null;

    // Word swap: scramble + slide the box width from old word to new word,
    // both driven by the same progress value so they stay in sync.
    const animateSwap = (fromText, toText) => {
      tweenRef.current?.kill();

      const oldW = wrap.getBoundingClientRect().width;
      sizer.textContent = toText; // invisible, in-flow: defines the new natural width
      wrap.style.width = "auto";
      const newW = wrap.getBoundingClientRect().width;
      wrap.style.width = `${oldW}px`;

      const fromLen = fromText.length;
      const toLen = toText.length;
      const state = { p: 0 };

      tweenRef.current = gsap.to(state, {
        p: 1,
        duration: scrambleDuration,
        ease: "power2.out",
        onUpdate: () => {
          const len = Math.round(fromLen + (toLen - fromLen) * state.p);
          visual.textContent = scrambleFrame(
            toText,
            len,
            Math.floor(state.p * toLen),
          );
          wrap.style.width = `${oldW + (newW - oldW) * state.p}px`;
        },
        onComplete: () => {
          visual.textContent = toText;
          wrap.style.width = "auto"; // back to the word's natural width
        },
      });
    };

    // Reveal on view: fixed length, width never changes
    const animateReveal = () => {
      const state = { p: 0 };
      tweenRef.current = gsap.to(state, {
        p: 1,
        duration: scrambleDuration,
        ease: "power2.out",
        onUpdate: () => {
          visual.textContent = scrambleFrame(
            text,
            text.length,
            Math.floor(state.p * text.length),
          );
        },
        onComplete: () => {
          visual.textContent = text;
        },
      });
    };

    if (loop && words?.length > 1) {
      sizer.textContent = words[0];
      visual.textContent = words[0];

      tl = gsap.timeline({ repeat: -1 });
      words.forEach((word, i) => {
        tl.to(
          {},
          {
            duration: holdDuration,
            onComplete: () => animateSwap(word, words[(i + 1) % words.length]),
          },
        );
      });
    } else {
      sizer.textContent = text;

      if (hasRevealed.current) {
        visual.textContent = text;
      } else {
        visual.textContent = scrambleFrame(text, text.length, 0);
        observer = new IntersectionObserver(
          ([entry]) => {
            if (entry.isIntersecting && !hasRevealed.current) {
              hasRevealed.current = true;
              animateReveal();
              observer.disconnect();
            }
          },
          { threshold: 0.4 },
        );
        observer.observe(wrap);
      }
    }

    return () => {
      tl?.kill();
      tweenRef.current?.kill();
      observer?.disconnect();
      wrap.style.width = "auto";
    };
  }, [text, words, loop, holdDuration, scrambleDuration]);

  return (
    <Tag className={className}>
      <span
        ref={wrapRef}
        aria-hidden="true"
        style={{
          display: "inline-grid",
          justifyItems: "start",
          whiteSpace: "nowrap",
        }}
      >
        {/* Invisible, in-flow copy of the real word: sets the width in the real font */}
        <span
          ref={sizerRef}
          style={{ gridArea: "1 / 1", visibility: "hidden" }}
        />
        {/* The visible scrambling text, stacked on top of it */}
        <span ref={visualRef} style={{ gridArea: "1 / 1" }} />
      </span>
      <span className="sr-only">{loop ? words[0] : text}</span>
    </Tag>
  );
};

GlitchText.propTypes = {
  text: PropTypes.string,
  words: PropTypes.arrayOf(PropTypes.string),
  loop: PropTypes.bool,
  as: PropTypes.elementType,
  className: PropTypes.string,
  holdDuration: PropTypes.number,
  scrambleDuration: PropTypes.number,
};

export default GlitchText;
