function getRandomInt(min, max) {
    const minCeiled = Math.ceil(min);
    const maxFloored = Math.floor(max);
    return Math.floor(Math.random() * (maxFloored - minCeiled) + minCeiled);
}

export function get_room_id(size = 6) {
    return getRandomInt(Math.pow(10, size - 1), Math.pow(10, size) - 1);
}