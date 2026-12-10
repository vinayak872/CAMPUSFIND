import {
  BookOpen,
  CreditCard,
  KeyRound,
  Laptop,
  Package,
  Wallet,
  Watch,
} from 'lucide-react';

export default function CategoryIcon({ category, className = 'h-6 w-6' }) {
  switch (category) {
    case 'Electronics':
      return <Laptop className={className} aria-hidden="true" />;
    case 'ID Cards':
      return <CreditCard className={className} aria-hidden="true" />;
    case 'Wallets':
      return <Wallet className={className} aria-hidden="true" />;
    case 'Keys':
      return <KeyRound className={className} aria-hidden="true" />;
    case 'Books':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Accessories':
      return <Watch className={className} aria-hidden="true" />;
    default:
      return <Package className={className} aria-hidden="true" />;
  }
}
