import { get, put } from '../core/storage.js';
import { addToAlbum } from './archive-data.js';

export function collectCards(day, time, picks) {
  const key='album.'+day.slice(0,7);
  const first=get(key,{})||{};
  addToAlbum(first,day,time,picks);
  put(key,first);
}
