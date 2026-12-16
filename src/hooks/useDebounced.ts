import { useEffect, useState } from 'react';

/** The value, updated only after it stops changing for `ms` milliseconds (for search boxes). */
export function useDebounced<T>(value: T, ms = 200) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
