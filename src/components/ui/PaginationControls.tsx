import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminTheme } from '../../constants/adminTheme';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (newPage: number) => void;
}

export default function PaginationControls({
  currentPage,
  totalPages,
  totalElements,
  onPageChange,
}: PaginationControlsProps) {
  if (totalElements === 0) return null;

  const isPrevDisabled = currentPage === 0;
  const isNextDisabled = currentPage >= totalPages - 1;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, isPrevDisabled ? styles.buttonDisabled : styles.buttonActive]}
        disabled={isPrevDisabled}
        activeOpacity={0.7}
        onPress={() => onPageChange(currentPage - 1)}
      >
        <Ionicons name="chevron-back" size={18} color={isPrevDisabled ? "#94A3B8" : AdminTheme.primary} />
        <Text style={[styles.buttonText, isPrevDisabled ? styles.buttonTextDisabled : styles.buttonTextActive]}>Prev</Text>
      </TouchableOpacity>
      
      <Text style={styles.pageInfo}>
        Page <Text style={styles.pageNumber}>{currentPage + 1}</Text> of <Text style={styles.pageNumber}>{Math.max(1, totalPages)}</Text>
      </Text>

      <TouchableOpacity
        style={[styles.button, isNextDisabled ? styles.buttonDisabled : styles.buttonActive]}
        disabled={isNextDisabled}
        activeOpacity={0.7}
        onPress={() => onPageChange(currentPage + 1)}
      >
        <Text style={[styles.buttonText, isNextDisabled ? styles.buttonTextDisabled : styles.buttonTextActive]}>Next</Text>
        <Ionicons name="chevron-forward" size={18} color={isNextDisabled ? "#94A3B8" : AdminTheme.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    marginTop: 8,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  buttonActive: {
    backgroundColor: '#FFFFFF',
    borderColor: AdminTheme.primary,
    shadowColor: AdminTheme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  buttonDisabled: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    marginHorizontal: 4,
  },
  buttonTextActive: {
    color: AdminTheme.primary,
    fontWeight: '700',
  },
  buttonTextDisabled: {
    color: '#94A3B8',
  },
  pageInfo: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  pageNumber: {
    fontWeight: '700',
    color: '#1E293B',
  },
});
