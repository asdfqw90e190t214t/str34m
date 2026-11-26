export function deepEquals(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }

  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }

  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) {
    return false;
  }

  const seen = new WeakMap<object, object>();

  const equals = (left: object, right: object): boolean => {
    if (Object.is(left, right)) {
      return true;
    }

    if (Object.getPrototypeOf(left) !== Object.getPrototypeOf(right)) {
      return false;
    }

    const previous = seen.get(left);

    if (previous !== undefined) {
      return previous === right;
    }

    seen.set(left, right);

    if (left instanceof Date && right instanceof Date) {
      return left.getTime() === right.getTime();
    }

    if (left instanceof RegExp && right instanceof RegExp) {
      return left.source === right.source && left.flags === right.flags;
    }

    if (left instanceof Map && right instanceof Map) {
      if (left.size !== right.size) {
        return false;
      }

      for (const [key, value] of left) {
        if (!right.has(key) || !equals(value as object, right.get(key) as object)) {
          if (!Object.is(value, right.get(key)) || !deepEquals(value, right.get(key))) {
            return false;
          }
        }
      }

      return true;
    }

    if (left instanceof Set && right instanceof Set) {
      if (left.size !== right.size) {
        return false;
      }

      for (const value of left) {
        if (!right.has(value)) {
          return false;
        }
      }

      return true;
    }

    if (ArrayBuffer.isView(left) && ArrayBuffer.isView(right)) {
      if (left.constructor !== right.constructor || left.byteLength !== right.byteLength) {
        return false;
      }

      return new Uint8Array(left.buffer, left.byteOffset, left.byteLength).every(
        (value, index) =>
          value === new Uint8Array(right.buffer, right.byteOffset, right.byteLength)[index],
      );
    }

    if (left instanceof ArrayBuffer && right instanceof ArrayBuffer) {
      if (left.byteLength !== right.byteLength) {
        return false;
      }

      return new Uint8Array(left).every((value, index) => value === new Uint8Array(right)[index]);
    }

    const leftKeys = Reflect.ownKeys(left);
    const rightKeys = Reflect.ownKeys(right);

    if (leftKeys.length !== rightKeys.length) {
      return false;
    }

    for (const key of leftKeys) {
      if (!Object.hasOwn(right, key)) {
        return false;
      }

      const leftDescriptor = Object.getOwnPropertyDescriptor(left, key);
      const rightDescriptor = Object.getOwnPropertyDescriptor(right, key);

      if (!leftDescriptor || !rightDescriptor) {
        return false;
      }

      if ('value' in leftDescriptor && 'value' in rightDescriptor) {
        if (!equalsValue(leftDescriptor.value, rightDescriptor.value)) {
          return false;
        }
      } else if (
        leftDescriptor.get !== rightDescriptor.get ||
        leftDescriptor.set !== rightDescriptor.set
      ) {
        return false;
      }
    }

    return true;
  };

  const equalsValue = (left: unknown, right: unknown): boolean => {
    if (Object.is(left, right)) {
      return true;
    }

    if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null) {
      return false;
    }

    return equals(left, right);
  };

  return equals(a, b);
}
