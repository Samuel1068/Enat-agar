import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Calendar,
  Bell,
  HelpCircle,
  FileText,
  AlertTriangle,
  Heart,
  Baby,
  ChevronRight,
  FlaskConical,
  Shield,
  Stethoscope,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import { PatientData } from '../types';
import { calculateGA, calculateEDD, getANCSchedule } from '../lib/pregnancy';
import { cn } from '../lib/utils';

interface PatientDashboardProps {
  patient: PatientData;
  onNavigate: (tab: string) => void;
  notificationEnabled: boolean;
}

const WEEK_COLORS: Record<number, string> = {
  12: 'bg-teal-50 text-teal-700 border-teal-200',
  20: 'bg-blue-50 text-blue-700 border-blue-200',
  26: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  30: 'bg-purple-50 text-purple-700 border-purple-200',
  34: 'bg-rose-50 text-rose-700 border-rose-200',
  36: 'bg-orange-50 text-orange-700 border-orange-200',
  38: 'bg-amber-50 text-amber-700 border-amber-200',
  40: 'bg-red-50 text-red-700 border-red-200',
  41: 'bg-pink-50 text-pink-700 border-pink-200',
  42: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
};

const NAV_ITEMS = [
  { id: 'tracker', label: 'መከታተያ', icon: Activity, desc: 'ሁኔታዎን ይከታተሉ' },
  { id: 'reminders', label: 'ቀጠሮዎች', icon: Calendar, desc: 'ቀጣይ ጥቆማዎች' },
  { id: 'quiz', label: 'ጥያቄ', icon: HelpCircle, desc: 'እውቀትዎን ያሳድጉ' },
  { id: 'danger-signs', label: 'አደገኛ ምልክቶች', icon: AlertTriangle, desc: 'የጤና ማሳሰቢያ' },
  { id: 'general-info', label: 'አጠቃላይ መረጃ', icon: Baby, desc: 'እርግዝና መረጃ' },
  { id: 'testing', label: 'ምርመራ', icon: FlaskConical, desc: 'የምርመራ መረጃ' },
  { id: 'labor', label: 'የምጥ ምልክቶች', icon: Heart, desc: 'የወሊድ ምልክቶች' },
  { id: 'postnatal', label: 'ድህረ ወሊድ', icon: Shield, desc: 'ከወሊድ በኋላ' },
  { id: 'pre-pregnancy', label: 'ቅድመ ዝግጅት', icon: Heart, desc: 'ቅድመ እርግዝና' },
  { id: 'symptoms', label: 'ምልክቶች', icon: Stethoscope, desc: 'የማሳወቂያ ምልክቶች' },
] as const;

export function PatientDashboard({ patient, onNavigate, notificationEnabled }: PatientDashboardProps) {
  const ga = calculateGA(patient);
  const edd = calculateEDD(patient);
  const schedule = useMemo(() => getANCSchedule(patient), [patient]);
  const today = useMemo(() => new Date(), []);

  const nextAppointment = useMemo(
    () => schedule.find(apt => apt.date >= today) ?? null,
    [schedule, today]
  );

  const eddFormatted = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  }).format(edd);

  return (
    <div className="space-y-5">
      {/* Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-500 to-pink-600 text-white p-5 sm:p-6 shadow-lg">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 right-10 w-24 h-24 bg-white/5 rounded-full translate-y-1/3" />

        <div className="relative z-10 space-y-4">
          <div>
            <p className="text-rose-100 text-xs font-semibold uppercase tracking-wider">
              ሰላም {patient.name?.split(' ')[0] || 'እሓ'} 👋
            </p>
            <h2 className="text-xl sm:text-2xl font-bold mt-1">የእርግዝና መከታተያ</h2>
            <p className="text-rose-100 text-xs mt-0.5">በቀጠሮ ላይ ያሉ ሁኔታዎች</p>
          </div>

          <div className="flex items-end gap-1">
            <span className="text-5xl sm:text-6xl font-black tracking-tighter">{ga.weeks}</span>
            <span className="text-base font-bold text-rose-200 ml-1">ሳምንት</span>
            <span className="text-2xl font-bold text-rose-300 ml-2">{ga.days}</span>
            <span className="text-xs text-rose-200 ml-1">ቀን</span>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <div className="bg-white/15 rounded-xl px-3 py-1.5 backdrop-blur-sm">
              <p className="text-[10px] text-rose-200 font-medium">የመውለጃ ቀን</p>
              <p className="text-xs font-bold">{eddFormatted}</p>
            </div>
            <div className="bg-white/15 rounded-xl px-3 py-1.5 backdrop-blur-sm">
              <p className="text-[10px] text-rose-200 font-medium">ቀጣይ ቀጠሮ</p>
              <p className="text-xs font-bold">
                {nextAppointment ? `ሳምንት ${nextAppointment.week}` : 'ምንም'}
              </p>
            </div>
            <div className="bg-white/15 rounded-xl px-3 py-1.5 backdrop-blur-sm">
              <p className="text-[10px] text-rose-200 font-medium">ማስታወሻ</p>
              <p className="text-xs font-bold">
                {notificationEnabled ? 'ተፈቅዷል ✓' : 'ያልተፈቀደ'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h3 className="text-sm font-bold text-gray-800 mb-3 px-1">ፈጣን መዳረሻ</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {NAV_ITEMS.slice(0, 8).map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className="bg-white rounded-2xl border border-rose-100 p-3.5 text-left hover:shadow-md active:scale-[0.97] transition-all group"
            >
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center mb-2.5 group-hover:bg-rose-500 group-hover:text-white transition-colors">
                <item.icon className="w-4 h-4" />
              </div>
              <p className="text-xs font-bold text-gray-800 leading-tight">{item.label}</p>
              <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* ANC Timeline Preview */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="text-sm font-bold text-gray-800">የANC ምልክት ሰንሰለት</h3>
          <button
            onClick={() => onNavigate('reminders')}
            className="text-[11px] font-bold text-rose-500 hover:text-rose-700 flex items-center gap-0.5"
          >
            ሁሉን እይ <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="bg-white rounded-2xl border border-rose-100 overflow-hidden">
          <div className="divide-y divide-rose-50">
            {schedule.slice(0, 5).map((apt, idx) => {
              const isPast = apt.date < today;
              const isNext = idx === 0 && !isPast;
              const colorClass = WEEK_COLORS[apt.week] || 'bg-gray-50 text-gray-700 border-gray-200';

              return (
                <div
                  key={apt.week}
                  className={cn('flex items-center gap-3 p-3', isPast && 'opacity-50')}
                >
                  <div className={cn(
                    'w-11 h-11 rounded-xl flex items-center justify-center text-xs font-black border shrink-0',
                    colorClass,
                    isNext && 'ring-2 ring-rose-400 ring-offset-1'
                  )}>
                    {apt.week}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-gray-800 truncate">
                      {apt.description}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      {apt.date.toLocaleDateString('am-ET')}
                    </p>
                  </div>
                  {isNext && (
                    <span className="badge bg-rose-100 text-rose-700 shrink-0">ቀጣይ</span>
                  )}
                  {isPast && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                </div>
              );
            })}
          </div>
          {schedule.length > 5 && (
            <button
              onClick={() => onNavigate('reminders')}
              className="w-full py-2.5 text-[11px] font-bold text-rose-500 hover:bg-rose-50 transition-colors"
            >
              የቀረዎቹን ቀጠሮዎች ይመልከቱ →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
