import MonthCompareCard from '../components/MonthCompareCard.jsx';
import GoalCard from '../components/GoalCard.jsx';
import EndOfDayCard from '../components/EndOfDayCard.jsx';
import OtherIncomeCard from '../components/OtherIncomeCard.jsx';
import CasualsOwedCard from '../components/CasualsOwedCard.jsx';
import PaceCard from '../components/PaceCard.jsx';

// The extra summaries, kept off the Dashboard: this month vs last, the monthly goal, today, and other income.
export default function Glance() {
  return (
    <div className="space-y-4" data-glance-page="1">
      <MonthCompareCard />
      <PaceCard />
      <GoalCard />
      <EndOfDayCard />
      <OtherIncomeCard />
      <CasualsOwedCard />
    </div>
  );
}