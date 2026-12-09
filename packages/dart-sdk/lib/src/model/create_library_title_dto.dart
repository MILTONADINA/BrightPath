//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_library_title_dto.g.dart';

/// CreateLibraryTitleDto
///
/// Properties:
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
/// * [organizationId] - School (organization) ID
/// * [title] - Title
/// * [author] - Author
/// * [isbn] - ISBN
/// * [publisher] - Publisher
/// * [publicationYear] - Year of publication
/// * [edition] - Edition
/// * [category] - Catalogue category
/// * [subject] - Subject
/// * [language] - BCP 47-style language tag
@BuiltValue()
abstract class CreateLibraryTitleDto
    implements Built<CreateLibraryTitleDto, CreateLibraryTitleDtoBuilder> {
  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (organization) ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Author
  @BuiltValueField(wireName: r'author')
  String? get author;

  /// ISBN
  @BuiltValueField(wireName: r'isbn')
  String? get isbn;

  /// Publisher
  @BuiltValueField(wireName: r'publisher')
  String? get publisher;

  /// Year of publication
  @BuiltValueField(wireName: r'publication_year')
  num? get publicationYear;

  /// Edition
  @BuiltValueField(wireName: r'edition')
  String? get edition;

  /// Catalogue category
  @BuiltValueField(wireName: r'category')
  String get category;

  /// Subject
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// BCP 47-style language tag
  @BuiltValueField(wireName: r'language')
  String? get language;

  CreateLibraryTitleDto._();

  factory CreateLibraryTitleDto([
    void updates(CreateLibraryTitleDtoBuilder b),
  ]) = _$CreateLibraryTitleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLibraryTitleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLibraryTitleDto> get serializer =>
      _$CreateLibraryTitleDtoSerializer();
}

class _$CreateLibraryTitleDtoSerializer
    implements PrimitiveSerializer<CreateLibraryTitleDto> {
  @override
  final Iterable<Type> types = const [
    CreateLibraryTitleDto,
    _$CreateLibraryTitleDto,
  ];

  @override
  final String wireName = r'CreateLibraryTitleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLibraryTitleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLibraryTitleDto object, {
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
    required CreateLibraryTitleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateLibraryTitleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLibraryTitleDtoBuilder();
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
