import Logo from "../assets/logo.svg"
import "../App.css"
import "../pages/spacing-utilities.css"

function NavigationBar() {
    return (
        <div className='w-full min-h-20 flex items-center justify-center border-b border-b-2 border-gray-200'>
            <div className='w-[80vw] h-full flex items-center justify-between'>
                <div className='h-full w-40 flex items-center justify-center'>
                    <img src={Logo} alt="Hirehive" />
                </div>
                <div className='min-w-[30vw] h-full flex items-center justify-center'>
                    <button class="w-auto h-10 pl-4 pr-4 border-2 border-transparent text-gray-950 rounded-md ml-2 mr-2 cursor-pointer transition-colors duration-300 hover:border-gray-950">
                        Home
                    </button>
                    <button class="w-auto h-10 pl-4 pr-4 border-2 border-transparent text-gray-950 rounded-md ml-2 mr-2 cursor-pointer transition-colors duration-300 hover:border-gray-950">
                        Jobs
                    </button>
                    <button class="w-auto h-10 pl-4 pr-4 border-2 border-transparent text-gray-950 rounded-md ml-2 mr-2 cursor-pointer transition-colors duration-300 hover:border-gray-950">
                        For Employee
                    </button>
                    <button class="w-auto h-10 pl-4 pr-4 border-2 border-transparent text-gray-950 rounded-md ml-2 mr-2 cursor-pointer transition-colors duration-300 hover:border-gray-950">
                        For Admins
                    </button>
                </div>
                <div className='w-60 h-full flex items-center justify-end'>
                    <button className='h-10 w-auto pl-4 pr-4 bg-gray-950 text-white flex items-center justify-center rounded-md ml-2 mr-2 cursor-pointer border-2 border-gray-950 
                    transition-colors duration-300 hover:bg-white hover:text-gray-950'>
                        Login
                    </button>
                    <button className='h-10 w-auto pl-4 pr-4 bg-gray-950 text-white flex items-center justify-center rounded-md ml-2 cursor-pointer border-2 border-gray-950 
                    transition-colors duration-300 hover:bg-white hover:text-gray-950'>
                        Register
                    </button>
                </div>
            </div>
        </div>
    )
}

export default NavigationBar