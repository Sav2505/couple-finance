import { useState, type FormEvent } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { heIL } from '@mui/x-date-pickers/locales';
import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/he';
import type { Wallet, WalletInput, WalletLiquidity, WalletOwner, WalletType } from '@/types/finance';
import { walletLiquidityOptions, walletTypeDefaultLiquidity, walletTypeOptions } from '@/constants/walletTypes';

interface WalletFormDialogProps {
  open: boolean;
  wallet: Wallet | null;
  partnerOneName: string;
  partnerTwoName: string;
  annualReturn?: number;
  monthlyContribution?: number;
  saveError?: string | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: WalletInput, wallet?: Wallet, annualReturn?: number) => Promise<boolean>;
}

function makeInitialValues(wallet: Wallet | null): WalletInput {
  return {
    name: wallet?.name ?? '',
    type: wallet?.type ?? 'checking',
    customType: wallet?.customType ?? '',
    balance: wallet?.balance ?? 0,
    owner: wallet?.owner ?? 'shared',
    company: wallet?.company ?? '',
    track: wallet?.track ?? '',
    monthlyContribution: wallet?.monthlyContribution,
    managementFeeFromBalance: wallet?.managementFeeFromBalance,
    managementFeeFromDeposit: wallet?.managementFeeFromDeposit,
    notes: wallet?.notes ?? '',
  };
}

