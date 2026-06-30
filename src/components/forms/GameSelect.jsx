import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function GameSelect({ value, onChange, options, placeholder = 'Выберите', disabled = false, className = '' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = options.find(option => String(option.value) === String(value));
  const label = selected?.label || placeholder;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => { if (event.key === 'Escape') setOpen(false); };
    const onMouseDown = event => {
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open]);

  function choose(option) {
    if (disabled || option.disabled) return;
    onChange(option.value);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={cn('game-select', open && 'open', disabled && 'disabled', className)}>
      <button type="button" className="game-select-trigger" onClick={() => !disabled && setOpen(current => !current)} disabled={disabled}>
        <span>{label}</span>
        <ChevronDown size={18} />
      </button>
      {open ? (
        <div className="game-select-menu-inline">
          {options.map(option => (
            <button
              type="button"
              key={String(option.value)}
              className={cn('game-select-option', String(option.value) === String(value) && 'selected')}
              onMouseDown={event => event.preventDefault()}
              onClick={() => choose(option)}
              disabled={option.disabled}
            >
              <span>{option.label}</span>
              {option.meta ? <small>{option.meta}</small> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
