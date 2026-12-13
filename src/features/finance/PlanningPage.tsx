import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Collapse, InputAdornment, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import ExpandMoreOutlinedIcon from '@mui/icons-material/ExpandMoreOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import type { AppSettings, PlanningSettings, Wallet } from '@/types/finance';
import { formatMoney } from '@/utils/format';
import { calculateProjection, selectProjectionPeriods } from '@/utils/projection';
import { getWalletTypeOwnerLabel } from '@/utils/wallet';

interface PlanningPageProps {
  wallets: Wallet[];
  settings: AppSettings;
  saving: boolean;
  onSave: (planning: PlanningSettings) => Promise<boolean>;
}

type WalletFields = Record<number, { annualReturn: string; monthlyContribution: string }>;

function validNumber(value: string, min: number, max: number) {
  return value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;
}

export function PlanningPage({ wallets, settings, saving, onSave }: PlanningPageProps) {
  const [income, setIncome] = useState(String(settings.planning?.monthlyIncome ?? 0));
  const [expenses, setExpenses] = useState(String(settings.planning?.monthlyExpenses ?? 0));
  const [period, setPeriod] = useState(String(settings.planning?.forecastPeriod?.value ?? 5));
  const [periodUnit, setPeriodUnit] = useState<'months' | 'years'>(settings.planning?.forecastPeriod?.unit ?? 'years');
  const [walletFields, setWalletFields] = useState<WalletFields>(() => Object.fromEntries(wallets.map((wallet) => [wallet.id, {
    annualReturn: String(settings.planning?.wallets?.[wallet.id]?.annualReturn ?? 0),
    monthlyContribution: String(settings.planning?.wallets?.[wallet.id]?.monthlyContribution ?? wallet.monthlyContribution ?? 0),
  }])));
  const [showMonths, setShowMonths] = useState(false);
  const [breakdown, setBreakdown] = useState<'monthly' | 'yearly'>('monthly');
  const [saved, setSaved] = useState(false);
  const currency = settings.currency;
  const amountValid = (value: string) => validNumber(value, 0, 1_000_000_000_000);
  const periodValid = validNumber(period, 1, periodUnit === 'years' ? 50 : 600) && Number.isInteger(Number(period));
  const forecastMonths = Number(period) * (periodUnit === 'years' ? 12 : 1);
  const fieldsValid = amountValid(income) && amountValid(expenses) && wallets.every((wallet) => {
    const fields = walletFields[wallet.id];
    return fields && amountValid(fields.monthlyContribution) && validNumber(fields.annualReturn, -100, 1000);
  });
  const available = Number(income) - Number(expenses);
  const allocated = wallets.reduce((sum, wallet) => sum + Number(walletFields[wallet.id]?.monthlyContribution || 0), 0);
  const projection = fieldsValid && periodValid ? calculateProjection(wallets.map((wallet) => ({
    id: wallet.id,
    balance: wallet.balance,
    isPension: wallet.type === 'pensionFund',
    annualReturn: Number(walletFields[wallet.id].annualReturn),
    monthlyContribution: Number(walletFields[wallet.id].monthlyContribution),
    managementFeeFromBalance: wallet.managementFeeFromBalance,
    managementFeeFromDeposit: wallet.managementFeeFromDeposit,
  })), forecastMonths) : null;
    <Typography className="planning-disclaimer" color="text.secondary">התחזית היא הערכה בלבד ואינה מבטיחה תשואה. התשואה ודמי הניהול מהצבירה מחושבים מדי חודש לפי שיעור שנתי חלקי 12, ודמי הניהול מההפקדה מנוכים מההפקדה החודשית. בשל ריבית דריבית התשואה בפועל בחישוב שנתי עשויה להיות שונה מהשיעור שהוזן. סכום שלא הוקצה ומסים אינם נכללים בתחזית.</Typography>
  const result = projection?.[forecastMonths];
  const periodLabel = periodValid
    ? periodUnit === 'years'
      ? Number(period) === 1 ? 'שנה' : `${Number(period)} שנים`
      : Number(period) === 1 ? 'חודש' : `${Number(period)} חודשים`
    : null;

  function updateWallet(id: number, field: 'annualReturn' | 'monthlyContribution', value: string) {
    setWalletFields((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fieldsValid || !periodValid) return;
    const planning: PlanningSettings = {
      monthlyIncome: Number(income),
      monthlyExpenses: Number(expenses),
      forecastPeriod: { value: Number(period), unit: periodUnit },
      wallets: Object.fromEntries(wallets.map((wallet) => [wallet.id, {
        annualReturn: Number(walletFields[wallet.id].annualReturn),
        monthlyContribution: Number(walletFields[wallet.id].monthlyContribution),
      }])),
    };
    setSaved(await onSave(planning));
  }

  const monthLabel = (month: number) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() + month);
    return new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(date);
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
        {wallets.some((wallet) => wallet.type === 'pensionFund') && result && (
          <Typography className="planning-summary__pension">פנסיה בנפרד: <span dir="ltr">{formatMoney(result.pensionTotal, currency)}</span></Typography>
        )}
      </Box>

      <Box component="form" onSubmit={handleSubmit} className="planning-form">
        <section className="planning-section">
          <Typography variant="h2" component="h2">הכנסות והוצאות חודשיות</Typography>
          <Box className="planning-budget-fields">
            <TextField label="הכנסות בחודש" type="number" value={income} onChange={(event) => { setIncome(event.target.value); setSaved(false); }} error={!amountValid(income)} inputProps={{ min: 0, max: 1_000_000_000_000, step: 'any' }} />
            <TextField label="הוצאות בחודש" type="number" value={expenses} onChange={(event) => { setExpenses(event.target.value); setSaved(false); }} error={!amountValid(expenses)} inputProps={{ min: 0, max: 1_000_000_000_000, step: 'any' }} />
          </Box>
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
          {!fieldsValid && <Alert severity="error">יש להזין סכומים תקינים ותשואה בין ‎-100% ל־1,000%.</Alert>}
        </section>

        <Box className="planning-actions">
          <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={saving || !fieldsValid || !periodValid}>{saving ? 'שומר…' : 'שמירת התכנון'}</Button>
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
                <TableHead><TableRow><TableCell>מועד</TableCell><TableCell align="left">קופות</TableCell>{wallets.some((wallet) => wallet.type === 'pensionFund') && <TableCell align="left">פנסיה</TableCell>}</TableRow></TableHead>
                <TableBody>{projection && selectProjectionPeriods(projection, breakdown).map((month) => <TableRow key={month.month}><TableCell>{monthLabel(month.month)}</TableCell><TableCell align="left" dir="ltr">{formatMoney(month.total, currency)}</TableCell>{wallets.some((wallet) => wallet.type === 'pensionFund') && <TableCell align="left" dir="ltr">{formatMoney(month.pensionTotal, currency)}</TableCell>}</TableRow>)}</TableBody>
              </Table>
            </TableContainer>
          </Collapse>
        </section>
      )}
      <Typography className="planning-disclaimer" color="text.secondary">התחזית היא הערכה בלבד ואינה מבטיחה תשואה. התשואה החודשית מחושבת כתשואה השנתית חלקי 12, וההפקדה מתווספת בסוף החודש. בשל ריבית דריבית התשואה בפועל בחישוב שנתי עשויה להיות שונה מהשיעור שהוזן. סכום שלא הוקצה אינו נכלל בתחזית; מסים ודמי ניהול אינם מחושבים.</Typography>
    </Box>
  );
}