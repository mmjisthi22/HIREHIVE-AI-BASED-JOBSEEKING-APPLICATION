  import FindJobs from "./pages/Find-Jobs"
  import './App.css'
  import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
  import Home from "./pages/Home"
  import JobDetails from "./pages/JobDetails";


  function App() {
    return (
      <>
        <Router>
          <Routes>
            <Route path="/" element={<Home/>}/>
            <Route path="/jobs" element={<FindJobs/>}/>
            <Route path="/jobs/:id" element={<JobDetails />} />
          </Routes>
        </Router>
      </>
    )
  }

  export default App
