export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const log = (...parts) => console.log(new Date().toISOString(), ...parts);
