/** 固定長のリングバッファ。古いものから捨てる */
export declare class RingBuffer<T> {
    readonly capacity: number;
    private buf;
    private start;
    constructor(capacity: number);
    push(v: T): void;
    get length(): number;
    /** 古い順 */
    toArray(): T[];
    /** 新しい順に n 件 */
    latest(n: number): T[];
    last(): T | undefined;
    clear(): void;
}
