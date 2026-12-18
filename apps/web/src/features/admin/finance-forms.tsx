'use client';

import { ActionForm, cents, field } from '@/components/action-form';
import type { Account, Charge, Entry } from '@/lib/types';

function SettlementFields({
  accounts,
  today,
}: {
  accounts: Account[];
  today: string;
}) {
  return (
    <div className="grid two">
      <label>
        Data da baixa
        <input
          type="date"
          name="date"
          defaultValue={today}
          max={today}
          required
        />
      </label>
      <label>
        Conta
        <select name="accountId" required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function ChargePaymentForm({
  charge,
  accounts,
  today,
}: {
  charge: Charge;
  accounts: Account[];
  today: string;
}) {
  return (
    <ActionForm
      path={`admin/finance/charges/${charge.id}/payment`}
      label="Registrar recebimento"
      payload={(data) => ({
        accountId: field(data, 'accountId'),
        date: field(data, 'date'),
        method: field(data, 'method'),
        amount: field(data, 'amount') ? cents(data, 'amount') : undefined,
      })}
    >
      <SettlementFields accounts={accounts} today={today} />
      <div className="grid two">
        <label>
          Forma de pagamento
          <select name="method">
            {['PIX', 'Boleto', 'Dinheiro', 'Transferência', 'Cartão'].map(
              (method) => (
                <option key={method}>{method}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Valor recebido (R$)
          <input
            type="number"
            name="amount"
            min="0"
            step="0.01"
            placeholder="Calcular pela data"
          />
        </label>
      </div>
    </ActionForm>
  );
}

export function EntrySettlementForm({
  entry,
  accounts,
  today,
}: {
  entry: Entry;
  accounts: Account[];
  today: string;
}) {
  return (
    <ActionForm
      path={`admin/finance/entries/${entry.id}/settlement`}
      method="PATCH"
      label="Confirmar baixa"
      payload={(data) => ({
        accountId: field(data, 'accountId'),
        date: field(data, 'date'),
      })}
    >
      <SettlementFields accounts={accounts} today={today} />
    </ActionForm>
  );
}

export function EntryForm({
  direction,
  today,
  entry,
}: {
  direction: Entry['direction'];
  today: string;
  entry?: Entry;
}) {
  return (
    <ActionForm
      path={
        entry ? `admin/finance/entries/${entry.id}` : 'admin/finance/entries'
      }
      method={entry ? 'PATCH' : 'POST'}
      clear={!entry}
      payload={(data) => ({
        direction,
        description: field(data, 'description'),
        category: field(data, 'category'),
        amount: cents(data, 'amount'),
        dueDate: field(data, 'dueDate'),
        competence: field(data, 'competence'),
        ...(entry && { reason: field(data, 'reason') }),
      })}
    >
      <div className="grid three">
        <label>
          Descrição
          <input
            name="description"
            defaultValue={entry?.description}
            maxLength={180}
            required
          />
        </label>
        <label>
          Categoria
          <input
            name="category"
            defaultValue={entry?.category}
            maxLength={80}
            required
          />
        </label>
        <label>
          Valor (R$)
          <input
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            defaultValue={entry ? entry.amount / 100 : undefined}
            required
          />
        </label>
        <label>
          Vencimento
          <input
            name="dueDate"
            type="date"
            defaultValue={entry?.dueDate.slice(0, 10) ?? today}
            required
          />
        </label>
        <label>
          Competência
          <input
            name="competence"
            type="date"
            defaultValue={entry?.competence.slice(0, 10) ?? today}
            required
          />
        </label>
      </div>
      {entry && (
        <label>
          Motivo da correção
          <textarea name="reason" minLength={5} maxLength={500} required />
        </label>
      )}
    </ActionForm>
  );
}

export function FinanceReasonForm({
  path,
  method = 'POST',
  label,
  confirm,
}: {
  path: string;
  method?: string;
  label: string;
  confirm: string;
}) {
  return (
    <ActionForm
      path={path}
      method={method}
      label={label}
      confirm={confirm}
      payload={(data) => ({ reason: field(data, 'reason') })}
    >
      <label>
        Motivo
        <textarea name="reason" minLength={5} maxLength={500} required />
      </label>
    </ActionForm>
  );
}

export function AccountForm({ account }: { account?: Account }) {
  return (
    <ActionForm
      path={
        account
          ? `admin/finance/accounts/${account.id}`
          : 'admin/finance/accounts'
      }
      method={account ? 'PATCH' : 'POST'}
      clear={!account}
      payload={(data) => ({
        name: field(data, 'name'),
        openingBalance: cents(data, 'openingBalance'),
      })}
    >
      <div className="grid two">
        <label>
          Nome da conta
          <input
            name="name"
            defaultValue={account?.name}
            maxLength={80}
            required
          />
        </label>
        <label>
          Saldo inicial (R$)
          <input
            name="openingBalance"
            type="number"
            step="0.01"
            defaultValue={(account?.openingBalance ?? 0) / 100}
            required
          />
        </label>
      </div>
    </ActionForm>
  );
}
