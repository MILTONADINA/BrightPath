//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_book_response_dto.g.dart';

/// LibraryBookResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [title]
/// * [author]
/// * [isbn]
/// * [publisher]
/// * [publicationYear]
/// * [edition]
/// * [category]
/// * [subject]
/// * [language]
/// * [totalCopies]
/// * [availableCopies]
/// * [shelfLocation]
/// * [condition]
/// * [purchaseDate]
/// * [purchasePrice] - Exact decimal purchase price; never a JSON number
/// * [isActive]
/// * [coverImageUrl]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class LibraryBookResponseDto
    implements Built<LibraryBookResponseDto, LibraryBookResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'author')
  String? get author;

  @BuiltValueField(wireName: r'isbn')
  String? get isbn;

  @BuiltValueField(wireName: r'publisher')
  String? get publisher;

  @BuiltValueField(wireName: r'publication_year')
  num? get publicationYear;

  @BuiltValueField(wireName: r'edition')
  String? get edition;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'subject')
  String? get subject;

  @BuiltValueField(wireName: r'language')
  String get language;

  @BuiltValueField(wireName: r'total_copies')
  num get totalCopies;

  @BuiltValueField(wireName: r'available_copies')
  num get availableCopies;

  @BuiltValueField(wireName: r'shelf_location')
  String? get shelfLocation;

  @BuiltValueField(wireName: r'condition')
  String? get condition;

  @BuiltValueField(wireName: r'purchase_date')
  DateTime? get purchaseDate;

  /// Exact decimal purchase price; never a JSON number
  @BuiltValueField(wireName: r'purchase_price')
  String? get purchasePrice;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'cover_image_url')
  String? get coverImageUrl;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  LibraryBookResponseDto._();

  factory LibraryBookResponseDto([
    void updates(LibraryBookResponseDtoBuilder b),
  ]) = _$LibraryBookResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryBookResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryBookResponseDto> get serializer =>
      _$LibraryBookResponseDtoSerializer();
}

class _$LibraryBookResponseDtoSerializer
    implements PrimitiveSerializer<LibraryBookResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryBookResponseDto,
    _$LibraryBookResponseDto,
  ];

  @override
  final String wireName = r'LibraryBookResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryBookResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'author';
    yield object.author == null
        ? null
        : serializers.serialize(
            object.author,
            specifiedType: const FullType.nullable(String),
          );
    yield r'isbn';
    yield object.isbn == null
        ? null
        : serializers.serialize(
            object.isbn,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publisher';
    yield object.publisher == null
        ? null
        : serializers.serialize(
            object.publisher,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publication_year';
    yield object.publicationYear == null
        ? null
        : serializers.serialize(
            object.publicationYear,
            specifiedType: const FullType.nullable(num),
          );
    yield r'edition';
    yield object.edition == null
        ? null
        : serializers.serialize(
            object.edition,
            specifiedType: const FullType.nullable(String),
          );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'subject';
    yield object.subject == null
        ? null
        : serializers.serialize(
            object.subject,
            specifiedType: const FullType.nullable(String),
          );
    yield r'language';
    yield serializers.serialize(
      object.language,
      specifiedType: const FullType(String),
    );
    yield r'total_copies';
    yield serializers.serialize(
      object.totalCopies,
      specifiedType: const FullType(num),
    );
    yield r'available_copies';
    yield serializers.serialize(
      object.availableCopies,
      specifiedType: const FullType(num),
    );
    yield r'shelf_location';
    yield object.shelfLocation == null
        ? null
        : serializers.serialize(
            object.shelfLocation,
            specifiedType: const FullType.nullable(String),
          );
    yield r'condition';
    yield object.condition == null
        ? null
        : serializers.serialize(
            object.condition,
            specifiedType: const FullType.nullable(String),
          );
    yield r'purchase_date';
    yield object.purchaseDate == null
        ? null
        : serializers.serialize(
            object.purchaseDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'purchase_price';
    yield object.purchasePrice == null
        ? null
        : serializers.serialize(
            object.purchasePrice,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'cover_image_url';
    yield object.coverImageUrl == null
        ? null
        : serializers.serialize(
            object.coverImageUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryBookResponseDto object, {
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
    required LibraryBookResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.author = valueDes;
          break;
        case r'isbn':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.isbn = valueDes;
          break;
        case r'publisher':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publisher = valueDes;
          break;
        case r'publication_year':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.publicationYear = valueDes;
          break;
        case r'edition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.shelfLocation = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.condition = valueDes;
          break;
        case r'purchase_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.purchaseDate = valueDes;
          break;
        case r'purchase_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.coverImageUrl = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryBookResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryBookResponseDtoBuilder();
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
