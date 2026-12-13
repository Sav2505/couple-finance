import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Collapse, IconButton, InputAdornment, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ExpandMoreOutlinedIcon from '@mui/icons-material/ExpandMoreOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import { isPensionWalletType, type AppSettings, type PlanningSettings, type Wallet } from '@/types/finance';
import { formatMoney } from '@/utils/format';
import { calculateProjection, isValidProjectionDate, projectionDate, selectProjectionPeriods } from '@/utils/projection';
import { getSelectionKey, readExcludedWallets } from '@/utils/summarySelection';
import { getWalletDisplayName, getWalletTypeOwnerLabel } from '@/utils/wallet';

interface PlanningPageProps {
  wallets: Wallet[];
  settings: AppSettings;
  saving: boolean;
  onSave: (planning: PlanningSettings) => Promise<boolean>;
}

type WalletFields = Record<number, { annualReturn: string; monthlyContribution: string; externalContribution: string }>;
type PlannedEntryFields = { id: string; reason: string; amount: string; date: string; walletId: string; notes: string };

function validNumber(value: string, min: number, max: number) {
  return value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;
}

export function PlanningPage({ wallets, settings, saving, onSave }: PlanningPageProps) {
  const [startDate] = useState(() => new Date());
  const [excludedWallets] = useState(() => readExcludedWallets(getSelectionKey()));
  const checkingWallets = wallets.filter((wallet) => ['checking', 'jointAccount', 'personalAccount'].includes(wallet.type))
    .sort((first, second) => Number(second.type === 'checking') - Number(first.type === 'checking') || first.id - second.id);
  const [checkingWalletId, setCheckingWalletId] = useState(() =>
    checkingWallets.find((wallet) => wallet.id === settings.planning?.checkingWalletId)?.id ?? checkingWallets[0]?.id);
  const [income, setIncome] = useState(String(settings.planning?.monthlyIncome ?? 0));
  const [expenses, setExpenses] = useState(String(settings.planning?.monthlyExpenses ?? 0));
  const [period, setPeriod] = useState(String(settings.planning?.forecastPeriod?.value ?? 5));
  const [periodUnit, setPeriodUnit] = useState<'months' | 'years'>(settings.planning?.forecastPeriod?.unit ?? 'years');
  const [walletFields, setWalletFields] = useState<WalletFields>(() => Object.fromEntries(wallets.map((wallet) => [wallet.id, {
    annualReturn: String(settings.planning?.wallets?.[wallet.id]?.annualReturn ?? 0),
    monthlyContribution: String(settings.planning?.wallets?.[wallet.id]?.monthlyContribution ?? wallet.monthlyContribution ?? 0),
    externalContribution: String(settings.planning?.wallets?.[wallet.id]?.externalContribution ?? 0),
  }])));
  const [plannedExpenses, setPlannedExpenses] = useState<PlannedEntryFields[]>(() => (settings.planning?.plannedExpenses ?? []).map((expense) => ({
    ...expense, amount: String(expense.amount), walletId: String(expense.walletId), notes: expense.notes ?? '',
  })));
  const [plannedIncomes, setPlannedIncomes] = useState<PlannedEntryFields[]>(() => (settings.planning?.plannedIncomes ?? []).map((item) => ({
    id: item.id, reason: item.source, amount: String(item.amount), date: item.date, walletId: String(item.walletId), notes: item.notes ?? '',
  })));
  const [expandedEntries, setExpandedEntries] = useState<Set<string>>(() => new Set());
  const [showMonths, setShowMonths] = useState(false);
  const [breakdown, setBreakdown] = useState<'monthly' | 'yearly'>('monthly');
  const [saved, setSaved] = useState(false);
  const currency = settings.currency;
  const amountValid = (value: string) => validNumber(value, 0, 1_000_000_000_000);
  const entryValid = (item: PlannedEntryFields) => item.reason.trim() !== '' && validNumber(item.amount, 0.01, 1_000_000_000_000)
    && isValidProjectionDate(item.date)
    && wallets.some((wallet) => String(wallet.id) === item.walletId);
  const expensesValid = plannedExpenses.every(entryValid);
  const incomesValid = plannedIncomes.every(entryValid);
  const periodValid = validNumber(period, 1, periodUnit === 'years' ? 50 : 600) && Number.isInteger(Number(period));
  const forecastMonths = Number(period) * (periodUnit === 'years' ? 12 : 1);
  const fieldsValid = amountValid(income) && amountValid(expenses) && wallets.every((wallet) => {
    const fields = walletFields[wallet.id];
    return fields && amountValid(fields.monthlyContribution) && amountValid(fields.externalContribution)
      && Number(fields.externalContribution) <= Number(fields.monthlyContribution) && validNumber(fields.annualReturn, -100, 1000);
  });
  const available = Number(income) - Number(expenses);
  const allocated = wallets.reduce((sum, wallet) => sum + Number(walletFields[wallet.id]?.monthlyContribution || 0) - Number(walletFields[wallet.id]?.externalContribution || 0), 0);
  const missingChecking = checkingWallets.length === 0
    && (Number(income) !== 0 || Number(expenses) !== 0 || allocated !== 0);
  const projection = fieldsValid && periodValid && expensesValid && incomesValid && !missingChecking ? calculateProjection(wallets.map((wallet) => ({
    id: wallet.id,
    balance: wallet.balance,
    isPension: isPensionWalletType(wallet.type),
    includeInTotal: !excludedWallets.includes(wallet.id),
    isChecking: wallet.id === checkingWalletId,
    annualReturn: Number(walletFields[wallet.id].annualReturn),
    monthlyContribution: Number(walletFields[wallet.id].monthlyContribution),
    externalContribution: Number(walletFields[wallet.id].externalContribution),
    managementFeeFromBalance: wallet.managementFeeFromBalance,
    managementFeeFromDeposit: wallet.managementFeeFromDeposit,
  })), forecastMonths, [
    ...plannedExpenses.map((expense) => ({ walletId: Number(expense.walletId), amount: Number(expense.amount), date: expense.date })),
    ...plannedIncomes.map((item) => ({ walletId: Number(item.walletId), amount: Number(item.amount), date: item.date, kind: 'income' as const })),
  ], startDate, { income: Number(income), expenses: Number(expenses) }) : null;
  const result = projection?.[forecastMonths];
  const periodLabel = periodValid
    ? periodUnit === 'years'
      ? Number(period) === 1 ? 'שנה' : `${Number(period)} שנים`
      : Number(period) === 1 ? 'חודש' : `${Number(period)} חודשים`
    : null;

  function updateWallet(id: number, field: 'annualReturn' | 'monthlyContribution' | 'externalContribution', value: string) {
    setWalletFields((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
    setSaved(false);
  }

  function updateExpense(id: string, field: keyof Omit<PlannedEntryFields, 'id'>, value: string) {
    setPlannedExpenses((current) => current.map((expense) => expense.id === id ? { ...expense, [field]: value } : expense));
    setSaved(false);
  }

  function updateIncome(id: string, field: keyof Omit<PlannedEntryFields, 'id'>, value: string) {
    setPlannedIncomes((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
    setSaved(false);
  }

  function toggleEntry(key: string) {
    setExpandedEntries((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fieldsValid || !periodValid || !expensesValid || !incomesValid) return;
    const planning: PlanningSettings = {
      monthlyIncome: Number(income),
      monthlyExpenses: Number(expenses),
      checkingWalletId,
      forecastPeriod: { value: Number(period), unit: periodUnit },
      wallets: Object.fromEntries(wallets.map((wallet) => [wallet.id, {
        annualReturn: Number(walletFields[wallet.id].annualReturn),
        monthlyContribution: Number(walletFields[wallet.id].monthlyContribution),
        externalContribution: Number(walletFields[wallet.id].externalContribution),
      }])),
      plannedExpenses: plannedExpenses.map((expense) => ({
        id: expense.id, reason: expense.reason.trim(), amount: Number(expense.amount), date: expense.date,
        walletId: Number(expense.walletId), notes: expense.notes.trim() || undefined,
      })),
      plannedIncomes: plannedIncomes.map((item) => ({
        id: item.id, source: item.reason.trim(), amount: Number(item.amount), date: item.date,
        walletId: Number(item.walletId), notes: item.notes.trim() || undefined,
      })),
    };
    setSaved(await onSave(planning));
  }

  const monthLabel = (month: number) => {
    return new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'long', year: 'numeric' }).format(projectionDate(startDate, month));
  };

  return (
    <Box className="page-content planning-page">
      <Box className="page-heading">
        <Typography variant="h1" component="h1">תכנון עתידי</Typography>
        <Typography color="text.secondary">תחזית אישית לפי התקופה שתבחרו</Typography>
      </Box>

      <Box className="planning-period">
        <TextField
          label="תקופת התחזית"
          type="number"
          size="small"
          value={period}
          onChange={(event) => { setPeriod(event.target.value); setSaved(false); }}
          error={!periodValid}
          helperText={!periodValid ? `יש להזין מספר שלם בין 1 ל־${periodUnit === 'years' ? 50 : 600}` : undefined}
          inputProps={{ min: 1, max: periodUnit === 'years' ? 50 : 600, step: 1 }}
        />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={periodUnit}
          onChange={(_event, unit: 'months' | 'years' | null) => { if (unit) { setPeriodUnit(unit); setSaved(false); } }}
          aria-label="יחידת תקופת התחזית"
        >
          <ToggleButton value="years">שנים</ToggleButton>
          <ToggleButton value="months">חודשים</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Box className="planning-summary" aria-live="polite">
        <Typography className="planning-summary__label">{periodLabel ? `הסכום המשוער בעוד ${periodLabel}` : 'הסכום המשוער'}</Typography>
        <Typography className="planning-summary__amount" dir="ltr">{result ? formatMoney(result.total, currency) : '—'}</Typography>
        {wallets.some((wallet) => isPensionWalletType(wallet.type)) && result && (
          <Typography className="planning-summary__pension">פנסיה בנפרד: <span dir="ltr">{formatMoney(result.pensionTotal, currency)}</span></Typography>
        )}
      </Box>
      {wallets.some((wallet) => !isPensionWalletType(wallet.type) && excludedWallets.includes(wallet.id)) && <Alert severity="info">הסכום בתחזית כולל את הקופות שנבחרו בסיכום הראשי. קופות שהוחרגו עדיין מופיעות בפירוט וההפקדות אליהן משפיעות על החשבון.</Alert>}
      {missingChecking && <Alert severity="warning">כדי לחשב הכנסות, הוצאות והפקדות מהחשבון, יש להוסיף חשבון עו״ש, אישי או משותף.</Alert>}
      {settings.planning?.checkingWalletId !== undefined && !checkingWallets.some((wallet) => wallet.id === settings.planning?.checkingWalletId) && <Alert severity="warning">חשבון התזרים שנשמר אינו קיים או אינו מוגדר כחשבון. יש לבדוק את החשבון שנבחר לתכנון.</Alert>}

      <Box component="form" onSubmit={handleSubmit} className="planning-form">
        <section className="planning-section">
          <Typography variant="h2" component="h2">הכנסות והוצאות חודשיות</Typography>
          <Box className="planning-budget-fields">
            <TextField label="הכנסות בחודש" type="number" value={income} onChange={(event) => { setIncome(event.target.value); setSaved(false); }} error={!amountValid(income)} inputProps={{ min: 0, max: 1_000_000_000_000, step: 'any' }} />
            <TextField label="הוצאות בחודש" type="number" value={expenses} onChange={(event) => { setExpenses(event.target.value); setSaved(false); }} error={!amountValid(expenses)} inputProps={{ min: 0, max: 1_000_000_000_000, step: 'any' }} />
          </Box>
          {checkingWallets.length > 0 && <TextField select label="חשבון לתזרים החודשי" size="small" value={checkingWalletId ?? ''} onChange={(event) => { setCheckingWalletId(Number(event.target.value)); setSaved(false); }}>
            {checkingWallets.map((wallet) => <MenuItem key={wallet.id} value={wallet.id}>{getWalletDisplayName(wallet, settings)} ({wallet.id})</MenuItem>)}
          </TextField>}
          {amountValid(income) && amountValid(expenses) && (
            <Typography className="planning-budget-total">{available < 0 ? 'גירעון חודשי' : 'פנוי לחיסכון'}: <strong dir="ltr">{formatMoney(Math.abs(available), currency)}</strong></Typography>
          )}
        </section>

        <section className="planning-section">
          <Typography variant="h2" component="h2">הקופות בתכנון</Typography>
          {wallets.length === 0 ? <Typography color="text.secondary">לא נוספו קופות עדיין.</Typography> : (
            <Box className="planning-wallets">
              {wallets.map((wallet) => {
                const fields = walletFields[wallet.id];
                const displayName = getWalletTypeOwnerLabel(wallet, settings);
                return (
                  <Box className="planning-wallet" key={wallet.id}>
                    <Box className="planning-wallet__name">
                      <Typography component="h3">{displayName}</Typography>
                      <Typography color="text.secondary">יתרה נוכחית: <span dir="ltr">{formatMoney(wallet.balance, currency)}</span></Typography>
                    </Box>
                    <TextField label="הפקדה חודשית" type="number" size="small" value={fields.monthlyContribution} onChange={(event) => updateWallet(wallet.id, 'monthlyContribution', event.target.value)} error={!amountValid(fields.monthlyContribution)} inputProps={{ min: 0, max: 1_000_000_000_000, step: 'any', 'aria-label': `הפקדה חודשית: ${displayName}` }} />
                    <TextField label="מתוכה ממקור חיצוני" type="number" size="small" value={fields.externalContribution} onChange={(event) => updateWallet(wallet.id, 'externalContribution', event.target.value)} error={!amountValid(fields.externalContribution) || Number(fields.externalContribution) > Number(fields.monthlyContribution)} inputProps={{ min: 0, max: Number(fields.monthlyContribution) || 0, step: 'any', 'aria-label': `הפקדה ממקור חיצוני: ${displayName}` }} />
                    <TextField label="תשואה שנתית" type="number" size="small" value={fields.annualReturn} onChange={(event) => updateWallet(wallet.id, 'annualReturn', event.target.value)} error={!validNumber(fields.annualReturn, -100, 1000)} inputProps={{ min: -100, max: 1000, step: 'any', 'aria-label': `תשואה שנתית: ${displayName}` }} InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }} />
                  </Box>
                );
              })}
            </Box>
          )}
          {fieldsValid && wallets.length > 0 && (
            allocated > Math.max(available, 0) || available < 0 ? (
              <Alert severity="warning">{available < 0 ? 'ההוצאות גבוהות מההכנסות. ' : ''}{allocated > Math.max(available, 0) && `ההפקדות המתוכננות הן ${formatMoney(allocated, currency)} בחודש ואינן מכוסות במלואן מהסכום הפנוי.`}</Alert>
            ) : (
              <Typography className="planning-allocation">הוקצו {formatMoney(allocated, currency)} בחודש · נותרו ללא הקצאה {formatMoney(available - allocated, currency)}</Typography>
            )
          )}
          {!fieldsValid && <Alert severity="error">יש להזין סכומים תקינים, הפקדה חיצונית שאינה עולה על ההפקדה הכוללת ותשואה בין ‎-100% ל־1,000%.</Alert>}
        </section>

        <section className="planning-section">
          <Box className="planning-expenses-heading">
            <Typography variant="h2" component="h2">הכנסות צפויות</Typography>
            <Button type="button" size="small" startIcon={<AddOutlinedIcon />} disabled={wallets.length === 0} onClick={() => {
              const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
              setPlannedIncomes((current) => [...current, { id, reason: '', amount: '', date: '', walletId: String(wallets[0].id), notes: '' }]);
              setExpandedEntries((current) => new Set(current).add(`income-${id}`));
              setSaved(false);
            }}>הוספת הכנסה</Button>
          </Box>
          {plannedIncomes.length === 0 && <Typography color="text.secondary">{wallets.length ? 'לא נוספו הכנסות צפויות.' : 'יש להוסיף קופה כדי לתכנן הכנסה.'}</Typography>}
          {plannedIncomes.map((item, index) => (
            <Box className="planning-expense" key={item.id}>
              <Box className="planning-expense__heading">
                <Button type="button" className="planning-expense__toggle" aria-expanded={expandedEntries.has(`income-${item.id}`)} onClick={() => toggleEntry(`income-${item.id}`)}>
                  <Typography component="span">{item.reason.trim() || `הכנסה ${index + 1}`}</Typography>
                  <ExpandMoreOutlinedIcon className={expandedEntries.has(`income-${item.id}`) ? 'is-expanded' : ''} />
                </Button>
                {expandedEntries.has(`income-${item.id}`) && <Tooltip title="מחיקת הכנסה"><IconButton type="button" aria-label={`מחיקת ${item.reason.trim() || `הכנסה ${index + 1}`}`} onClick={() => {
                  setPlannedIncomes((current) => current.filter((entry) => entry.id !== item.id));
                  setExpandedEntries((current) => { const next = new Set(current); next.delete(`income-${item.id}`); return next; });
                  setSaved(false);
                }}><DeleteOutlineIcon /></IconButton></Tooltip>}
              </Box>
              <Collapse in={expandedEntries.has(`income-${item.id}`)}>
              <Box className="planning-expense__fields">
                <TextField label="מקור ההכנסה" placeholder="למשל מענק או מתנה" size="small" value={item.reason} onChange={(event) => updateIncome(item.id, 'reason', event.target.value)} required inputProps={{ 'aria-label': `מקור הכנסה ${index + 1}` }} />
                <TextField label="סכום" type="number" size="small" value={item.amount} onChange={(event) => updateIncome(item.id, 'amount', event.target.value)} required error={item.amount !== '' && !validNumber(item.amount, 0.01, 1_000_000_000_000)} inputProps={{ min: 0.01, max: 1_000_000_000_000, step: 'any', 'aria-label': `סכום הכנסה ${index + 1}` }} />
                <TextField label="תאריך ההכנסה" type="date" size="small" value={item.date} onChange={(event) => updateIncome(item.id, 'date', event.target.value)} required error={item.date !== '' && !isValidProjectionDate(item.date)} helperText={item.date !== '' && !isValidProjectionDate(item.date) ? 'יש להזין תאריך תקין' : undefined} InputLabelProps={{ shrink: true }} inputProps={{ 'aria-label': `תאריך הכנסה ${index + 1}` }} />
                <TextField select label="קופה לקבלת ההכנסה" size="small" value={wallets.some((wallet) => String(wallet.id) === item.walletId) ? item.walletId : ''} onChange={(event) => updateIncome(item.id, 'walletId', event.target.value)} required error={!wallets.some((wallet) => String(wallet.id) === item.walletId)} helperText={!wallets.some((wallet) => String(wallet.id) === item.walletId) ? 'יש לבחור קופה קיימת' : undefined} SelectProps={{ inputProps: { 'aria-label': `קופה לקבלת הכנסה ${index + 1}` } }}>
                  {wallets.map((wallet) => <MenuItem key={wallet.id} value={String(wallet.id)}>{getWalletTypeOwnerLabel(wallet, settings)}</MenuItem>)}
                </TextField>
                <TextField className="planning-expense__notes" label="הערה (לא חובה)" size="small" value={item.notes} onChange={(event) => updateIncome(item.id, 'notes', event.target.value)} inputProps={{ 'aria-label': `הערה להכנסה ${index + 1}` }} />
              </Box>
              </Collapse>
            </Box>
          ))}
          {plannedIncomes.length > 0 && <Typography color="text.secondary" className="planning-expenses-note">הכנסות אלה מתווספות בנפרד מההכנסות החודשיות. יש לוודא שאינן כלולות בהן או ביתרה הנוכחית. הכנסות שתאריכן עבר או מעבר לתקופת התחזית אינן נכללות.</Typography>}
        </section>

        <section className="planning-section">
          <Box className="planning-expenses-heading">
            <Typography variant="h2" component="h2">הוצאות ידועות</Typography>
            <Button type="button" size="small" startIcon={<AddOutlinedIcon />} disabled={wallets.length === 0} onClick={() => {
              const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
              setPlannedExpenses((current) => [...current, { id, reason: '', amount: '', date: '', walletId: String(wallets[0].id), notes: '' }]);
              setExpandedEntries((current) => new Set(current).add(`expense-${id}`));
              setSaved(false);
            }}>הוספת הוצאה</Button>
          </Box>
          {plannedExpenses.length === 0 && <Typography color="text.secondary">{wallets.length ? 'לא נוספו הוצאות ידועות.' : 'יש להוסיף קופה כדי לתכנן הוצאה.'}</Typography>}
          {plannedExpenses.map((expense, index) => (
            <Box className="planning-expense" key={expense.id}>
              <Box className="planning-expense__heading">
                <Button type="button" className="planning-expense__toggle" aria-expanded={expandedEntries.has(`expense-${expense.id}`)} onClick={() => toggleEntry(`expense-${expense.id}`)}>
                  <Typography component="span">{expense.reason.trim() || `הוצאה ${index + 1}`}</Typography>
                  <ExpandMoreOutlinedIcon className={expandedEntries.has(`expense-${expense.id}`) ? 'is-expanded' : ''} />
                </Button>
                {expandedEntries.has(`expense-${expense.id}`) && <Tooltip title="מחיקת הוצאה"><IconButton type="button" aria-label={`מחיקת ${expense.reason.trim() || `הוצאה ${index + 1}`}`} onClick={() => {
                  setPlannedExpenses((current) => current.filter((item) => item.id !== expense.id));
                  setExpandedEntries((current) => { const next = new Set(current); next.delete(`expense-${expense.id}`); return next; });
                  setSaved(false);
                }}><DeleteOutlineIcon /></IconButton></Tooltip>}
              </Box>
              <Collapse in={expandedEntries.has(`expense-${expense.id}`)}>
              <Box className="planning-expense__fields">
                <TextField label="סיבת ההוצאה" placeholder="למשל חתונה או ירח דבש" size="small" value={expense.reason} onChange={(event) => updateExpense(expense.id, 'reason', event.target.value)} required inputProps={{ 'aria-label': `סיבת הוצאה ${index + 1}` }} />
                <TextField label="סכום" type="number" size="small" value={expense.amount} onChange={(event) => updateExpense(expense.id, 'amount', event.target.value)} required error={expense.amount !== '' && !validNumber(expense.amount, 0.01, 1_000_000_000_000)} inputProps={{ min: 0.01, max: 1_000_000_000_000, step: 'any', 'aria-label': `סכום הוצאה ${index + 1}` }} />
                <TextField label="תאריך ההוצאה" type="date" size="small" value={expense.date} onChange={(event) => updateExpense(expense.id, 'date', event.target.value)} required error={expense.date !== '' && !isValidProjectionDate(expense.date)} helperText={expense.date !== '' && !isValidProjectionDate(expense.date) ? 'יש להזין תאריך תקין' : undefined} InputLabelProps={{ shrink: true }} inputProps={{ 'aria-label': `תאריך הוצאה ${index + 1}` }} />
                <TextField select label="קופה לתשלום" size="small" value={wallets.some((wallet) => String(wallet.id) === expense.walletId) ? expense.walletId : ''} onChange={(event) => updateExpense(expense.id, 'walletId', event.target.value)} required error={!wallets.some((wallet) => String(wallet.id) === expense.walletId)} helperText={!wallets.some((wallet) => String(wallet.id) === expense.walletId) ? 'יש לבחור קופה קיימת' : undefined} SelectProps={{ inputProps: { 'aria-label': `קופה לתשלום הוצאה ${index + 1}` } }}>
                  {wallets.map((wallet) => <MenuItem key={wallet.id} value={String(wallet.id)}>{getWalletTypeOwnerLabel(wallet, settings)}</MenuItem>)}
                </TextField>
                <TextField className="planning-expense__notes" label="הערה (לא חובה)" size="small" value={expense.notes} onChange={(event) => updateExpense(expense.id, 'notes', event.target.value)} inputProps={{ 'aria-label': `הערה להוצאה ${index + 1}` }} />
              </Box>
              </Collapse>
            </Box>
          ))}
          {plannedExpenses.length > 0 && <Typography color="text.secondary" className="planning-expenses-note">הוצאות אלה מנוכות בנפרד מההוצאות החודשיות. יש לוודא שאינן כלולות בהן או ביתרה הנוכחית. הוצאות שתאריכן עבר או מעבר לתקופת התחזית אינן נכללות. יתרה שלילית מעידה על חוסר בקופה.</Typography>}
        </section>

        <Box className="planning-actions">
          <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={saving || !fieldsValid || !periodValid || !expensesValid || !incomesValid}>{saving ? 'שומר…' : 'שמירת התכנון'}</Button>
          {saved && <Typography color="success.main" role="status">התכנון נשמר</Typography>}
        </Box>
      </Box>

      {result && wallets.length > 0 && (
        <section className="planning-section planning-results">
          <Typography variant="h2" component="h2">התחזית לפי קופה{periodLabel && <Box component="span" sx={{ fontWeight: 400 }}> - בעוד {periodLabel}</Box>}</Typography>
          <Box className="planning-result-list">
            {wallets.map((wallet) => <Box className="planning-result-row" key={wallet.id}><Typography>{getWalletTypeOwnerLabel(wallet, settings)}</Typography><strong dir="ltr">{formatMoney(result.balances[wallet.id], currency)}</strong></Box>)}
          </Box>
          <Button className="planning-expand" endIcon={<ExpandMoreOutlinedIcon />} aria-expanded={showMonths} onClick={() => setShowMonths(!showMonths)}>{showMonths ? 'הסתרת פירוט' : 'הצגת פירוט'}</Button>
          <Collapse in={showMonths}>
            <ToggleButtonGroup exclusive size="small" value={breakdown} onChange={(_event, value: 'monthly' | 'yearly' | null) => { if (value) setBreakdown(value); }} aria-label="תדירות הפירוט" className="planning-breakdown-toggle">
              <ToggleButton value="monthly">חודשי</ToggleButton>
              <ToggleButton value="yearly">שנתי</ToggleButton>
            </ToggleButtonGroup>
            <TableContainer className="planning-table">
              <Table size="small" aria-label={breakdown === 'monthly' ? 'תחזית חודשית' : 'תחזית שנתית'}>
                <TableHead><TableRow><TableCell>מועד</TableCell><TableCell align="left">קופות</TableCell>{wallets.some((wallet) => isPensionWalletType(wallet.type)) && <TableCell align="left">פנסיה</TableCell>}</TableRow></TableHead>
                <TableBody>{projection && selectProjectionPeriods(projection, breakdown).map((month) => <TableRow key={month.month}><TableCell>{monthLabel(month.month)}</TableCell><TableCell align="left" dir="ltr">{formatMoney(month.total, currency)}</TableCell>{wallets.some((wallet) => isPensionWalletType(wallet.type)) && <TableCell align="left" dir="ltr">{formatMoney(month.pensionTotal, currency)}</TableCell>}</TableRow>)}</TableBody>
              </Table>
            </TableContainer>
          </Collapse>
        </section>
      )}
      <Typography className="planning-disclaimer" color="text.secondary">התחזית היא הערכה בלבד ואינה מבטיחה תשואה. הפקדות ממקור חיצוני אינן מנוכות מהחשבון. אירועים מתוארכים מחושבים בסוף תקופת החודש שבה הם חלים; אירוע שתאריכו היום נכלל בתחזית ואין להזינו אם כבר נכלל ביתרה. התשואה ודמי הניהול מהצבירה מחושבים מדי חודש לפי שיעור שנתי חלקי 12, על יתרה חיובית בלבד, ודמי הניהול מההפקדה מנוכים מההפקדה החודשית. לא מחושבת ריבית על יתרה שלילית. בשל ריבית דריבית התשואה בפועל בחישוב שנתי עשויה להיות שונה מהשיעור שהוזן. סכום שלא הוקצה נשאר בחשבון. מסים אינם נכללים בתחזית.</Typography>
    </Box>
  );
}