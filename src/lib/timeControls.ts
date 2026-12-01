/** Minutes per side offered when creating a game. Increments come later. */
export const TIME_CONTROLS = [3, 5, 10, 15, 30]

export const timeCategory = (min: number) => (min < 3 ? 'Bullet' : min < 10 ? 'Blitz' : 'Rapid')
export const timeLabel = (min: number) => `${Math.round(min)} min`
