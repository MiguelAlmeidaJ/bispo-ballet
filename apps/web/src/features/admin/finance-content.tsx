import Link from 'next/link';
import { Badge, Empty, Heading, Panel, Table } from '@/components/ui';
import { money, shortDate } from '@/lib/format';
import type { Charge, Entry, Finance, FinanceEvent } from '@/lib/types';
import {
  AccountForm,
  ChargePaymentForm,
  EntryForm,
  EntrySettlementForm,
  FinanceReasonForm,
} from './finance-forms';

export const financeTabs = {
  resumo: 'Visão geral',
  receber: 'A receber',
  pagar: 'A pagar',
  fluxo: 'Fluxo de caixa',
  saldos: 'Saldos',
  dre: 'DRE',
  historico: 'Histórico',
};

const historyLabels: Record<string, string> = {
  ENROLLMENT_CANCELLED: 'Matrícula cancelada',
  CHARGE_CANCELLED: 'Mensalidade cancelada',
  PAYMENT_REVERSED: 'Recebimento estornado',
  ENTRY_REVERSED: 'Baixa do lançamento estornada',
  ENTRY_CORRECTED: 'Lançamento corrigido',
};

function signed(entry: Entry) {
  return entry.direction === 'INCOME' ? entry.amount : -entry.amount;
}

function totals(data: Finance, today: string) {
  const settled = data.entries.filter(
    (entry) => entry.settledAt && entry.settledAt.slice(0, 10) <= today,
  );
  const paid = data.charges.flatMap((charge) =>
    charge.payment && charge.payment.date.slice(0, 10) <= today
      ? [charge.payment]
      : [],
  );
  return data.accounts.map((account) => ({
    ...account,
    balance:
      account.openingBalance +
      settled
        .filter((entry) => entry.accountId === account.id)
        .reduce((sum, entry) => sum + signed(entry), 0) +
      paid
        .filter((payment) => payment.accountId === account.id)
        .reduce((sum, payment) => sum + payment.amount, 0),
  }));
}