export function WalletFormDialog({ open, wallet, partnerOneName, partnerTwoName, annualReturn, monthlyContribution, saveError, saving, onClose, onSubmit }: WalletFormDialogProps) {
  const [values, setValues] = useState(() => makeInitialValues(wallet));
  const [liquidity, setLiquidity] = useState<WalletLiquidity | ''>(
    wallet?.type === 'pensionFund' ? 'other' : wallet?.liquidity ?? walletTypeDefaultLiquidity[wallet?.type ?? 'checking'],
  );
  const [liquidityDate, setLiquidityDate] = useState<Dayjs | null>(wallet?.liquidityDate ? dayjs(wallet.liquidityDate) : null);
  const [balanceInput, setBalanceInput] = useState(String(values.balance));
  const [annualReturnInput, setAnnualReturnInput] = useState(annualReturn == null ? '' : String(annualReturn));
  const [monthlyContributionInput, setMonthlyContributionInput] = useState(monthlyContribution == null ? '' : String(monthlyContribution));
  const [managementFeeFromBalanceInput, setManagementFeeFromBalanceInput] = useState(wallet?.managementFeeFromBalance == null ? '' : String(wallet.managementFeeFromBalance));
  const [managementFeeFromDepositInput, setManagementFeeFromDepositInput] = useState(wallet?.managementFeeFromDeposit == null ? '' : String(wallet.managementFeeFromDeposit));
  const [formError, setFormError] = useState<string | null>(null);
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('sm'));

  function update<K extends keyof WalletInput>(key: K, value: WalletInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const balance = Number(balanceInput);
    const parsedAnnualReturn = parseOptionalNumber(annualReturnInput);
    const monthlyContribution = parseOptionalNumber(monthlyContributionInput);
    const managementFeeFromBalance = parseOptionalNumber(managementFeeFromBalanceInput);
    const managementFeeFromDeposit = parseOptionalNumber(managementFeeFromDepositInput);
    if (!balanceInput.trim() || !Number.isFinite(balance)) {
      setFormError('צריך להזין סכום תקין.');
      return;
    }
    if (parsedAnnualReturn !== undefined && (!Number.isFinite(parsedAnnualReturn) || parsedAnnualReturn < -100 || parsedAnnualReturn > 1000)) {
      setFormError('התשואה השנתית צריכה להיות בין ‎-100% ל־1,000%.');
      return;
    }
    if (!liquidity) {
      setFormError('צריך לבחור רמת נזילות.');
      return;
    }
    if (liquidity === 'date' && (!liquidityDate || !liquidityDate.isValid())) {
      setFormError('צריך לבחור תאריך נזילות תקין.');
      return;
    }
    if ([monthlyContribution, managementFeeFromBalance, managementFeeFromDeposit].some((value) => value !== undefined && (!Number.isFinite(value) || value < 0))) {
      setFormError('הפקדה חודשית ודמי ניהול צריכים להיות מספרים חיוביים או אפס.');
      return;
    }
    if ([managementFeeFromBalance, managementFeeFromDeposit].some((value) => value !== undefined && value > 100)) {
      setFormError('דמי ניהול לא יכולים לעלות על 100%.');
      return;
    }
    if (values.type === 'other' && !values.customType?.trim()) {
      setFormError('צריך לציין את סוג הקופה.');
      return;
    }

    setFormError(null);
    const input: WalletInput = {
      ...values,
      liquidity,
      liquidityDate: liquidity === 'date' && liquidityDate ? liquidityDate.format('YYYY-MM-DD') : null,
      name: values.name.trim(),
      customType: values.customType?.trim() || undefined,
      company: values.company?.trim() || undefined,
      track: values.track?.trim() || undefined,
      balance,
      monthlyContribution,
      managementFeeFromBalance,
      managementFeeFromDeposit,
      notes: values.notes?.trim() || undefined,
    };
    const saved = await onSubmit(input, wallet ?? undefined, parsedAnnualReturn);
    if (saved) onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} fullScreen={mobile} fullWidth maxWidth="sm" aria-labelledby="wallet-form-title">
      <form onSubmit={handleSubmit}>
        <DialogTitle id="wallet-form-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {wallet ? 'עריכת קופה' : 'קופה חדשה'}
          <IconButton aria-label="סגירה" onClick={onClose} edge="end" size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="שם הקופה (לא חובה)"
              value={values.name}
              onChange={(event) => update('name', event.target.value)}
              autoFocus={!mobile}
              inputProps={{ maxLength: 80 }}
            />
            <TextField
              select
              label="סוג הקופה"
              value={values.type}
              onChange={(event) => {
                const type = event.target.value as WalletType;
                update('type', type);
                setLiquidity(walletTypeDefaultLiquidity[type]);
              }}
              required
            >
              {walletTypeOptions.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
            {values.type === 'other' && (
              <TextField
                label="סוג מותאם אישית"
                value={values.customType}
                onChange={(event) => update('customType', event.target.value)}
                required
                inputProps={{ maxLength: 60 }}
              />
            )}
            <TextField
              label="סכום נוכחי"
              type="number"
              value={balanceInput}
              onChange={(event) => setBalanceInput(event.target.value)}
              required
              inputProps={{ step: '0.01', inputMode: 'decimal' }}
            />
            <TextField
              select
              label="בעלות"
              value={values.owner}
              onChange={(event) => update('owner', event.target.value as WalletOwner)}
              required
            >
              <MenuItem value="shared">משותף</MenuItem>
              <MenuItem value="partnerOne">{partnerOneName.trim() || 'בן/בת זוג 1'}</MenuItem>
              <MenuItem value="partnerTwo">{partnerTwoName.trim() || 'בן/בת זוג 2'}</MenuItem>
            </TextField>
            <TextField
              select
              label="נזילות"
              value={liquidity}
              onChange={(event) => setLiquidity(event.target.value as WalletLiquidity)}
              disabled={values.type === 'pensionFund'}
              required
            >
              <MenuItem value="" disabled>בחירת נזילות</MenuItem>
              {walletLiquidityOptions.map(([value, label]) => (
                <MenuItem key={value} value={value}>{label}</MenuItem>
              ))}
            </TextField>
            {liquidity === 'date' && (
              <LocalizationProvider
                dateAdapter={AdapterDayjs}
                adapterLocale="he"
                localeText={heIL.components.MuiLocalizationProvider.defaultProps.localeText}
              >
                <DatePicker
                  label="תאריך נזילות"
                  value={liquidityDate}
                  onChange={setLiquidityDate}
                  format="DD/MM/YYYY"
                  slotProps={{ textField: { required: true, fullWidth: true } }}
                />
              </LocalizationProvider>
            )}
            <Typography variant="subtitle2" color="text.secondary">פרטי חברה ומסלול</Typography>
            <TextField
              label="שם חברה / גוף מנהל"
              value={values.company}
              onChange={(event) => update('company', event.target.value)}
              inputProps={{ maxLength: 100 }}
            />
            <TextField
              label="מסלול"
              value={values.track}
              onChange={(event) => update('track', event.target.value)}
              inputProps={{ maxLength: 100 }}
            />
            <Typography variant="subtitle2" color="text.secondary">הפקדות ודמי ניהול</Typography>
            {wallet && (
              <TextField
                label="תשואה שנתית (לא חובה)"
                type="number"
                value={annualReturnInput}
                onChange={(event) => setAnnualReturnInput(event.target.value)}
                inputProps={{ min: -100, max: 1000, step: 'any', inputMode: 'decimal' }}
                InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
              />
            )}
            <TextField
              label="הפקדה חודשית"
              type="number"
              value={monthlyContributionInput}
              onChange={(event) => setMonthlyContributionInput(event.target.value)}
              inputProps={{ min: 0, step: '0.01', inputMode: 'decimal' }}
            />
            <TextField
              label="דמי ניהול מצבירה (% לשנה)"
              type="number"
              value={managementFeeFromBalanceInput}
              onChange={(event) => setManagementFeeFromBalanceInput(event.target.value)}
              inputProps={{ min: 0, max: 100, step: 'any', inputMode: 'decimal' }}
            />
            <TextField
              label="דמי ניהול מהפקדה (%)"
              type="number"
              value={managementFeeFromDepositInput}
              onChange={(event) => setManagementFeeFromDepositInput(event.target.value)}
              inputProps={{ min: 0, max: 100, step: 'any', inputMode: 'decimal' }}
            />
            <TextField
              label="הערות"
              value={values.notes}
              onChange={(event) => update('notes', event.target.value)}
              multiline
              minRows={2}
              inputProps={{ maxLength: 300 }}
            />
            {(formError || saveError) && <p className="form-error" role="alert">{formError || saveError}</p>}
          </Stack>
        </DialogContent>
        <DialogActions sx={mobile ? { pb: 'calc(8px + env(safe-area-inset-bottom))' } : undefined}>
          <Button onClick={onClose} disabled={saving}>ביטול</Button>
          <Button type="submit" variant="contained" disabled={saving}>{saving ? 'שומר…' : 'שמירה'}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function parseOptionalNumber(value: string): number | undefined {
  return value.trim() ? Number(value) : undefined;
}