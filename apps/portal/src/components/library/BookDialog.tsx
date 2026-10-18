import Box from "@mui/material/Box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import CircularProgress from "@mui/material/CircularProgress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { useAddBook } from "@/hooks/useLibrary";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import { toOptionalExactMoneyString } from "@/lib/exact-money";
import { BOOK_CATEGORIES } from "./bookSchema";
import { bookFormResolver, type BookFormInput, type BookFormValues } from "./bookFormResolver";

interface AddBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddBookDialog({ open, onOpenChange }: AddBookDialogProps) {
  const { profile } = useAuth();
  const addBook = useAddBook();

  const form = useForm<BookFormInput, undefined, BookFormValues>({
    resolver: bookFormResolver,
    defaultValues: {
      title: "",
      author: "",
      isbn: "",
      category: "",
      publisher: "",
      publication_year: new Date().getFullYear().toString(),
      total_copies: "1",
      price: "",
      location: "",
      description: "",
    },
  });

  const onSubmit = async (values: BookFormValues) => {
    if (!profile?.school_id) {
      prodConsole.error("No school ID found");
      return;
    }

    try {
      // INV-MONEY-002: CreateBookDto.purchase_price is @db.Decimal guarded by
      // @IsExactMoney — it must leave as an exact decimal STRING, and a JSON
      // number is rejected with a 400. bookSchema already keeps the user's
      // typed digits; convert defensively here too, so this mapper can never
      // hand the transport a float, and omit the key entirely when unset
      // (@IsOptional() does not skip '').
      const purchasePrice = toOptionalExactMoneyString(values.price, "Price");

      // Map validated form values to the backend CreateBookDto shape.
      // organization_id and created_by are stamped server-side (tenant-from-JWT),
      // so they must NOT be sent. Rename location -> shelf_location,
      // price -> purchase_price, description -> notes to match the DTO; any
      // unknown key would be rejected by the forbidNonWhitelisted ValidationPipe.
      await addBook.mutateAsync({
        title: values.title,
        author: values.author,
        isbn: values.isbn,
        category: values.category,
        publisher: values.publisher,
        publication_year: values.publication_year,
        total_copies: values.total_copies,
        available_copies: values.total_copies, // Initially available = total
        shelf_location: values.location,
        purchase_price: purchasePrice,
        notes: values.description,
      } as unknown as Parameters<typeof addBook.mutateAsync>[0]);

      form.reset();
      onOpenChange(false);
    } catch (error) {
      prodConsole.error("Failed to add book:", error);
    }
  };

  const submitForm = form.handleSubmit(onSubmit);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Add New Book</DialogTitle>
          <DialogDescription>
            Add a new book to the library inventory
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box component="form" onSubmit={(e) => { void submitForm(e); /* onSubmit catches its own errors */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Book Title</FormLabel>
                    <FormControl>
                      <Input data-testid="book-title" placeholder="Enter book title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="author"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Author</FormLabel>
                    <FormControl>
                      <Input data-testid="book-author" placeholder="Enter author name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
              <FormField
                control={form.control}
                name="isbn"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ISBN</FormLabel>
                    <FormControl>
                      <Input data-testid="book-isbn" placeholder="978-X-XXX-XXXXX-X" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="book-category">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {BOOK_CATEGORIES.map((category) => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
              <FormField
                control={form.control}
                name="publisher"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Publisher</FormLabel>
                    <FormControl>
                      <Input data-testid="book-publisher" placeholder="Publisher name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="publication_year"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Year</FormLabel>
                    <FormControl>
                      <Input data-testid="book-year" type="number" placeholder="2024" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="total_copies"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl>
                      <Input data-testid="book-quantity" type="number" min="1" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price (KES)</FormLabel>
                    <FormControl>
                      <Input data-testid="book-price" type="number" placeholder="0" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Shelf Location</FormLabel>
                    <FormControl>
                      <Input data-testid="book-location" placeholder="e.g., A-12" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      data-testid="book-description"
                      placeholder="Brief description of the book..."
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addBook.isPending}>
                {addBook.isPending && <CircularProgress size={16} sx={{ mr: 1 }} />}
                Add Book
              </Button>
            </DialogFooter>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
