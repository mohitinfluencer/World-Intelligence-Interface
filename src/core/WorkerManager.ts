export class WorkerManager {
    private pool: { worker: Worker; idleSince: number; busy: boolean }[] = [];
    private maxWorkers = navigator.hardwareConcurrency || 4;
    private cleanupInterval: any;

    constructor() {
        this.cleanupInterval = setInterval(() => {
            const now = Date.now();
            this.pool.forEach((item, index) => {
                // Terminate workers idle for > 30s
                if (!item.busy && now - item.idleSince > 30000) {
                    item.worker.terminate();
                    this.pool.splice(index, 1);
                }
            });
        }, 10000);
    }

    // A generic way to execute a given worker script URL with payload
    async execute(workerFactory: () => Worker, payload: any): Promise<any> {
        let item = this.pool.find(w => !w.busy);

        if (!item) {
            if (this.pool.length < this.maxWorkers) {
                const newWorker = workerFactory();
                item = { worker: newWorker, idleSince: Date.now(), busy: true };
                this.pool.push(item);
            } else {
                // If pool full, wait and retry (rudimentary queue)
                await new Promise(r => setTimeout(r, 100));
                return this.execute(workerFactory, payload);
            }
        }

        item.busy = true;

        return new Promise((resolve) => {
            const handler = (e: MessageEvent) => {
                item!.busy = false;
                item!.idleSince = Date.now();
                item!.worker.removeEventListener('message', handler);
                resolve(e.data);
            };

            item!.worker.addEventListener('message', handler);
            item!.worker.postMessage(payload);
        });
    }

    destroy() {
        clearInterval(this.cleanupInterval);
        this.pool.forEach(item => item.worker.terminate());
        this.pool = [];
    }
}

export const globalWorkerManager = new WorkerManager();
