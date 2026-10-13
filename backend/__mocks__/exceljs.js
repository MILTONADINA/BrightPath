class MockStream {
  constructor() {
    this.data = [];
  }
  write(chunk) { this.data.push(chunk); return true; }
  end() { return Promise.resolve(); }
  on() { return this; }
  pipe() { return this; }
  destroy() { return this; }
}

class MockWorksheet {
  constructor() {
    this.values = [];
  }
  addRow() { return this; }
  addRange() { return this; }
  commit() { return this; }
}

class MockWorkbook {
  constructor() {}

  addWorksheet(name, options) {
    const ws = new MockWorksheet();
    if (name) ws.name = name;
    return ws;
  }

  getWorksheet(name) {
    return new MockWorksheet();
  }

  removeWorksheet(name) {
    return true;
  }

  xlsx = {
    write(stream) {
      if (stream && typeof stream.write === 'function') {
        return Promise.resolve();
      }
      return Promise.resolve(Buffer.from('mock-xlsx'));
    },
    writeBuffer() {
      return Promise.resolve(Buffer.from('mock-xlsx-buffer'));
    }
  };

  csv = {
    write(stream) {
      if (stream && typeof stream.write === 'function') {
        return Promise.resolve();
      }
      return Promise.resolve(Buffer.from('mock-csv'));
    },
    writeBuffer() {
      return Promise.resolve(Buffer.from('mock-csv-buffer'));
    }
  };

  json() {
    return [];
  }

  getWorksheetOrThrow(name) {
    return this.getWorksheet(name);
  }
}

module.exports = {
  default: { Workbook: MockWorkbook },
  Workbook: MockWorkbook,
  Stream: MockStream,
  Worksheet: MockWorksheet
};
