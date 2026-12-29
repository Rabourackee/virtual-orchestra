// 按名字盖厅
import { hall } from './halls.js'; import { vienna } from './room_vienna.js'; import { berlin } from './room_berlin.js';
export const buildRoom = (scene, mat) => (hall().key === 'berlin' ? berlin : vienna)(scene, mat);
