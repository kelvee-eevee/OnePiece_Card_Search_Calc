import { simulateSearchTable } from './engine.mjs';
self.addEventListener('message', ({ data: { params, seed } }) => {
    try {
        const result = simulateSearchTable(params, seed,
            (done, total) => self.postMessage({type:'progress',done,total}));
        self.postMessage({type:'result',result});
    } catch (error) {
        self.postMessage({type:'error',message:error.message});
    }
});
