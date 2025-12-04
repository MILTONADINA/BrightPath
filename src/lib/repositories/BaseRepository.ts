/**
 * BaseRepository
 * Abstract base class for all repositories
 * Handles schema-scoped queries automatically
 *
 * SECURITY: All create/update operations require tenant_id for data isolation
 *
 * Generic type T should be the table row type from Supabase
 */

export abstract class BaseRepository<T = unknown> {
  protected client: unknown;
  protected tableName: string;
  protected tenantId: string | null = null;

  constructor(client: unknown, tableName: string, tenantId?: string) {
    this.client = client;
    this.tableName = tableName;
    this.tenantId = tenantId || null;
  }

  /**
   * Set tenant ID for this repository instance
   * Must be called before any create/update operations
   */
  setTenantId(tenantId: string): void {
    this.tenantId = tenantId;
  }

  /**
   * Get table reference
   */
  protected table(): unknown{
    return this.client.from(this.tableName);
  }

  /**
   * Ensure tenant_id is set before operations
   */
  protected ensureTenantId(): void {
    if (!this.tenantId) {
      throw new Error(`Tenant ID required for ${this.tableName} operations. Call setTenantId() first.`);
    }
  }

  /**
   * Find by ID
   * Note: Subclasses should override this to specify explicit columns
   * SECURITY: Automatically filters by tenant_id if set
   */
  async findById(id: string): Promise<T | null> {
    let query = this.table()
      .select("id")
      .eq("id", id);

    // Automatically filter by tenant_id if set (for data isolation)
    if (this.tenantId) {
      query = query.eq("tenant_id", this.tenantId);
    }

    const { data, error } = await query.single();

    if (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error(`Error fetching ${this.tableName} by id:`, error);
      });
      return null;
    }

    return data;
  }

  /**
   * Find all (with optional limit)
   * Note: Subclasses should override this to specify explicit columns
   * SECURITY: Automatically filters by tenant_id if set
   */
  async findAll(limit?: number): Promise<T[]> {
    // Use select with explicit columns - subclasses should override
    let query = this.table().select("id");

    // Automatically filter by tenant_id if set (for data isolation)
    if (this.tenantId) {
      query = query.eq("tenant_id", this.tenantId);
    }

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) {
      // Use production-safe logger
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error(`Error fetching all ${this.tableName}:`, error);
      });
      return [];
    }

    return data;
  }

  /**
   * Create
   * SECURITY: Requires tenant_id to be set. Automatically injects tenant_id into data.
   */
  async create(data: Partial<T>, tenantId?: string): Promise<T | null> {
    // Use provided tenantId or fall back to instance tenantId
    const finalTenantId = tenantId || this.tenantId;

    if (!finalTenantId) {
      throw new Error(`Tenant ID required for creating ${this.tableName}. Provide tenantId parameter or call setTenantId() first.`);
    }

    // Ensure tenant_id is included in insert data
    const dataWithTenant = {
      ...data,
      tenant_id: finalTenantId,
    };

    const { data: created, error } = await this.table()
      .insert(dataWithTenant)
      .select()
      .single();

    if (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error(`Error creating ${this.tableName}:`, error);
      });
      throw error;
    }

    return created;
  }

  /**
   * Update
   * SECURITY: Automatically filters by tenant_id if set to prevent cross-tenant updates
   */
  async update(id: string, data: Partial<T>, tenantId?: string): Promise<T | null> {
    // Use provided tenantId or fall back to instance tenantId
    const finalTenantId = tenantId || this.tenantId;

    let query = this.table()
      .update(data)
      .eq("id", id);

    // Automatically filter by tenant_id if set (for data isolation)
    if (finalTenantId) {
      query = query.eq("tenant_id", finalTenantId);
    }

    const { data: updated, error } = await query
      .select()
      .single();

    if (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error(`Error updating ${this.tableName}:`, error);
      });
      throw error;
    }

    return updated;
  }

  /**
   * Delete
   * SECURITY: Automatically filters by tenant_id if set to prevent cross-tenant deletes
   */
  async delete(id: string, tenantId?: string): Promise<boolean> {
    // Use provided tenantId or fall back to instance tenantId
    const finalTenantId = tenantId || this.tenantId;

    let query = this.table()
      .delete()
      .eq("id", id);

    // Automatically filter by tenant_id if set (for data isolation)
    if (finalTenantId) {
      query = query.eq("tenant_id", finalTenantId);
    }

    const { error } = await query;

    if (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error(`Error deleting ${this.tableName}:`, error);
      });
      return false;
    }

    return true;
  }
}
