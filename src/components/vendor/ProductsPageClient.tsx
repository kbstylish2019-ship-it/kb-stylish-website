"use client";

import React, { useState, useEffect } from "react";
import { Plus, Search, Package, Edit, Trash2, Power, ImageIcon, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import toast from 'react-hot-toast';
import type { VendorProductsResponse } from "@/lib/apiClient";
import { toggleProductActive, deleteVendorProduct } from "@/app/actions/vendor";
import AddProductModal from "./AddProductModal";
import EditProductModal from "./EditProductModal";
import VendorReviewsManager from "./VendorReviewsManager";

interface ProductsPageClientProps {
  initialData: VendorProductsResponse;
  userId: string;
}

export default function ProductsPageClient({ initialData, userId }: ProductsPageClientProps) {
  const [products, setProducts] = useState(initialData.products);

  // Both product modals finish with router.refresh(), which re-renders the server
  // component and hands down fresh initialData -- but useState ignores a changed
  // initial value, so the table kept rendering the pre-edit list. A vendor saw
  // "Product created successfully!", the modal closed, and nothing appeared; the
  // natural response is to create it again. Re-sync whenever the server data changes.
  useEffect(() => {
    setProducts(initialData.products);
  }, [initialData.products]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<typeof products[0] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'reviews'>('products');
  const [actionProductId, setActionProductId] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<{ id: string; name: string } | null>(null);
  
  const handleToggleActive = async (productId: string, currentActive: boolean) => {
    setIsLoading(true);
    setActionProductId(productId);
    const newActive = !currentActive;
    try {
      const result = await toggleProductActive(productId, newActive);
      
      if (result?.success) {
        setProducts(prev => prev.map(p => 
          p.id === productId ? { ...p, is_active: newActive } : p
        ));
        toast.success(`Product ${newActive ? 'activated' : 'deactivated'} successfully`);
      } else {
        toast.error(result?.message || 'Failed to toggle product status');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to toggle product status');
    } finally {
      setIsLoading(false);
      setActionProductId(null);
    }
  };
  
  const handleDelete = (productId: string, productName: string) => {
    setDeleteCandidate({ id: productId, name: productName });
  };

  const confirmDelete = async () => {
    if (!deleteCandidate) return;

    setIsLoading(true);
    setActionProductId(deleteCandidate.id);
    try {
      const result = await deleteVendorProduct(deleteCandidate.id);
      
      if (result?.success) {
        setProducts(prev => prev.filter(p => p.id !== deleteCandidate.id));
        toast.success('Product deleted successfully');
      } else if (result?.message && result.message.includes('deactivated')) {
        setProducts(prev => prev.map(p => 
          p.id === deleteCandidate.id ? { ...p, is_active: false } : p
        ));
        toast.success(result?.message || 'Product deactivated due to active orders');
      } else {
        toast.error(result?.message || 'Failed to delete product');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete product');
    } finally {
      setDeleteCandidate(null);
      setIsLoading(false);
      setActionProductId(null);
    }
  };
  
  const filteredProducts = searchQuery
    ? products.filter(p => 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.slug.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : products;
  
  return (
    <>
      <div className="space-y-6">
        {/* Tab Navigation */}
        <div className="border-b border-white/10">
          <div className="flex gap-2 overflow-x-auto sm:gap-4">
            <button
              onClick={() => setActiveTab('products')}
              className={cn(
                "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors",
                activeTab === 'products'
                  ? "border-[var(--kb-primary-brand)] text-[var(--kb-primary-brand)]"
                  : "border-transparent text-foreground/60 hover:text-foreground/80"
              )}
            >
              <Package className="h-4 w-4" />
              Products
              <span className="px-2 py-0.5 bg-white/10 rounded-full text-xs">
                {products.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={cn(
                "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors",
                activeTab === 'reviews'
                  ? "border-[var(--kb-primary-brand)] text-[var(--kb-primary-brand)]"
                  : "border-transparent text-foreground/60 hover:text-foreground/80"
              )}
            >
              <MessageSquare className="h-4 w-4" />
              Customer Reviews
            </button>
          </div>
        </div>

        {/* Content Area */}
        {activeTab === 'reviews' ? (
          <VendorReviewsManager />
        ) : (
          <>
            {/* Header Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 basis-full sm:basis-auto sm:min-w-[200px] sm:max-w-md">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-3 py-2 text-sm ring-1 ring-white/10 placeholder:text-foreground/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-primary-brand)]"
                  />
                </div>
              </div>
              
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-full sm:w-auto bg-gradient-to-r from-[var(--kb-primary-brand)] to-[color-mix(in_oklab,var(--kb-primary-brand)_80%,black)] px-4 py-2 text-sm font-semibold text-white transition hover:from-[var(--kb-primary-brand)] hover:to-[var(--kb-primary-brand)]"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>
            
            {/* Products Stats */}
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 ring-1 ring-white/10">
            <p className="text-xs font-medium text-foreground/70">Total Products</p>
            <div className="mt-2 text-2xl font-semibold">{products.length}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 ring-1 ring-white/10">
            <p className="text-xs font-medium text-foreground/70">Active</p>
            <div className="mt-2 text-2xl font-semibold text-emerald-400">
              {products.filter(p => p.is_active).length}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 ring-1 ring-white/10">
            <p className="text-xs font-medium text-foreground/70">Inactive</p>
            <div className="mt-2 text-2xl font-semibold text-red-400">
              {products.filter(p => !p.is_active).length}
            </div>
          </div>
        </div>
        
        {/* Phone layout (below 768px): one card per product instead of a 900px-wide table */}
        <div className="space-y-3 md:hidden">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center ring-1 ring-white/10">
              <Package className="mx-auto h-8 w-8 text-foreground/40" />
              <p className="mt-3 font-medium text-foreground/80">
                {searchQuery ? `No products found matching "${searchQuery}"` : 'No products yet'}
              </p>
              {!searchQuery && (
                <p className="mt-1 text-sm text-foreground/60">Tap "Add Product" to create your first product.</p>
              )}
            </div>
          ) : (
            filteredProducts.map((product) => {
              const primaryImage = product.images.find(img => img.is_primary) || product.images[0];
              const minPrice = product.variants.length > 0 ? Math.min(...product.variants.map(v => v.price)) : 0;
              return (
                <div key={product.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 ring-1 ring-white/10">
                  <div className="flex items-start gap-3">
                    {primaryImage ? (
                      <img src={primaryImage.image_url} alt={product.name} className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-white/10" />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white/5 ring-1 ring-white/10">
                        <ImageIcon className="h-6 w-6 text-foreground/40" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="break-words font-medium">{product.name}</div>
                      <div className="mt-0.5 text-xs text-foreground/60">
                        {product.category_name} · {product.variants.length} variant{product.variants.length !== 1 ? 's' : ''}
                      </div>
                      <div className="mt-1 text-sm font-medium">From NPR {minPrice.toFixed(2)}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] ring-1",
                      product.total_inventory > 10
                        ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                        : product.total_inventory > 0
                        ? "bg-amber-500/15 text-amber-300 ring-amber-500/30"
                        : "bg-red-500/15 text-red-300 ring-red-500/30"
                    )}>
                      {product.total_inventory > 0 ? `${product.total_inventory} in stock` : 'Out of stock'}
                    </span>
                    <span className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] ring-1",
                      product.is_active
                        ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                        : "bg-white/10 text-foreground/80 ring-white/10"
                    )}>
                      {product.is_active ? 'Live on shop' : 'Hidden from shop'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      onClick={() => setEditingProduct(product)}
                      disabled={isLoading}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/10 text-sm font-medium hover:bg-white/5"
                    >
                      <Edit className="h-4 w-4" /> Edit
                    </button>
                    <button
                      onClick={() => handleToggleActive(product.id, product.is_active)}
                      disabled={isLoading}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/10 text-sm font-medium hover:bg-white/5 disabled:opacity-50"
                    >
                      <Power className={cn("h-4 w-4", product.is_active ? "text-emerald-400" : "text-foreground/40")} />
                      {product.is_active ? 'Hide' : 'Show'}
                    </button>
                    <button
                      onClick={() => handleDelete(product.id, product.name)}
                      disabled={isLoading}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-red-500/30 text-sm font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Products Table (tablet/desktop) */}
        <div className="hidden overflow-hidden rounded-2xl border border-white/10 ring-1 ring-white/10 md:block">
          <div className="w-full overflow-x-auto">
            <table className="min-w-[900px] text-sm">
              <thead>
                <tr className="bg-white/5 text-left text-xs uppercase tracking-wide text-foreground/70">
                  <th className="px-4 py-3 w-16"></th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Inventory</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-foreground/60">
                      Loading...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="rounded-full bg-white/5 p-4">
                          <Package className="h-8 w-8 text-foreground/40" />
                        </div>
                        <div>
                          <p className="text-foreground/80 font-medium">
                            {searchQuery ? `No products found matching "${searchQuery}"` : 'No products yet'}
                          </p>
                          {!searchQuery && (
                            <p className="text-sm text-foreground/60 mt-1">
                              Click "Add Product" to create your first product
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product, idx) => {
                    const primaryImage = product.images.find(img => img.is_primary) || product.images[0];
                    const minPrice = product.variants.length > 0 
                      ? Math.min(...product.variants.map(v => v.price))
                      : 0;
                    
                    return (
                      <tr 
                        key={product.id} 
                        className={cn(idx % 2 === 1 ? "bg-white/[0.02]" : undefined)}
                      >
                        <td className="px-4 py-3">
                          {primaryImage ? (
                            <img 
                              src={primaryImage.image_url} 
                              alt={product.name}
                              className="h-10 w-10 rounded-lg object-cover ring-1 ring-white/10"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-lg bg-white/5 flex items-center justify-center ring-1 ring-white/10">
                              <ImageIcon className="h-5 w-5 text-foreground/40" />
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <div className="font-medium">{product.name}</div>
                            <div className="text-xs text-foreground/60 mt-0.5">
                              {product.variants.length} variant{product.variants.length !== 1 ? 's' : ''}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-foreground/80">
                          {product.category_name}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          NPR {minPrice.toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] ring-1",
                            product.total_inventory > 10
                              ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                              : product.total_inventory > 0
                              ? "bg-amber-500/15 text-amber-300 ring-amber-500/30"
                              : "bg-red-500/15 text-red-300 ring-red-500/30"
                          )}>
                            {product.total_inventory} in stock
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] ring-1",
                            product.is_active
                              ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                              : "bg-white/10 text-foreground/80 ring-white/10"
                          )}>
                            {product.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setEditingProduct(product)}
                              disabled={isLoading}
                              className="rounded-lg p-2 hover:bg-white/5 ring-1 ring-transparent hover:ring-white/10"
                              title="Edit product"
                            >
                              <Edit className="h-4 w-4 text-foreground/60 hover:text-foreground" />
                            </button>
                            <button
                              onClick={() => handleToggleActive(product.id, product.is_active)}
                              disabled={isLoading}
                              className="rounded-lg p-2 hover:bg-white/5 ring-1 ring-transparent hover:ring-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
                              title={product.is_active ? 'Deactivate' : 'Activate'}
                            >
                              <Power className={cn(
                                "h-4 w-4",
                                actionProductId === product.id
                                  ? "text-amber-300"
                                  : product.is_active
                                  ? "text-emerald-400"
                                  : "text-foreground/40"
                              )} />
                            </button>
                            <button
                              onClick={() => handleDelete(product.id, product.name)}
                              disabled={isLoading}
                              className="rounded-lg p-2 hover:bg-white/5 ring-1 ring-transparent hover:ring-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4 text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
          </>
        )}
      </div>

      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteCandidate(null)} />
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0f172a] p-6 shadow-xl ring-1 ring-white/10">
            <h3 className="text-lg font-semibold text-white">Delete Product</h3>
            <p className="mt-2 text-sm text-white/70">
              Delete <span className="font-medium text-white">{deleteCandidate.name}</span> from your shop? Customers will no longer see it. If it already has orders, it is hidden instead so your order history stays correct.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={isLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {isLoading ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Add Product Modal */}
      <AddProductModal 
        open={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)}
        userId={userId}
        onSuccess={(newProduct) => {
          // Add new product to list
          setProducts(prev => [newProduct, ...prev]);
          setIsAddModalOpen(false);
        }}
      />
      
      {/* Edit Product Modal */}
      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSuccess={(updatedProduct) => {
            setProducts(prev => prev.map(p => 
              p.id === updatedProduct.id ? updatedProduct : p
            ));
            setEditingProduct(null);
          }}
        />
      )}
    </>
  );
}
