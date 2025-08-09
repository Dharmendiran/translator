import React from 'react';

const SkeletonLine: React.FC<{ width: string; height?: string; className?: string }> = ({ width, height = 'h-4', className = '' }) => (
  <div className={`bg-slate-300/80 dark:bg-slate-700/80 rounded ${width} ${height} ${className}`}></div>
);

const OutputSkeleton: React.FC = () => {
  return (
    <div className="bg-white/20 dark:bg-slate-800/30 rounded-lg p-4 border border-slate-300/20 dark:border-slate-700/50 animate-pulse">
      <div className="flex justify-between items-center mb-3">
        <SkeletonLine width="w-24" height="h-3" />
        <div className="flex items-center gap-2">
            <SkeletonLine width="w-6" height="h-6" className="rounded-full" />
            <SkeletonLine width="w-6" height="h-6" className="rounded-full" />
            <SkeletonLine width="w-6" height="h-6" className="rounded-full" />
        </div>
      </div>
      
      <div className="space-y-3 mb-4 mt-4">
        <SkeletonLine width="w-full" height="h-5" />
        <SkeletonLine width="w-5/6" height="h-5" />
      </div>

      <div className="border-t border-slate-300/50 dark:border-slate-700/50 pt-3">
         <div className="flex justify-between items-center mb-3">
            <SkeletonLine width="w-28" height="h-3" />
            <SkeletonLine width="w-6" height="h-6" className="rounded-full" />
        </div>
        <SkeletonLine width="w-full" height="h-4"/>
      </div>
    </div>
  );
};

export default OutputSkeleton;