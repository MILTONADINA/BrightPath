//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_book_dto.g.dart';

/// CreateBookDto
///
/// Properties:
/// * [organizationId] - Organization ID
/// * [title] - Book title
/// * [author] - Author name
/// * [isbn] - ISBN
/// * [publisher] - Publisher name
/// * [publicationYear] - Year of publication
/// * [edition] - Book edition
/// * [category] - Book category
/// * [subject] - Subject area
/// * [language] - Language code
/// * [totalCopies] - Total number of copies
/// * [availableCopies] - Number of available copies
/// * [shelfLocation] - Shelf/location identifier
/// * [condition] - Physical condition of the book
/// * [purchaseDate] - Date of purchase
/// * [purchasePrice] - Exact decimal purchase price
/// * [isActive] - Whether the book is active
/// * [coverImageUrl] - URL to cover image
/// * [notes] - Additional notes
@BuiltValue()
abstract class CreateBookDto
    implements Built<CreateBookDto, CreateBookDtoBuilder> {
  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Book title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Author name
  @BuiltValueField(wireName: r'author')
  String? get author;

  /// ISBN
  @BuiltValueField(wireName: r'isbn')
  String? get isbn;

  /// Publisher name
  @BuiltValueField(wireName: r'publisher')
  String? get publisher;

  /// Year of publication
  @BuiltValueField(wireName: r'publication_year')
  num? get publicationYear;

  /// Book edition
  @BuiltValueField(wireName: r'edition')
  String? get edition;

  /// Book category
  @BuiltValueField(wireName: r'category')
  String get category;

  /// Subject area
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// Language code
  @BuiltValueField(wireName: r'language')
  String? get language;

  /// Total number of copies
  @BuiltValueField(wireName: r'total_copies')
  num? get totalCopies;

  /// Number of available copies
  @BuiltValueField(wireName: r'available_copies')
  num? get availableCopies;

  /// Shelf/location identifier
  @BuiltValueField(wireName: r'shelf_location')
  String? get shelfLocation;

  /// Physical condition of the book
  @BuiltValueField(wireName: r'condition')
  String? get condition;

  /// Date of purchase
  @BuiltValueField(wireName: r'purchase_date')
  String? get purchaseDate;

  /// Exact decimal purchase price
  @BuiltValueField(wireName: r'purchase_price')
  String? get purchasePrice;

  /// Whether the book is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// URL to cover image
  @BuiltValueField(wireName: r'cover_image_url')
  String? get coverImageUrl;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateBookDto._();

  factory CreateBookDto([void updates(CreateBookDtoBuilder b)]) =
      _$CreateBookDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateBookDtoBuilder b) => b
    ..language = 'en'
    ..totalCopies = 1
    ..availableCopies = 1
    ..isActive = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateBookDto> get serializer =>
      _$CreateBookDtoSerializer();
}

class _$CreateBookDtoSerializer implements PrimitiveSerializer<CreateBookDto> {
  @override
  final Iterable<Type> types = const [CreateBookDto, _$CreateBookDto];

  @override
  final String wireName = r'CreateBookDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateBookDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.author != null) {
      yield r'author';
      yield serializers.serialize(
        object.author,
        specifiedType: const FullType(String),
      );
    }
    if (object.isbn != null) {
      yield r'isbn';
      yield serializers.serialize(
        object.isbn,
        specifiedType: const FullType(String),
      );
    }
    if (object.publisher != null) {
      yield r'publisher';
      yield serializers.serialize(
        object.publisher,
        specifiedType: const FullType(String),
      );
    }
    if (object.publicationYear != null) {
      yield r'publication_year';
      yield serializers.serialize(
        object.publicationYear,
        specifiedType: const FullType(num),
      );
    }
    if (object.edition != null) {
      yield r'edition';
      yield serializers.serialize(
        object.edition,
        specifiedType: const FullType(String),
      );
    }
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType(String),
      );
    }
    if (object.language != null) {
      yield r'language';
      yield serializers.serialize(
        object.language,
        specifiedType: const FullType(String),
      );
    }
    if (object.totalCopies != null) {
      yield r'total_copies';
      yield serializers.serialize(
        object.totalCopies,
        specifiedType: const FullType(num),
      );
    }
    if (object.availableCopies != null) {
      yield r'available_copies';
      yield serializers.serialize(
        object.availableCopies,
        specifiedType: const FullType(num),
      );
    }
    if (object.shelfLocation != null) {
      yield r'shelf_location';
      yield serializers.serialize(
        object.shelfLocation,
        specifiedType: const FullType(String),
      );
    }
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
        specifiedType: const FullType(String),
      );
    }
    if (object.purchaseDate != null) {
      yield r'purchase_date';
      yield serializers.serialize(
        object.purchaseDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.purchasePrice != null) {
      yield r'purchase_price';
      yield serializers.serialize(
        object.purchasePrice,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.coverImageUrl != null) {
      yield r'cover_image_url';
      yield serializers.serialize(
        object.coverImageUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateBookDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateBookDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'author':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.author = valueDes;
          break;
        case r'isbn':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.isbn = valueDes;
          break;
        case r'publisher':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publisher = valueDes;
          break;
        case r'publication_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.publicationYear = valueDes;
          break;
        case r'edition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.edition = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'language':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.language = valueDes;
          break;
        case r'total_copies':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalCopies = valueDes;
          break;
        case r'available_copies':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.availableCopies = valueDes;
          break;
        case r'shelf_location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.shelfLocation = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'purchase_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purchaseDate = valueDes;
          break;
        case r'purchase_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purchasePrice = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'cover_image_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.coverImageUrl = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateBookDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateBookDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
