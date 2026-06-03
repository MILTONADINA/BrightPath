# brightpath_api.api.LibraryApi

## Load the API package
```dart
import 'package:brightpath_api/api.dart';
```

All URIs are relative to *http://localhost:3000*

Method | HTTP request | Description
------------- | ------------- | -------------
[**libraryControllerBorrowBook**](LibraryApi.md#librarycontrollerborrowbook) | **POST** /api/v1/library/borrow | Issue a book to a borrower
[**libraryControllerCancelReservation**](LibraryApi.md#librarycontrollercancelreservation) | **DELETE** /api/v1/library/reservations/{id} | Cancel a book reservation
[**libraryControllerCreateBook**](LibraryApi.md#librarycontrollercreatebook) | **POST** /api/v1/library/books | Add a new book to the library
[**libraryControllerCreateReservation**](LibraryApi.md#librarycontrollercreatereservation) | **POST** /api/v1/library/reservations | Create a book reservation
[**libraryControllerDeleteBook**](LibraryApi.md#librarycontrollerdeletebook) | **DELETE** /api/v1/library/books/{id} | Delete a book from the library
[**libraryControllerFindAllBooks**](LibraryApi.md#librarycontrollerfindallbooks) | **GET** /api/v1/library/books | List books with optional filters
[**libraryControllerFindBook**](LibraryApi.md#librarycontrollerfindbook) | **GET** /api/v1/library/books/{id} | Get book details by ID
[**libraryControllerFindBorrowings**](LibraryApi.md#librarycontrollerfindborrowings) | **GET** /api/v1/library/borrowings | List borrowing records with optional filters
[**libraryControllerFindFines**](LibraryApi.md#librarycontrollerfindfines) | **GET** /api/v1/library/fines | List library fines with optional filters
[**libraryControllerFindReservations**](LibraryApi.md#librarycontrollerfindreservations) | **GET** /api/v1/library/reservations | List reservations, optionally filtered by student
[**libraryControllerGetStats**](LibraryApi.md#librarycontrollergetstats) | **GET** /api/v1/library/stats | Get library statistics
[**libraryControllerPayFine**](LibraryApi.md#librarycontrollerpayfine) | **POST** /api/v1/library/fines/{id}/pay | Mark a fine as paid
[**libraryControllerReturnBook**](LibraryApi.md#librarycontrollerreturnbook) | **POST** /api/v1/library/return/{borrowingId} | Return a borrowed book
[**libraryControllerUpdateBook**](LibraryApi.md#librarycontrollerupdatebook) | **PATCH** /api/v1/library/books/{id} | Update a book
[**libraryControllerWaiveFine**](LibraryApi.md#librarycontrollerwaivefine) | **POST** /api/v1/library/fines/{id}/waive | Waive a fine


# **libraryControllerBorrowBook**
> libraryControllerBorrowBook(borrowBookDto)

Issue a book to a borrower

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final BorrowBookDto borrowBookDto = ; // BorrowBookDto | 

try {
    api.libraryControllerBorrowBook(borrowBookDto);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerBorrowBook: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **borrowBookDto** | [**BorrowBookDto**](BorrowBookDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerCancelReservation**
> libraryControllerCancelReservation(id)

Cancel a book reservation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.libraryControllerCancelReservation(id);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerCancelReservation: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerCreateBook**
> libraryControllerCreateBook(createBookDto)

Add a new book to the library

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final CreateBookDto createBookDto = ; // CreateBookDto | 

try {
    api.libraryControllerCreateBook(createBookDto);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerCreateBook: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createBookDto** | [**CreateBookDto**](CreateBookDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerCreateReservation**
> libraryControllerCreateReservation(createReservationDto)

Create a book reservation

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final CreateReservationDto createReservationDto = ; // CreateReservationDto | 

try {
    api.libraryControllerCreateReservation(createReservationDto);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerCreateReservation: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **createReservationDto** | [**CreateReservationDto**](CreateReservationDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerDeleteBook**
> libraryControllerDeleteBook(id)

Delete a book from the library

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.libraryControllerDeleteBook(id);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerDeleteBook: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerFindAllBooks**
> libraryControllerFindAllBooks(category, available, search)

List books with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String category = category_example; // String | Filter by book category
final String available = available_example; // String | Filter by availability
final String search = search_example; // String | Search by title, author, or ISBN

try {
    api.libraryControllerFindAllBooks(category, available, search);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerFindAllBooks: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **category** | **String**| Filter by book category | [optional] 
 **available** | **String**| Filter by availability | [optional] 
 **search** | **String**| Search by title, author, or ISBN | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerFindBook**
> libraryControllerFindBook(id)

Get book details by ID

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.libraryControllerFindBook(id);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerFindBook: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerFindBorrowings**
> libraryControllerFindBorrowings(borrowerId, bookId, status)

List borrowing records with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String borrowerId = borrowerId_example; // String | Filter by borrower ID
final String bookId = bookId_example; // String | Filter by book ID
final String status = status_example; // String | Filter by status

try {
    api.libraryControllerFindBorrowings(borrowerId, bookId, status);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerFindBorrowings: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **borrowerId** | **String**| Filter by borrower ID | [optional] 
 **bookId** | **String**| Filter by book ID | [optional] 
 **status** | **String**| Filter by status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerFindFines**
> libraryControllerFindFines(studentId, status)

List library fines with optional filters

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String studentId = studentId_example; // String | Filter by student ID
final String status = status_example; // String | Filter by fine status

try {
    api.libraryControllerFindFines(studentId, status);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerFindFines: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Filter by student ID | [optional] 
 **status** | **String**| Filter by fine status | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerFindReservations**
> libraryControllerFindReservations(studentId)

List reservations, optionally filtered by student

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String studentId = studentId_example; // String | Filter by student ID

try {
    api.libraryControllerFindReservations(studentId);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerFindReservations: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **studentId** | **String**| Filter by student ID | [optional] 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerGetStats**
> libraryControllerGetStats()

Get library statistics

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();

try {
    api.libraryControllerGetStats();
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerGetStats: $e\n');
}
```

### Parameters
This endpoint does not need any parameter.

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerPayFine**
> libraryControllerPayFine(id)

Mark a fine as paid

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.libraryControllerPayFine(id);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerPayFine: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerReturnBook**
> libraryControllerReturnBook(borrowingId)

Return a borrowed book

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String borrowingId = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 

try {
    api.libraryControllerReturnBook(borrowingId);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerReturnBook: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **borrowingId** | **String**|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerUpdateBook**
> libraryControllerUpdateBook(id, updateBookDto)

Update a book

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final UpdateBookDto updateBookDto = ; // UpdateBookDto | 

try {
    api.libraryControllerUpdateBook(id, updateBookDto);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerUpdateBook: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **updateBookDto** | [**UpdateBookDto**](UpdateBookDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **libraryControllerWaiveFine**
> libraryControllerWaiveFine(id, waiveFineDto)

Waive a fine

### Example
```dart
import 'package:brightpath_api/api.dart';

final api = BrightpathApi().getLibraryApi();
final String id = 38400000-8cf0-11bd-b23e-10b96e4ef00d; // String | 
final WaiveFineDto waiveFineDto = ; // WaiveFineDto | 

try {
    api.libraryControllerWaiveFine(id, waiveFineDto);
} on DioException catch (e) {
    print('Exception when calling LibraryApi->libraryControllerWaiveFine: $e\n');
}
```

### Parameters

Name | Type | Description  | Notes
------------- | ------------- | ------------- | -------------
 **id** | **String**|  | 
 **waiveFineDto** | [**WaiveFineDto**](WaiveFineDto.md)|  | 

### Return type

void (empty response body)

### Authorization

[supabase-jwt](../README.md#supabase-jwt)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: Not defined

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

