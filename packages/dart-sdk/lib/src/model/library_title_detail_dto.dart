//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_title_detail_dto.g.dart';

/// LibraryTitleDetailDto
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
/// * [isActive]
/// * [createdAt]
/// * [updatedAt]
/// * [copiesTotal]
/// * [copiesAvailable]
@BuiltValue()
abstract class LibraryTitleDetailDto
    implements Built<LibraryTitleDetailDto, LibraryTitleDetailDtoBuilder> {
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

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'copies_total')
  num get copiesTotal;

  @BuiltValueField(wireName: r'copies_available')
  num get copiesAvailable;

  LibraryTitleDetailDto._();

  factory LibraryTitleDetailDto([
    void updates(LibraryTitleDetailDtoBuilder b),
  ]) = _$LibraryTitleDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryTitleDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryTitleDetailDto> get serializer =>
      _$LibraryTitleDetailDtoSerializer();
}

class _$LibraryTitleDetailDtoSerializer
    implements PrimitiveSerializer<LibraryTitleDetailDto> {
  @override
  final Iterable<Type> types = const [
    LibraryTitleDetailDto,
    _$LibraryTitleDetailDto,
  ];

  @override
  final String wireName = r'LibraryTitleDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryTitleDetailDto object, {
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
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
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
    yield r'copies_total';
    yield serializers.serialize(
      object.copiesTotal,
      specifiedType: const FullType(num),
    );
    yield r'copies_available';
    yield serializers.serialize(
      object.copiesAvailable,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryTitleDetailDto object, {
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
    required LibraryTitleDetailDtoBuilder result,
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
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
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
        case r'copies_total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.copiesTotal = valueDes;
          break;
        case r'copies_available':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.copiesAvailable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryTitleDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryTitleDetailDtoBuilder();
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
