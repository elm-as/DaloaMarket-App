import { supabase } from '../supabase';

// La table n'est pas encore dans les types générés.
const blocks = () => (supabase as any).from('user_blocks');

/** Motifs proposés, identiques sur le site. */
export const REPORT_REASONS = ['Arnaque ou fraude', 'Insultes ou menaces', 'Contenu inapproprié', 'Faux compte'];

/** Vrai si l'envoi a été refusé parce que l'une des deux personnes a bloqué l'autre. */
export const isClosedConversation = (err: unknown) =>
  String((err as { message?: string })?.message || '').includes('conversation_fermee');

/** Signaler et bloquer une personne (même tables que le site). */
export const userBlocksService = {
  async isBlocked(userId: string, otherId: string): Promise<boolean> {
    const { data } = await blocks()
      .select('blocked_id')
      .eq('blocker_id', userId)
      .eq('blocked_id', otherId)
      .maybeSingle();
    return Boolean(data);
  },

  async setBlocked(userId: string, otherId: string, next: boolean): Promise<void> {
    const { error } = next
      ? await blocks().upsert(
          { blocker_id: userId, blocked_id: otherId },
          { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }
        )
      : await blocks().delete().eq('blocker_id', userId).eq('blocked_id', otherId);
    if (error) throw error;
  },

  async reportUser(reporterId: string, reportedUserId: string, reason: string): Promise<void> {
    const { error } = await supabase
      .from('reports')
      .insert({ reporter_id: reporterId, reported_user_id: reportedUserId, listing_id: null, reason } as any);
    if (error) throw error;
  },
};
