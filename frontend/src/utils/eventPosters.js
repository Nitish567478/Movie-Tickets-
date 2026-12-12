const LOCAL_MOVIE_POSTERS_BY_EVENT_CODE = {
  'IND-2027-001': '/posters/kalki-demo.jpg',
  'IND-2027-002': '/posters/vikram-demo.jpg',
  'IND-2027-003': '/posters/forest-demo.jpg',
  'MOV-2027-001': '/posters/spider-verse.jpg',
  'MOV-2027-002': '/posters/supernova-kaiju.jpg',
  'MOV-2027-003': '/posters/legend-of-zelda.jpg',
  'MOV-2027-004': '/posters/starfighter.jpg',
  'MOV-2027-005': '/posters/secret-wars.jpg',
};

export function getEventPosterUrl(event) {
  const imageUrl =
    typeof event?.imageUrl === 'string' ? event.imageUrl.trim() : '';
  if (imageUrl) return imageUrl;
  if (event?.category !== 'movie') return '';

  return LOCAL_MOVIE_POSTERS_BY_EVENT_CODE[event.eventCode] || '';
}
