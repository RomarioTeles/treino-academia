export class QuotaExceededError extends Error {
  constructor(message = 'Cota do provedor de tradução esgotada') {
    super(message);
    this.name = 'QuotaExceededError';
  }
}
