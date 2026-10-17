//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_reply_recorded_dto.g.dart';

/// AssessmentReplyRecordedDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [assessmentVersion]
/// * [replayed]
@BuiltValue()
abstract class AssessmentReplyRecordedDto
    implements
        Built<AssessmentReplyRecordedDto, AssessmentReplyRecordedDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  AssessmentReplyRecordedDtoKindEnum get kind;
  // enum kindEnum {  RESPONSE,  ACCOMMODATION,  APPEAL,  };

  @BuiltValueField(wireName: r'assessment_version')
  num? get assessmentVersion;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  AssessmentReplyRecordedDto._();

  factory AssessmentReplyRecordedDto([
    void updates(AssessmentReplyRecordedDtoBuilder b),
  ]) = _$AssessmentReplyRecordedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentReplyRecordedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentReplyRecordedDto> get serializer =>
      _$AssessmentReplyRecordedDtoSerializer();
}

class _$AssessmentReplyRecordedDtoSerializer
    implements PrimitiveSerializer<AssessmentReplyRecordedDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentReplyRecordedDto,
    _$AssessmentReplyRecordedDto,
  ];

  @override
  final String wireName = r'AssessmentReplyRecordedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentReplyRecordedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AssessmentReplyRecordedDtoKindEnum),
    );
    if (object.assessmentVersion != null) {
      yield r'assessment_version';
      yield serializers.serialize(
        object.assessmentVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentReplyRecordedDto object, {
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
    required AssessmentReplyRecordedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentReplyRecordedDtoKindEnum),
          ) as AssessmentReplyRecordedDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'assessment_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.assessmentVersion = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentReplyRecordedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentReplyRecordedDtoBuilder();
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

class AssessmentReplyRecordedDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESPONSE')
  static const AssessmentReplyRecordedDtoKindEnum RESPONSE =
      _$assessmentReplyRecordedDtoKindEnum_RESPONSE;
  @BuiltValueEnumConst(wireName: r'ACCOMMODATION')
  static const AssessmentReplyRecordedDtoKindEnum ACCOMMODATION =
      _$assessmentReplyRecordedDtoKindEnum_ACCOMMODATION;
  @BuiltValueEnumConst(wireName: r'APPEAL')
  static const AssessmentReplyRecordedDtoKindEnum APPEAL =
      _$assessmentReplyRecordedDtoKindEnum_APPEAL;

  static Serializer<AssessmentReplyRecordedDtoKindEnum> get serializer =>
      _$assessmentReplyRecordedDtoKindEnumSerializer;

  const AssessmentReplyRecordedDtoKindEnum._(String name) : super(name);

  static BuiltSet<AssessmentReplyRecordedDtoKindEnum> get values =>
      _$assessmentReplyRecordedDtoKindEnumValues;
  static AssessmentReplyRecordedDtoKindEnum valueOf(String name) =>
      _$assessmentReplyRecordedDtoKindEnumValueOf(name);
}
