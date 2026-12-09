//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_publish_grade_dto.g.dart';

/// AcademicPublicationPublishGradeDto
///
/// Properties:
/// * [intentId]
/// * [audience]
@BuiltValue()
abstract class AcademicPublicationPublishGradeDto
    implements
        Built<
          AcademicPublicationPublishGradeDto,
          AcademicPublicationPublishGradeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'audience')
  AcademicPublicationPublishGradeDtoAudienceEnum get audience;
  // enum audienceEnum {  AUTHORIZED_STAFF,  };

  AcademicPublicationPublishGradeDto._();

  factory AcademicPublicationPublishGradeDto([
    void updates(AcademicPublicationPublishGradeDtoBuilder b),
  ]) = _$AcademicPublicationPublishGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPublishGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPublishGradeDto> get serializer =>
      _$AcademicPublicationPublishGradeDtoSerializer();
}

class _$AcademicPublicationPublishGradeDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPublishGradeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPublishGradeDto,
    _$AcademicPublicationPublishGradeDto,
  ];

  @override
  final String wireName = r'AcademicPublicationPublishGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPublishGradeDto object, {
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
      specifiedType: const FullType(
        AcademicPublicationPublishGradeDtoAudienceEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPublishGradeDto object, {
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
    required AcademicPublicationPublishGradeDtoBuilder result,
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
                      AcademicPublicationPublishGradeDtoAudienceEnum,
                    ),
                  )
                  as AcademicPublicationPublishGradeDtoAudienceEnum;
          result.audience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPublishGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPublishGradeDtoBuilder();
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

class AcademicPublicationPublishGradeDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AUTHORIZED_STAFF')
  static const AcademicPublicationPublishGradeDtoAudienceEnum AUTHORIZED_STAFF =
      _$academicPublicationPublishGradeDtoAudienceEnum_AUTHORIZED_STAFF;

  static Serializer<AcademicPublicationPublishGradeDtoAudienceEnum>
  get serializer => _$academicPublicationPublishGradeDtoAudienceEnumSerializer;

  const AcademicPublicationPublishGradeDtoAudienceEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationPublishGradeDtoAudienceEnum> get values =>
      _$academicPublicationPublishGradeDtoAudienceEnumValues;
  static AcademicPublicationPublishGradeDtoAudienceEnum valueOf(String name) =>
      _$academicPublicationPublishGradeDtoAudienceEnumValueOf(name);
}
