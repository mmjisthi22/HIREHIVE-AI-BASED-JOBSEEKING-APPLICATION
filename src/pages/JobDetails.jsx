import React from 'react'
import NavigationBar from "../components/NavigationBar";
import { Link } from "react-router-dom";
import Cover from "../assets/Cover.jpg"
import Logo from "../assets/Logo.jpg"
import {ArrowLeft} from "lucide-react"

function JobDetails() {
  return (
    <>
        <NavigationBar/>
        <div className='w-screen h-auto p-7 overflow-y-auto flex items-center flex-col'>
            <div className='w-full h-80 relative'>
                <Link to={'/jobs'} className='absolute pl-2 pr-2 w-26 h-8 bg-white flex items-center justify-around top-4 left-4
                rounded-3xl border-1 border-gray-950 transition:color hover:bg-gray-300 text-sm'><ArrowLeft size={15}/>Go Back</Link>
                <img src={Cover} alt="Cover Photo" className='h-full w-full object-cover rounded-2xl'/>
            </div>

            {/* Margin */}
            <div className='w-[80vw] h-auto flex flex-col justify-center items-center p-7'>
                
                {/* Logo */}
                <div className='w-28 h-28 rounded-[50%] border-2 border-green-300 flex items-center justify-center'>
                    <div className='w-24 h-24 rounded-[50%]'>
                        <img src={Logo} alt="Logo" className='rounded-[50%] '/>
                    </div>
                </div>
                
            </div>
        </div>
    </>
  )
}

export default JobDetails