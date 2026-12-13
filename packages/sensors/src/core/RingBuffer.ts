/** 固定長のリングバッファ。古いものから捨てる */
export class RingBuffer<T> {
  private buf: T[] = [];
  private start = 0;
  constructor(readonly capacity: number) {}

  push(v: T) {
    if (this.buf.length < this.capacity) this.buf.push(v);
    else {
      this.buf[this.start] = v;
      this.start = (this.start + 1) % this.capacity;
    }
  }

  get length() {
    return this.buf.length;
  }

  /** 古い順 */
  toArray(): T[] {
    return this.buf.length < this.capacity ? this.buf.slice() : [...this.buf.slice(this.start), ...this.buf.slice(0, this.start)];
  }

  /** 新しい順に n 件 */
  latest(n: number): T[] {
    return this.toArray().slice(-n).reverse();
  }

  last(): T | undefined {
    if (this.buf.length === 0) return undefined;
    return this.buf.length < this.capacity ? this.buf[this.buf.length - 1] : this.buf[(this.start + this.capacity - 1) % this.capacity];
  }

  clear() {
    this.buf = [];
    this.start = 0;
  }
}
