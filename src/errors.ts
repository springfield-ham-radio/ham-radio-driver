export class DriverError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
  }
}

export class FirmwareMismatchError extends DriverError {
  readonly value: string | undefined;
  readonly label: string;

  constructor(message: string, value: string | undefined, label: string) {
    super("FIRMWARE_MISMATCH", message);
    this.value = value;
    this.label = label;
  }
}

export class FirmwareCaptureMissingError extends DriverError {
  constructor(variable: string) {
    super("FIRMWARE_CAPTURE_MISSING", `Firmware gate variable "${variable}" was not extracted before the first memory step`);
  }
}

export class ProtectedRangeWriteError extends DriverError {
  constructor(message: string) {
    super("PROTECTED_RANGE_WRITE", message);
  }
}

export class WriteAlignmentError extends DriverError {
  constructor(message: string) {
    super("WRITE_ALIGNMENT", message);
  }
}

export class WriteVerifyError extends DriverError {
  readonly address: number;

  constructor(address: number, message: string) {
    super("WRITE_VERIFY", message);
    this.address = address;
  }
}

export class KnownFailureReplyError extends DriverError {
  constructor(message: string) {
    super("KNOWN_FAILURE_REPLY", message);
  }
}

export class FrameDecodeError extends DriverError {
  constructor(message: string) {
    super("FRAME_DECODE", message);
  }
}

export class ReadOnlyDriverError extends DriverError {
  constructor() {
    super("READ_ONLY_DRIVER", "This radio configuration does not support writing memory");
  }
}

export class ProgrammingModeIdleError extends DriverError {
  constructor() {
    super(
      "PROGRAMMING_MODE_IDLE",
      "The radio appears to have left programming mode (no valid reply within the session idle window)",
    );
  }
}

export class PlaceholderRangeError extends DriverError {
  constructor(token: string, message: string) {
    super("PLACEHOLDER_RANGE", `Placeholder ${token}: ${message}`);
  }
}