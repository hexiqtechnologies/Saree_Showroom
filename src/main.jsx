import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,MemoryRouter} from 'react-router-dom'
const Router=import.meta.env.VITE_MEM?MemoryRouter:BrowserRouter
import {MotionConfig} from 'framer-motion'
import App from './App'
import './styles/global.css'
import './styles/overrides.css'
import './styles/showroom.css'
createRoot(document.getElementById('root')).render(<StrictMode><Router><MotionConfig reducedMotion="user"><App/></MotionConfig></Router></StrictMode>)