export function ChargeTable({
  charges,
  data,
  today,
  collection,
}: {
  charges: Charge[];
  data: Finance;
  today: string;
  collection?: boolean;
}) {
  if (!charges.length) return <Empty>Nenhuma cobrança neste filtro.</Empty>;
  return (
    <div className="card">
      <Table headers={['Aluno', 'Vencimento', 'Valor', 'Situação', 'Ações']}>
        {charges.map((charge) => (
          <tr key={charge.id}>
            <td>
              <strong>{charge.student.name}</strong>
              <p className="small muted">
                {charge.kind === 'ENROLLMENT' ? 'Matrícula' : 'Mensalidade'}
              </p>
              {collection && charge.student.family && (
                <p className="small">{charge.student.family.name}</p>
              )}
            </td>
            <td>{shortDate(charge.dueDate)}</td>
            <td>{money(charge.currentAmount)}</td>
            <td>
              <Badge status={charge.status} />
              {charge.payment && (
                <p className="small muted">
                  {shortDate(charge.payment.date)} · {charge.payment.method}
                </p>
              )}
              {charge.status === 'OVERDUE' && (
                <p className="small muted">{charge.daysLate} dia(s)</p>
              )}
            </td>
            <td>
              <div className="stack compact">
                {collection && charge.student.family?.phone && (
                  <a
                    className="btn sm fit"
                    href={`https://wa.me/${charge.student.family.phone.length <= 11 ? '55' : ''}${charge.student.family.phone}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir WhatsApp
                  </a>
                )}
                {!charge.payment &&
                  charge.status !== 'CANCELLED' &&
                  data.accounts.length > 0 && (
                    <details>
                      <summary>Registrar baixa</summary>
                      <ChargePaymentForm
                        charge={charge}
                        accounts={data.accounts}
                        today={today}
                      />
                    </details>
                  )}
                {charge.payment && (
                  <details>
                    <summary>Estornar recebimento</summary>
                    <FinanceReasonForm
                      path={`admin/finance/charges/${charge.id}/reversal`}
                      label="Confirmar estorno"
                      confirm="Desfazer este registro de recebimento e atualizar o saldo da conta?"
                    />
                  </details>
                )}
                {!charge.payment &&
                  charge.kind === 'TUITION' &&
                  charge.status !== 'CANCELLED' && (
                    <details>
                      <summary>Cancelar mensalidade</summary>
                      <FinanceReasonForm
                        path={`admin/finance/charges/${charge.id}/cancellation`}
                        method="PATCH"
                        label="Confirmar cancelamento"
                        confirm="Cancelar esta mensalidade em aberto?"
                      />
                    </details>
                  )}
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

function EntryTable({
  entries,
  data,
  today,
}: {
  entries: Entry[];
  data: Finance;
  today: string;
}) {
  if (!entries.length) return <Empty>Nenhum lançamento neste filtro.</Empty>;
  return (
    <div className="card">
      <Table
        headers={['Lançamento', 'Vencimento', 'Valor', 'Situação', 'Ações']}
      >
        {entries.map((entry) => {
          const status = entry.settledAt
            ? 'PAID'
            : entry.dueDate.slice(0, 10) < today
              ? 'OVERDUE'
              : entry.dueDate.slice(0, 10) === today
                ? 'DUE'
                : 'OPEN';
          return (
            <tr key={entry.id}>
              <td>
                {entry.description}
                <p className="small muted">{entry.category}</p>
              </td>
              <td>{shortDate(entry.dueDate)}</td>
              <td>{money(entry.amount)}</td>
              <td>
                <Badge status={status} />
              </td>
              <td>
                {!entry.settledAt && data.accounts.length > 0 && (
                  <details>
                    <summary>Registrar baixa</summary>
                    <EntrySettlementForm
                      entry={entry}
                      accounts={data.accounts}
                      today={today}
                    />
                  </details>
                )}
                {entry.settledAt ? (
                  <details>
                    <summary>Estornar baixa</summary>
                    <FinanceReasonForm
                      path={`admin/finance/entries/${entry.id}/reversal`}
                      label="Confirmar estorno"
                      confirm="Reabrir este lançamento e atualizar o saldo da conta?"
                    />
                  </details>
                ) : (
                  <details>
                    <summary>Corrigir lançamento</summary>
                    <EntryForm
                      direction={entry.direction}
                      today={today}
                      entry={entry}
                    />
                  </details>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}

function MonthlyReport({
  data,
  today,
  year,
  cash,
  dre,
}: {
  data: Finance;
  today: string;
  year: string;
  cash: boolean;
  dre: boolean;
}) {
  const months = Array.from(
    { length: 12 },
    (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`,
  );
  const lines = [
    ...data.charges.flatMap((charge) => {
      if (charge.status === 'CANCELLED') return [];
      const date = cash ? charge.payment?.date : charge.dueDate;
      const amount = cash ? charge.payment?.amount : charge.amount;
      return date && amount !== undefined
        ? [
            {
              date,
              amount,
              category:
                charge.kind === 'ENROLLMENT' ? 'Matrículas' : 'Mensalidades',
            },
          ]
        : [];
    }),
    ...data.entries.flatMap((entry) => {
      const date = cash ? entry.settledAt : entry.competence;
      return date
        ? [{ date, amount: signed(entry), category: entry.category }]
        : [];
    }),
  ];
  const yearLines = lines.filter((line) => line.date.startsWith(year));
  const opening =
    data.accounts.reduce((sum, account) => sum + account.openingBalance, 0) +
    lines
      .filter((line) => line.date.slice(0, 10) < `${year}-01-01`)
      .reduce((sum, line) => sum + line.amount, 0);
  return (
    <>
      <form className="card row" method="get">
        <label>
          Ano
          <input
            name="ano"
            type="number"
            min="2020"
            max="2100"
            defaultValue={year || today.slice(0, 4)}
            required
          />
        </label>
        {dre && (
          <label>
            Regime
            <select name="regime" defaultValue={cash ? 'caixa' : 'competencia'}>
              <option value="competencia">Competência</option>
              <option value="caixa">Caixa</option>
            </select>
          </label>
        )}
        <button className="btn sm">Aplicar</button>
      </form>
      <div className="card">
        <Table
          headers={[
            'Mês',
            'Receitas',
            'Despesas',
            'Resultado',
            ...(dre ? [] : ['Saldo acumulado']),
          ]}
        >
          {months.map((month) => {
            const monthLines = yearLines.filter((line) =>
              line.date.startsWith(month),
            );
            const income = monthLines
              .filter((line) => line.amount >= 0)
              .reduce((sum, line) => sum + line.amount, 0);
            const expenses = monthLines
              .filter((line) => line.amount < 0)
              .reduce((sum, line) => sum - line.amount, 0);
            return (
              <tr key={month}>
                <td>
                  {month.slice(5)}/{year}
                </td>
                <td>{money(income)}</td>
                <td>{money(expenses)}</td>
                <td>{money(income - expenses)}</td>
                {!dre && (
                  <td>
                    {money(
                      opening +
                        yearLines
                          .filter((line) => line.date.slice(0, 7) <= month)
                          .reduce((sum, line) => sum + line.amount, 0),
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </Table>
      </div>
      {dre && (
        <Panel title="Totais por categoria">
          <Table headers={['Categoria', 'Total no ano']}>
            {[...new Set(yearLines.map((line) => line.category))]
              .sort()
              .map((category) => (
                <tr key={category}>
                  <td>{category}</td>
                  <td>
                    {money(
                      yearLines
                        .filter((line) => line.category === category)
                        .reduce((sum, line) => sum + line.amount, 0),
                    )}
                  </td>
                </tr>
              ))}
          </Table>
        </Panel>
      )}
    </>
  );
}

export function FinanceContent({
  data,
  today,
  tab,
  filters,
  history,
}: {
  data: Finance;
  today: string;
  tab: keyof typeof financeTabs;
  filters: { mes?: string; situacao?: string; ano?: string; regime?: string };
  history?: FinanceEvent[];
}) {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(filters.mes ?? '')
    ? filters.mes
    : '';
  const matchMonth = (value: string) => !month || value.startsWith(month);
  const matchStatus = (status: string) =>
    !filters.situacao || filters.situacao === status;
  const balances = totals(data, today);
  const summary = [
    [
      'Saldo atual',
      balances.reduce((sum, account) => sum + account.balance, 0),
    ],
    [
      'A receber',
      data.charges
        .filter((item) => !item.payment && item.status !== 'CANCELLED')
        .reduce((sum, item) => sum + item.currentAmount, 0) +
        data.entries
          .filter((item) => item.direction === 'INCOME' && !item.settledAt)
          .reduce((sum, item) => sum + item.amount, 0),
    ],
    [
      'A pagar',
      data.entries
        .filter((item) => item.direction === 'EXPENSE' && !item.settledAt)
        .reduce((sum, item) => sum + item.amount, 0),
    ],
  ] as const;

  return (
    <>
      <Heading title="Financeiro" />
      <nav className="tabs" aria-label="Seções do financeiro">
        {Object.entries(financeTabs).map(([key, title]) => (
          <Link
            className="btn sm"
            aria-current={tab === key ? 'page' : undefined}
            href={
              key === 'resumo'
                ? '/gestao/financeiro'
                : `/gestao/financeiro/${key}`
            }
            key={key}
          >
            {title}
          </Link>
        ))}
      </nav>
      {tab === 'historico' &&
        (history?.length ? (
          <div className="card">
            <Table
              headers={[
                'Data',
                'Operação',
                'Responsável',
                'Motivo',
                'Referência',
              ]}
            >
              {history.map((event) => (
                <tr key={event.id}>
                  <td>{shortDate(event.createdAt)}</td>
                  <td>{historyLabels[event.action] ?? event.action}</td>
                  <td>{event.actor}</td>
                  <td>{event.reason}</td>
                  <td className="small">{event.subjectId}</td>
                </tr>
              ))}
            </Table>
          </div>
        ) : (
          <Empty>Nenhuma correção registrada.</Empty>
        ))}
      {tab === 'resumo' && (
        <div className="grid three">
          {summary.map(([label, value]) => (
            <Panel title={label} key={label}>
              <p className="price">{money(value)}</p>
            </Panel>
          ))}
        </div>
      )}
      {(tab === 'receber' || tab === 'pagar') && (
        <>
          <form className="card row" method="get">
            <label>
              Mês de vencimento
              <input type="month" name="mes" defaultValue={month} />
            </label>
            <label>
              Situação
              <select name="situacao" defaultValue={filters.situacao ?? ''}>
                <option value="">Todas</option>
                <option value="OPEN">A vencer</option>
                <option value="DUE">Vence hoje</option>
                <option value="OVERDUE">Em atraso</option>
                <option value="PAID">Pago</option>
                {tab === 'receber' && (
                  <option value="CANCELLED">Cancelada</option>
                )}
              </select>
            </label>
            <button className="btn sm">Filtrar</button>
          </form>
          {tab === 'receber' && (
            <>
              <h2>Matrículas e mensalidades</h2>
              <ChargeTable
                charges={data.charges.filter(
                  (charge) =>
                    matchMonth(charge.dueDate) &&
                    matchStatus(charge.status) &&
                    (charge.status !== 'CANCELLED' ||
                      filters.situacao === 'CANCELLED'),
                )}
                data={data}
                today={today}
              />
            </>
          )}
          <Panel
            title={tab === 'pagar' ? 'Nova despesa' : 'Nova receita avulsa'}
          >
            <EntryForm
              direction={tab === 'pagar' ? 'EXPENSE' : 'INCOME'}
              today={today}
            />
          </Panel>
          <h2>{tab === 'pagar' ? 'Despesas' : 'Receitas avulsas'}</h2>
          <EntryTable
            entries={data.entries.filter(
              (entry) =>
                entry.direction === (tab === 'pagar' ? 'EXPENSE' : 'INCOME') &&
                matchMonth(entry.dueDate) &&
                matchStatus(
                  entry.settledAt
                    ? 'PAID'
                    : entry.dueDate.slice(0, 10) < today
                      ? 'OVERDUE'
                      : entry.dueDate.slice(0, 10) === today
                        ? 'DUE'
                        : 'OPEN',
                ),
            )}
            data={data}
            today={today}
          />
        </>
      )}
      {tab === 'saldos' && (
        <>
          <Panel title="Nova conta">
            <AccountForm />
          </Panel>
          <div className="grid two">
            {balances.map((account) => (
              <Panel title={account.name} key={account.id}>
                <p className="price">{money(account.balance)}</p>
                <details>
                  <summary>Editar conta</summary>
                  <AccountForm account={account} />
                </details>
              </Panel>
            ))}
          </div>
        </>
      )}
      {(tab === 'fluxo' || tab === 'dre') && (
        <MonthlyReport
          data={data}
          today={today}
          year={
            /^20\d{2}$|^2100$/.test(filters.ano ?? '')
              ? filters.ano!
              : today.slice(0, 4)
          }
          cash={tab === 'fluxo' || filters.regime === 'caixa'}
          dre={tab === 'dre'}
        />
      )}
    </>
  );
}
