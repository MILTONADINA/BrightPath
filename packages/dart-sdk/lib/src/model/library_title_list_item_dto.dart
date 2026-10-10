//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_title_availability_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_title_list_item_dto.g.dart';

/// LibraryTitleListItemDto
///
/// Properties:
/// * [id]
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
/// * [version] - Compare-and-set version of this record
/// * [createdAt]
/// * [updatedAt]
/// * [availability] - Derived by counting copies by custody state; never stored
@BuiltValue()
abstract class LibraryTitleListItemDto
    implements Built<LibraryTitleListItemDto, LibraryTitleListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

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

  /// Compare-and-set version of this record
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Derived by counting copies by custody state; never stored
  @BuiltValueField(wireName: r'availability')
  LibraryTitleAvailabilityDto get availability;

  LibraryTitleListItemDto._();

  factory LibraryTitleListItemDto([
    void updates(LibraryTitleListItemDtoBuilder b),
  ]) = _$LibraryTitleListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryTitleListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryTitleListItemDto> get serializer =>
      _$LibraryTitleListItemDtoSerializer();
}

class _$LibraryTitleListItemDtoSerializer
    implements PrimitiveSerializer<LibraryTitleListItemDto> {
  @override
  final Iterable<Type> types = const [
    LibraryTitleListItemDto,
    _$LibraryTitleListItemDto,
  ];

  @override
  final String wireName = r'LibraryTitleListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryTitleListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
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
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(LibraryTitleAvailabilityDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryTitleListItemDto object, {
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
    required LibraryTitleListItemDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
        case r'availability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LibraryTitleAvailabilityDto),
                  )
                  as LibraryTitleAvailabilityDto;
          result.availability.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryTitleListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryTitleListItemDtoBuilder();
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
