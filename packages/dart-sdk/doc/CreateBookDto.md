# brightpath_api.model.CreateBookDto

## Load the model package
```dart
import 'package:brightpath_api/api.dart';
```

## Properties
Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**organizationId** | **String** | Organization ID | 
**title** | **String** | Book title | 
**author** | **String** | Author name | [optional] 
**isbn** | **String** | ISBN | [optional] 
**publisher** | **String** | Publisher name | [optional] 
**publicationYear** | **num** | Year of publication | [optional] 
**edition** | **String** | Book edition | [optional] 
**category** | **String** | Book category | 
**subject** | **String** | Subject area | [optional] 
**language** | **String** | Language code | [optional] [default to 'en']
**totalCopies** | **num** | Total number of copies | [optional] [default to 1]
**availableCopies** | **num** | Number of available copies | [optional] [default to 1]
**shelfLocation** | **String** | Shelf/location identifier | [optional] 
**condition** | **String** | Physical condition of the book | [optional] 
**purchaseDate** | **String** | Date of purchase | [optional] 
**purchasePrice** | **num** | Purchase price | [optional] 
**isActive** | **bool** | Whether the book is active | [optional] [default to true]
**coverImageUrl** | **String** | URL to cover image | [optional] 
**notes** | **String** | Additional notes | [optional] 

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)


