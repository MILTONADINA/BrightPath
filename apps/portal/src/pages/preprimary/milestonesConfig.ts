import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import FavoriteIcon from "@mui/icons-material/Favorite";
import PaletteIcon from "@mui/icons-material/Palette";

// Placeholder icons for domains without direct MUI equivalents
const Brain = ChatBubbleIcon;
const Hand = ChildCareIcon;

// Domain icons and colors
export const domainConfig = {
  cognitive: { icon: Brain, color: 'text-blue-500', bgColor: 'bg-blue-50', label: 'Cognitive' },
  language: { icon: ChatBubbleIcon, color: 'text-green-500', bgColor: 'bg-green-50', label: 'Language' },
  physical_motor: { icon: Hand, color: 'text-orange-500', bgColor: 'bg-orange-50', label: 'Physical & Motor' },
  social_emotional: { icon: FavoriteIcon, color: 'text-pink-500', bgColor: 'bg-pink-50', label: 'Social-Emotional' },
  self_help: { icon: ChildCareIcon, color: 'text-purple-500', bgColor: 'bg-purple-50', label: 'Self-Help' },
  creative: { icon: PaletteIcon, color: 'text-yellow-500', bgColor: 'bg-yellow-50', label: 'Creative' }
};

// Status progression
export const statusConfig = {
  not_started: { label: 'Not Started', color: 'bg-gray-200', order: 0 },
  emerging: { label: 'Emerging', color: 'bg-yellow-300', order: 1 },
  developing: { label: 'Developing', color: 'bg-blue-300', order: 2 },
  achieved: { label: 'Achieved', color: 'bg-green-400', order: 3 },
  exceeded: { label: 'Exceeded', color: 'bg-purple-400', order: 4 }
};

// Sample milestones when database is empty
export function getSampleMilestones() {
  return [
    { id: '1', domain: 'cognitive', milestone_name: 'Sorts objects by color', description: 'Can group objects by their color', age_range_months_min: 24, age_range_months_max: 36 },
    { id: '2', domain: 'cognitive', milestone_name: 'Counts to 5', description: 'Can count objects up to 5', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '3', domain: 'cognitive', milestone_name: 'Recognizes shapes', description: 'Identifies circle, square, triangle', age_range_months_min: 30, age_range_months_max: 42 },
    { id: '4', domain: 'language', milestone_name: 'Uses 2-3 word sentences', description: 'Combines words to express needs', age_range_months_min: 24, age_range_months_max: 30 },
    { id: '5', domain: 'language', milestone_name: 'Follows 2-step instructions', description: 'Can follow two-part directions', age_range_months_min: 24, age_range_months_max: 36 },
    { id: '6', domain: 'language', milestone_name: 'Names familiar objects', description: 'Can identify and name everyday items', age_range_months_min: 18, age_range_months_max: 24 },
    { id: '7', domain: 'physical_motor', milestone_name: 'Runs confidently', description: 'Can run without falling', age_range_months_min: 24, age_range_months_max: 30 },
    { id: '8', domain: 'physical_motor', milestone_name: 'Holds pencil correctly', description: 'Uses tripod grip for writing', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '9', domain: 'physical_motor', milestone_name: 'Catches a ball', description: 'Can catch a large ball with both hands', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '10', domain: 'social_emotional', milestone_name: 'Plays with other children', description: 'Engages in cooperative play', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '11', domain: 'social_emotional', milestone_name: 'Shows empathy', description: 'Responds to others feelings', age_range_months_min: 30, age_range_months_max: 42 },
    { id: '12', domain: 'self_help', milestone_name: 'Uses toilet independently', description: 'Goes to toilet with minimal help', age_range_months_min: 30, age_range_months_max: 42 },
    { id: '13', domain: 'self_help', milestone_name: 'Feeds self with spoon', description: 'Can eat using utensils', age_range_months_min: 18, age_range_months_max: 24 },
    { id: '14', domain: 'creative', milestone_name: 'Draws recognizable shapes', description: 'Can draw basic shapes intentionally', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '15', domain: 'creative', milestone_name: 'Sings simple songs', description: 'Remembers and sings nursery rhymes', age_range_months_min: 24, age_range_months_max: 36 }
  ];
}
