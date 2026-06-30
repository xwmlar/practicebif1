import React, { useId, useState } from 'react';
import { cn } from '../../utils/cn.js';

export function Tooltip({ content, children, className }) {
  const [visible, setVisible] = useState(false);
  const id = useId();

  if (!content) return children;

  return (
    <span
      className={cn('tooltip-wrap', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      <span aria-describedby={visible ? id : undefined}>{children}</span>
      {visible ? (
        <span id={id} role="tooltip" className="tooltip-bubble">{content}</span>
      ) : null}
    </span>
  );
}
