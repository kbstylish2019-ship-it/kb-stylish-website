-- 002 (Build B, item 15): vendors had no way to delete a variant. This adds delete_product_variant:
-- owner/admin only, never removes the last active variant, and if the variant appears in any order or combo it is
-- DEACTIVATED instead of deleted (order_items FK is ON DELETE RESTRICT, combo_items FK has no cascade).
-- Otherwise it deletes the variant; inventory, inventory_movements, variant_attribute_values, product_images(variant)
-- and cart_items cascade via existing FKs, so no orphan rows are left. Idempotent.
CREATE OR REPLACE FUNCTION public.delete_product_variant(p_variant_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_product_id uuid;
  v_owner uuid;
  v_sku text;
  v_other_active integer;
  v_used boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Must be authenticated';
  END IF;
  IF NOT public.user_has_role(v_uid, 'vendor') AND NOT public.user_has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Must be a vendor or admin';
  END IF;

  SELECT pv.product_id, p.vendor_id, pv.sku
    INTO v_product_id, v_owner, v_sku
  FROM product_variants pv JOIN products p ON p.id = pv.product_id
  WHERE pv.id = p_variant_id;

  IF v_product_id IS NULL THEN
    RAISE EXCEPTION 'Variant not found';
  END IF;
  IF v_owner <> v_uid AND NOT public.user_has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Cannot delete variants of products you do not own';
  END IF;

  SELECT count(*) INTO v_other_active
  FROM product_variants WHERE product_id = v_product_id AND id <> p_variant_id AND is_active = true;
  IF v_other_active = 0 THEN
    RETURN jsonb_build_object('success', false,
      'message', 'A product needs at least one active variant. Add another variant first, or delete the whole product.');
  END IF;

  v_used := EXISTS (SELECT 1 FROM order_items WHERE variant_id = p_variant_id)
         OR EXISTS (SELECT 1 FROM combo_items WHERE constituent_variant_id = p_variant_id);

  IF v_used THEN
    UPDATE product_variants SET is_active = false, updated_at = now() WHERE id = p_variant_id;
    INSERT INTO product_change_log (product_id, changed_by, change_type, new_values)
    VALUES (v_product_id, v_uid, 'variant_updated', jsonb_build_object('variant_id', p_variant_id, 'sku', v_sku, 'is_active', false));
    PERFORM pg_notify('product_changed', json_build_object('product_id', v_product_id, 'action', 'variant_updated')::text);
    RETURN jsonb_build_object('success', true, 'mode', 'deactivated',
      'message', 'This variant is part of past orders or a combo, so it was hidden instead of deleted.');
  END IF;

  DELETE FROM product_variants WHERE id = p_variant_id;
  INSERT INTO product_change_log (product_id, changed_by, change_type, new_values)
  VALUES (v_product_id, v_uid, 'variant_updated', jsonb_build_object('variant_id', p_variant_id, 'sku', v_sku, 'deleted', true));
  PERFORM pg_notify('product_changed', json_build_object('product_id', v_product_id, 'action', 'variant_deleted')::text);
  RETURN jsonb_build_object('success', true, 'mode', 'deleted', 'message', 'Variant deleted.');
END;
$$;

REVOKE ALL ON FUNCTION public.delete_product_variant(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_product_variant(uuid) TO authenticated;
