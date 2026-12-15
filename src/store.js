import {createContext} from 'react'
import {key} from './brand'
export const Ctx=createContext(null)
// Persisted data (bag, wishlist, orders) lives under brand-configurable keys (see brand.js).
export const readJSON=(k,d)=>{try{const v=localStorage.getItem(key(k));return v==null?d:(JSON.parse(v)??d)}catch{return d}}
