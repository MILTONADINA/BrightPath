//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_publish_dto.g.dart';

/// AlumniStoryPublishDto
///
/// Properties:
/// * [intentId]
/// * [audience]
/// * [fields]
/// * [expiresAt] - Mandatory expiry
@BuiltValue()
abstract class AlumniStoryPublishDto
    implements Built<AlumniStoryPublishDto, AlumniStoryPublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'audience')
  AlumniStoryPublishDtoAudienceEnum get audience;
  // enum audienceEnum {  SCHOOL_STAFF,  SCHOOL_COMMUNITY,  PUBLIC,  };

  @BuiltValueField(wireName: r'fields')
  BuiltList<AlumniStoryPublishDtoFieldsEnum> get fields;
  // enum fieldsEnum {  NAME,  GRADUATION_YEAR,  PROGRAMME,  HEADLINE,  BODY,  };

  /// Mandatory expiry
  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  AlumniStoryPublishDto._();

  factory AlumniStoryPublishDto([
    void updates(AlumniStoryPublishDtoBuilder b),
  ]) = _$AlumniStoryPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStoryPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStoryPublishDto> get serializer =>
      _$AlumniStoryPublishDtoSerializer();
}

class _$AlumniStoryPublishDtoSerializer
    implements PrimitiveSerializer<AlumniStoryPublishDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStoryPublishDto,
    _$AlumniStoryPublishDto,
  ];

  @override
  final String wireName = r'AlumniStoryPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStoryPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(AlumniStoryPublishDtoAudienceEnum),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniStoryPublishDtoFieldsEnum),
      ]),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStoryPublishDto object, {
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
    required AlumniStoryPublishDtoBuilder result,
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
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniStoryPublishDtoAudienceEnum,
                    ),
                  )
                  as AlumniStoryPublishDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniStoryPublishDtoFieldsEnum),
                    ]),
                  )
                  as BuiltList<AlumniStoryPublishDtoFieldsEnum>;
          result.fields.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStoryPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStoryPublishDtoBuilder();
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

class AlumniStoryPublishDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL_STAFF')
  static const AlumniStoryPublishDtoAudienceEnum SCHOOL_STAFF =
      _$alumniStoryPublishDtoAudienceEnum_SCHOOL_STAFF;
  @BuiltValueEnumConst(wireName: r'SCHOOL_COMMUNITY')
  static const AlumniStoryPublishDtoAudienceEnum SCHOOL_COMMUNITY =
      _$alumniStoryPublishDtoAudienceEnum_SCHOOL_COMMUNITY;
  @BuiltValueEnumConst(wireName: r'PUBLIC')
  static const AlumniStoryPublishDtoAudienceEnum PUBLIC =
      _$alumniStoryPublishDtoAudienceEnum_PUBLIC;

  static Serializer<AlumniStoryPublishDtoAudienceEnum> get serializer =>
      _$alumniStoryPublishDtoAudienceEnumSerializer;

  const AlumniStoryPublishDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<AlumniStoryPublishDtoAudienceEnum> get values =>
      _$alumniStoryPublishDtoAudienceEnumValues;
  static AlumniStoryPublishDtoAudienceEnum valueOf(String name) =>
      _$alumniStoryPublishDtoAudienceEnumValueOf(name);
}

class AlumniStoryPublishDtoFieldsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NAME')
  static const AlumniStoryPublishDtoFieldsEnum NAME =
      _$alumniStoryPublishDtoFieldsEnum_NAME;
  @BuiltValueEnumConst(wireName: r'GRADUATION_YEAR')
  static const AlumniStoryPublishDtoFieldsEnum GRADUATION_YEAR =
      _$alumniStoryPublishDtoFieldsEnum_GRADUATION_YEAR;
  @BuiltValueEnumConst(wireName: r'PROGRAMME')
  static const AlumniStoryPublishDtoFieldsEnum PROGRAMME =
      _$alumniStoryPublishDtoFieldsEnum_PROGRAMME;
  @BuiltValueEnumConst(wireName: r'HEADLINE')
  static const AlumniStoryPublishDtoFieldsEnum HEADLINE =
      _$alumniStoryPublishDtoFieldsEnum_HEADLINE;
  @BuiltValueEnumConst(wireName: r'BODY')
  static const AlumniStoryPublishDtoFieldsEnum BODY =
      _$alumniStoryPublishDtoFieldsEnum_BODY;

  static Serializer<AlumniStoryPublishDtoFieldsEnum> get serializer =>
      _$alumniStoryPublishDtoFieldsEnumSerializer;

  const AlumniStoryPublishDtoFieldsEnum._(String name) : super(name);

  static BuiltSet<AlumniStoryPublishDtoFieldsEnum> get values =>
      _$alumniStoryPublishDtoFieldsEnumValues;
  static AlumniStoryPublishDtoFieldsEnum valueOf(String name) =>
      _$alumniStoryPublishDtoFieldsEnumValueOf(name);
}
