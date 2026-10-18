export class DurableEffectReconciliationRequired extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DurableEffectReconciliationRequired';
  }
}
