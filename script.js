/* ==========================================================================
   Name animation: a soft cloud drifts across "Erkhea" and every letter
   pops out in colour as the cloud passes over it.
   ========================================================================== */

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

/* Timing (seconds) */
const SWEEP = {
    startDelay: 0.2,   // pause before the cloud appears
    duration: 1.7      // time for the main cloud to cross the name
};

/* How far the cloud's trailing edge must travel before a letter is revealed,
   as a fraction of the cloud width. Tweak if letters appear too early/late. */
const TRAILING_EDGE = 0.72;

/* One big cloud (drives the letter timing) plus two small wisps for depth.
   `top` is the vertical centre inside the name; `speed` scales the duration. */
const CLOUDS = [
    { scale: 1,    top: "50%", delay: 0,    speed: 1    },
    { scale: 0.42, top: "20%", delay: -0.05, speed: 0.85 },
    { scale: 0.3,  top: "82%", delay: 0.3,  speed: 0.8  }
];

let cloudIdCounter = 0;

function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

/* Vivid colour from a hue. Yellows and greens look washed out on the pale
   page background, so they get a darker lightness than blues and pinks. */
function vibrantColor(hue) {
    const washedOutBump = Math.exp(-Math.pow((hue - 95) / 55, 2));
    const lightness = 54 - 14 * washedOutBump;
    return `hsl(${Math.round(hue)}, 92%, ${lightness.toFixed(1)}%)`;
}

/* Evenly spread hues (so no two letters look alike), in random order. */
function createHuePalette(count) {
    const offset = Math.random() * 360;
    const step = 360 / count;
    const hues = Array.from({ length: count }, (_, i) => {
        const jitter = (Math.random() - 0.5) * step * 0.35;
        return (offset + i * step + jitter + 360) % 360;
    });
    return shuffle(hues);
}

/* A hue that is clearly different from the current one. */
function contrastingHue(current) {
    return (current + 90 + Math.random() * 180) % 360;
}

function createCloudSVG() {
    const id = `name-cloud-${cloudIdCounter++}`;

    return `
<svg viewBox="0 0 266 150" aria-hidden="true" focusable="false">
    <defs>
        <linearGradient id="${id}-fill" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="127">
            <stop offset="0" stop-color="#ffffff"/>
            <stop offset="0.55" stop-color="#f9f8fa"/>
            <stop offset="1" stop-color="#dedde3"/>
        </linearGradient>
        <filter id="${id}-soft" x="-25%" y="-35%" width="150%" height="210%" color-interpolation-filters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="blur"/>
            <feOffset in="blur" dy="7" result="offset"/>
            <feFlood flood-color="#514b55" flood-opacity="0.22"/>
            <feComposite in2="offset" operator="in" result="shadow"/>
            <feTurbulence type="fractalNoise" baseFrequency=".035 .08" numOctaves="2" seed="8" result="cloud-noise"/>
            <feDisplacementMap in="SourceGraphic" in2="cloud-noise" scale="3.5" xChannelSelector="R" yChannelSelector="G" result="cloud-shape"/>
            <feColorMatrix in="cloud-noise" type="saturate" values="0" result="noise-gray"/>
            <feComponentTransfer in="noise-gray" result="cloud-texture">
                <feFuncR type="linear" slope=".12" intercept=".88"/>
                <feFuncG type="linear" slope=".12" intercept=".88"/>
                <feFuncB type="linear" slope=".12" intercept=".88"/>
            </feComponentTransfer>
            <feComposite in="cloud-texture" in2="SourceAlpha" operator="in" result="cloud-texture-clipped"/>
            <feBlend in="cloud-shape" in2="cloud-texture-clipped" mode="multiply" result="cloud-surface"/>
            <feGaussianBlur in="cloud-surface" stdDeviation="1.1" result="edge"/>
            <feMerge>
                <feMergeNode in="shadow"/>
                <feMergeNode in="edge"/>
            </feMerge>
        </filter>
    </defs>
    <g filter="url(#${id}-soft)" fill="url(#${id}-fill)">
        <circle cx="48" cy="101" r="26"/>
        <circle cx="88" cy="78" r="36"/>
        <circle cx="135" cy="64" r="44"/>
        <circle cx="182" cy="82" r="34"/>
        <circle cx="218" cy="101" r="26"/>
        <rect x="48" y="101" width="170" height="26" rx="13"/>
    </g>
</svg>`;
}

