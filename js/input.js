// window.addEventListener is used to ensure that the script runs after the DOM is fully loaded.

/**
 * Input class handles keyboard input for the game.
 */
export class Input {
    constructor() {
        this.bindings = {};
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
    /**
     * Checks if a specified key is currently held down.
     * @param {KeyType} key  - The key to check.
     * @returns {boolean} - True if the key is held down.
     */
    isKeyDown(key) {
        return this.keys[this.bindings[key] ?? key] === true;
    }
    /**
     * Checks if a specified key was pressed since last update.
     * @param {KeyType} key - The key to check.
     * @returns {boolean} - True if the key was pressed since last update.
     */
    wasPressed(key) {
        return this.pressedKeys[this.bindings[key] ?? key] === true;
    }
    /**
     * Updates the input state, clearing the pressed keys.
     * This should be called once per frame.
     */
    update() {
        this.pressedKeys = {};
    }
};

console.log("input.js loaded");