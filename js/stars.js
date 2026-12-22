import { Config } from "./config.js";

import { catalog } from "./starCatalog.js";

export function createStars() {
    const stars = catalog.slice(0, Config.STAR_COUNT);
    const weights = Config.STAR_WEIGHTS;
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    // Paint faint stars first. Right ascension increases leftward looking out.
    return stars.reverse().map(([ra, dec], index) => {
        const angle = (Config.SKY_RA_DEGREES - ra) * Math.PI / 180;
        const latitude = dec * Math.PI / 180;
        const radius = Math.cos(latitude);
        let rank = (index + 0.5) * total / stars.length;
        const tile = weights.findIndex(weight => (rank -= weight) < 0);
        return { id: stars.length - 1 - index, x: radius * Math.cos(angle), y: radius * Math.sin(angle), z: Math.sin(latitude), tile };
    });
}
