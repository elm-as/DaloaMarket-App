import React from 'react';
import { View, TextInput, ScrollView, StyleSheet } from 'react-native';
import { Search, X, SlidersHorizontal, ArrowUpDown } from 'lucide-react-native';
import { colors, spacing, typography, AppText, AppPressable } from '@daloa/ui';
import { LISTING_CONDITIONS, MARKET_CATEGORIES } from '@daloa/config';
import { formatFCFA } from '@daloa/utils';
import { SearchFilterValues } from './SearchFilterModal';

interface SearchTopBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeFiltersCount: number;
  onOpenFilters: () => void;
  sortBy: 'recent' | 'price_asc' | 'price_desc';
  onToggleSort: () => void;
  resultCount: number;
  isLoading?: boolean;
  filters: SearchFilterValues;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilterValues>>;
}

const SORT_LABELS = {
  recent: 'les plus récents d’abord',
  price_asc: 'prix croissant',
  price_desc: 'prix décroissant',
};

type Chip = { key: string; label: string; active: boolean; onPress: () => void };

/**
 * En-tête d'Explorer (maquette Explorer) : champ de recherche et bouton
 * Filtres, puis une rangée de puces (filtres actifs d'abord, ensuite les
 * catégories) et une ligne de résultats avec le tri.
 */
export const SearchTopBar: React.FC<SearchTopBarProps> = ({
  searchQuery,
  setSearchQuery,
  activeFiltersCount,
  onOpenFilters,
  sortBy,
  onToggleSort,
  resultCount,
  isLoading,
  filters,
  setFilters,
}) => {
  const hasFilters = activeFiltersCount > 0;

  const chips: Chip[] = [];
  if (filters.maxPrice) {
    chips.push({ key: 'max', label: `Moins de ${formatFCFA(Number(filters.maxPrice) || 0)}`, active: true, onPress: () => setFilters((p) => ({ ...p, maxPrice: '' })) });
  }
  if (filters.minPrice) {
    chips.push({ key: 'min', label: `Plus de ${formatFCFA(Number(filters.minPrice) || 0)}`, active: true, onPress: () => setFilters((p) => ({ ...p, minPrice: '' })) });
  }
  if (filters.district) {
    chips.push({ key: 'district', label: filters.district, active: true, onPress: () => setFilters((p) => ({ ...p, district: null })) });
  }
  if (filters.condition) {
    const c = LISTING_CONDITIONS.find((x) => x.id === filters.condition);
    chips.push({ key: 'cond', label: c?.shortLabel || filters.condition, active: true, onPress: () => setFilters((p) => ({ ...p, condition: null })) });
  }
  for (const cat of MARKET_CATEGORIES) {
    const active = filters.category === cat.id;
    chips.push({
      key: cat.id,
      label: cat.name.split(' & ')[0],
      active,
      onPress: () => setFilters((p) => ({ ...p, category: active ? null : cat.id })),
    });
  }
  // Catégorie active en tête, juste après les autres filtres actifs.
  chips.sort((a, b) => Number(b.active) - Number(a.active));

  return (
    <View style={styles.wrapper}>
      <AppText variant="h2" style={styles.title}>Explorer</AppText>

      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <Search size={18} color={colors.text.muted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Chercher un article, une boutique"
            placeholderTextColor={colors.text.subtle}
            style={styles.textInput}
            returnKeyType="search"
            accessibilityLabel="Rechercher"
          />
          {searchQuery.length > 0 && (
            <AppPressable haptic="none" onPress={() => setSearchQuery('')} style={styles.clearBtn} accessibilityLabel="Effacer la recherche">
              <X size={16} color={colors.text.muted} />
            </AppPressable>
          )}
        </View>
        <AppPressable
          haptic="light"
          onPress={onOpenFilters}
          style={[styles.filterBtn, hasFilters && styles.filterBtnOn]}
          accessibilityLabel={hasFilters ? `Filtres, ${activeFiltersCount} actifs` : 'Filtres'}
        >
          <SlidersHorizontal size={18} color={hasFilters ? colors.primary[700] : colors.text.DEFAULT} />
          <AppText variant="label" color={hasFilters ? colors.primary[700] : colors.text.DEFAULT}>
            Filtres{hasFilters ? ` (${activeFiltersCount})` : ''}
          </AppText>
        </AppPressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {chips.map((c) => (
          <AppPressable
            key={c.key}
            haptic="selection"
            onPress={c.onPress}
            style={[styles.chip, c.active && styles.chipOn]}
            accessibilityState={{ selected: c.active }}
          >
            <AppText variant="label" color={c.active ? colors.primary[700] : colors.text.body}>{c.label}</AppText>
            {c.active && <X size={14} color={colors.primary[700]} />}
          </AppPressable>
        ))}
      </ScrollView>

      <AppPressable haptic="selection" onPress={onToggleSort} style={styles.resultRow} accessibilityLabel="Changer le tri">
        <AppText variant="caption" color={colors.text.muted} style={styles.flex} numberOfLines={1}>
          {isLoading ? 'Recherche…' : `${resultCount} résultat${resultCount > 1 ? 's' : ''} à Daloa · ${SORT_LABELS[sortBy]}`}
        </AppText>
        <ArrowUpDown size={14} color={colors.text.muted} />
      </AppPressable>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: spacing[4], paddingTop: spacing[2], gap: spacing[3], backgroundColor: colors.bg.DEFAULT },
  title: { fontSize: 24, fontFamily: typography.families.extrabold },
  searchRow: { flexDirection: 'row', gap: spacing[2] },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: colors.text.DEFAULT,
    fontFamily: typography.families.medium,
    paddingVertical: 0,
  },
  clearBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  filterBtnOn: { backgroundColor: colors.primary[50], borderColor: colors.primary[100] },
  chips: { gap: spacing[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  chipOn: { backgroundColor: colors.primary[50], borderColor: colors.primary[100] },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingBottom: spacing[1] },
  flex: { flex: 1 },
});
