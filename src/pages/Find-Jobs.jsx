import React from 'react';
import JobExplorer from '../components/JobExplorer';

function FindJobs() {
  return (
    <div className="w-full min-h-[calc(100vh-4rem)] bg-[#F8F9FA]">
      <JobExplorer syncUrl={true} />
    </div>
  );
}

export default FindJobs;
