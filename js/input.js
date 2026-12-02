export class Input {
    constructor() {
        this.keys = {};
        window.addEventListener("keydown", (event) => {
            if (!this.keys[event.code]) {
                this.pressedKeys[event.code] = true;
            }
            this.keys[event.code] = true;
        });
        window.addEventListener("keyup", (event) => {
            this.keys[event.code] = false;
        });
        window.addEventListener("blur", () => {
            this.keys = {};
            this.pressedKeys = {};
        });
        this.pressedKeys = {};
    }
    isKeyDown(key) {
        return this.keys[key] === true;
    }
    wasPressed(key) {
        return this.pressedKeys[key] === true;
    }
    update() {
        this.pressedKeys = {};
    }
};

console.log("input.js loaded");