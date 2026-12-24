import {verifySolvers} from './suite.ts';

// One isolated run per worker. No project, preferences or browser storage.
self.postMessage(verifySolvers());
