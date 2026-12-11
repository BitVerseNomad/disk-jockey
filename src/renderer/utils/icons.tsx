import { h } from 'preact';

interface IconProps {
  size?: number;
  class?: string;
  'aria-hidden'?: boolean;
  style?: import('preact').CSSProperties;
}

export function FolderIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path
        d="M3 3.5C3 2.67157 3.67157 2 4.5 2H11.88C12.4514 2 12.9609 2.21071 13.4393 2.68934L14.3137 3.56366C14.6883 3.93829 14.899 4.44777 14.899 5H15C15.5523 5 16 5.44772 16 6V14C16 14.5523 15.5523 15 15 15H3C2.44772 15 2 14.5523 2 14V6C2 5.44772 2.44772 5 3 5H3.5V3.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FileIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path
        d="M13.5 2.5H11V2C11 1.44772 10.5523 1 10 1H5C4.44772 1 4 1.44772 4 2V14C4 14.5523 4.44772 15 5 15H11C11.5523 15 12 14.5523 12 14V4.5C12 3.94772 11.5523 3.5 11 3.5H8.5V2.5H13.5V2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8.5 2.5V14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function DiskIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <ellipse cx="8" cy="5" rx="6" ry="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 5C2 3.34315 3.34315 2 5 2H11C12.6569 2 14 3.34315 14 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M2 5V13C2 14.6569 3.34315 16 5 16H11C12.6569 16 14 14.6569 14 13V5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function HomeIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M2 9L8 2.5L14 9V14H8V9H2V9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 9V14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 12, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M5 4L11 8L5 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 12, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M10 4L6 8L10 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowRightIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUpIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M12 10L8 6L4 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RefreshIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M12 3C13.6569 3 15 4.34315 15 6V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M4 13C2.34315 13 1 11.6569 1 10V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M15 6L11 3L11 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M1 10L5 13L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TrashIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M4 4H12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M5 4V13C5 13.5523 5.44772 14 6 14H10C10.5523 14 11 13.5523 11 13V4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 7V12M10 7V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function RevealIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M3 9L8 4L13 9V14H3V9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 4V14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function OpenIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M3 12V4C3 3.44772 3.44772 3 4 3H10L13 6V12C13 12.5523 12.5523 13 12 13H4C3.44772 13 3 12.5523 3 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 4V12M4 8H12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ThemeIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, dark = false, style }: IconProps & { dark?: boolean }) {
  if (dark) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
        <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 2V4M8 12V14M2 8H4M12 8H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <circle cx="8" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 1V3M8 13V15M1 8H3M13 8H15M3.5 3.5L4.5 4.5M11.5 11.5L12.5 12.5M3.5 11.5L4.5 10.5M11.5 4.5L12.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function VinylIcon({ size = 16, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="3.5" stroke="currentColor" strokeWidth="1" />
      <circle cx="8" cy="8" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function CheckIcon({ size = 14, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M4 8L7 11L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SortAscIcon({ size = 12, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M4 10L8 6L12 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SortDescIcon({ size = 12, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon({ size = 14, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function EllipsisIcon({ size = 14, class: className, 'aria-hidden': ariaHidden = true, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" class={className} aria-hidden={ariaHidden} style={style}>
      <circle cx="4" cy="8" r="1.5" fill="currentColor" />
      <circle cx="8" cy="8" r="1.5" fill="currentColor" />
      <circle cx="12" cy="8" r="1.5" fill="currentColor" />
    </svg>
  );
}