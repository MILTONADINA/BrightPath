/**
 * BaseRepository
 * Abstract base class for all repositories
 * Handles schema-scoped queries automatically
 *
 * NOTE: Using 'any' types temporarily until Supabase types regenerate
 */

export abstract class BaseRepository<T = any> {
  protected client: unknown;
  protected tableName: string;

  constructor(client: unknown, tableName: string) {
    this.client = client;
    this.tableName = tableName;
  }

  /**
   * Get table reference
   */
  protected table(): unknown{
    return this.client.from(this.tableName);
  }

  /**
   * Find by ID
   */
  async findById(id: string): Promise<T | null> {
    const { data, error } = await this.table()
      .select("*")
      .eq("id", id)
      .single();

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
   */
  async findAll(limit?: number): Promise<T[]> {
    let query = this.table().select("*");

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
   */
  async create(data: Partial<T>): Promise<T | null> {
    const { data: created, error } = await this.table()
      .insert(data)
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
   */
  async update(id: string, data: Partial<T>): Promise<T | null> {
    const { data: updated, error } = await this.table()
      .update(data)
      .eq("id", id)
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
   */
  async delete(id: string): Promise<boolean> {
    const { error } = await this.table()
      .delete()
      .eq("id", id);

    if (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error(`Error deleting ${this.tableName}:`, error);
      });
      return false;
    }

    return true;
  }
}