function buildLetters(nameElement) {
    const text = nameElement.textContent.trim();
    nameElement.textContent = "";

    return Array.from(text).map(character => {
        const letter = document.createElement("span");
        letter.className = "name-letter";
        letter.textContent = character;
        nameElement.appendChild(letter);
        return letter;
    });
}

/* Wait for the web font so letter positions are measured at their final size. */
function whenFontsReady() {
    if (!document.fonts || !document.fonts.ready) return Promise.resolve();
    return Promise.race([
        document.fonts.ready,
        new Promise(resolve => setTimeout(resolve, 1200))
    ]);
}

function playSweep(nameElement, letters) {
    const layer = document.createElement("span");
    layer.className = "name-cloud-layer";
    layer.setAttribute("aria-hidden", "true");

    const clouds = CLOUDS.map(config => {
        const cloud = document.createElement("span");
        cloud.className = "name-cloud";
        cloud.innerHTML = createCloudSVG();
        cloud.style.setProperty("--cloud-scale", config.scale);
        cloud.style.setProperty("--cloud-top", config.top);
        cloud.style.setProperty("--cloud-delay", `${SWEEP.startDelay + config.delay}s`);
        cloud.style.setProperty("--cloud-duration", `${SWEEP.duration * config.speed}s`);
        layer.appendChild(cloud);
        return cloud;
    });

    nameElement.appendChild(layer);

    const nameRect = nameElement.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    const entrySpace = nameRect.left - layerRect.left;
    const nameWidth = nameElement.offsetWidth;
    const mainCloudWidth = clouds[0].offsetWidth;
    const drift = mainCloudWidth * 0.16;
    const travel = entrySpace + nameWidth + mainCloudWidth + drift;

    layer.style.setProperty("--name-width", `${entrySpace + nameWidth + drift}px`);

    /* Time each letter's reveal to the moment the cloud has passed over it. */
    letters.forEach(letter => {
        const centre = letter.offsetLeft + letter.offsetWidth / 2;
        const progress = (entrySpace + centre + mainCloudWidth * TRAILING_EDGE) / travel;
        const delay = SWEEP.startDelay + progress * SWEEP.duration;
        letter.style.setProperty("--letter-delay", `${delay.toFixed(3)}s`);
    });

    /* Remove the clouds once they have all drifted away. */
    let finished = 0;
    layer.addEventListener("animationend", event => {
        if (event.animationName !== "name-cloud-travel") return;
        finished += 1;
        if (finished === clouds.length) layer.remove();
    });

    nameElement.classList.add("name-sweep");
}

window.addEventListener("DOMContentLoaded", () => {
    const nameElement = document.getElementById("name");

    if (!nameElement) return;

    const letters = buildLetters(nameElement);
    const hues = createHuePalette(letters.length);

    letters.forEach((letter, index) => {
        letter.dataset.hue = hues[index];
        letter.style.setProperty("--letter-color", vibrantColor(hues[index]));

        letter.addEventListener("animationend", event => {
            if (event.animationName === "name-letter-reveal") {
                letter.classList.add("is-colorful");
            }
        });

        /* Hover: jump to a clearly different colour (only once revealed). */
        letter.addEventListener("mouseenter", () => {
            if (!letter.classList.contains("is-colorful")) return;

            const hue = contrastingHue(Number(letter.dataset.hue));
            letter.dataset.hue = hue;
            letter.style.setProperty("--letter-color", vibrantColor(hue));
        });
    });

    /* Respect reduced-motion: show the final coloured name straight away. */
    if (REDUCED_MOTION.matches) {
        letters.forEach(letter => letter.classList.add("is-colorful"));
        return;
    }

    whenFontsReady().then(() => playSweep(nameElement, letters));
});