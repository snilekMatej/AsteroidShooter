export class Textures {
    static asteroid1;
    static loadImage(src) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => {
                console.log(`loaded: ${src}`);
                resolve(image);
            };
            image.onerror = () => {
                console.error(`failed to load: ${src}`);
                reject(new Error(`Failed to load: ${src}`))
            };
            image.src = src;
            console.log("Loading textureL", image.src);
        });
    }
    static async load() {
        console.log("loading textures...");
        this.asteroid1 = await this.loadImage("./assets/sprites/asteroids/asteroid1.png");
        console.log("textures loaded");
    }
};

console.log("textures.js loaded");