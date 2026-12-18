import type { ReactNode } from 'react';
import { statusNames } from '@/lib/format';

export function Heading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="heading">
      <h1>{title}</h1>
      {description && <p className="muted">{description}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="card muted">{children}</p>;
}

export function Badge({
  status,
  children,
}: {
  status?: string;
  children?: ReactNode;
}) {
  return (
    <span className={`tag ${status?.toLowerCase() ?? ''}`}>
      {children ?? statusNames[status ?? ''] ?? status}
    </span>
  );
}

export function Table({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="card stack">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
