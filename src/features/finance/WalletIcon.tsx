import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import BusinessCenterOutlinedIcon from '@mui/icons-material/BusinessCenterOutlined';
import LocalAtmOutlinedIcon from '@mui/icons-material/LocalAtmOutlined';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import ShowChartOutlinedIcon from '@mui/icons-material/ShowChartOutlined';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import type { WalletType } from '@/types/finance';

const icons = {
  checking: AccountBalanceOutlinedIcon,
  jointAccount: AccountBalanceWalletOutlinedIcon,
  personalAccount: AccountBalanceOutlinedIcon,
  bankSavings: SavingsOutlinedIcon,
  deposit: SavingsOutlinedIcon,
  studyFund: BusinessCenterOutlinedIcon,
  providentFund: BusinessCenterOutlinedIcon,
  investmentProvidentFund: ShowChartOutlinedIcon,
  pensionFund: BusinessCenterOutlinedIcon,
  pensionSavings: SavingsOutlinedIcon,
  investmentPortfolio: ShowChartOutlinedIcon,
  cash: LocalAtmOutlinedIcon,
  other: AccountBalanceWalletOutlinedIcon,
};

interface WalletIconProps extends SvgIconProps {
  type: WalletType;
}

export function WalletIcon({ type, ...props }: WalletIconProps) {
  const Icon = icons[type];
  return <Icon aria-hidden="true" {...props} />;
}