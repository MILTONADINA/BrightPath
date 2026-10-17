//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_response_dto.g.dart';

/// AssessmentResponseDto
///
/// Properties:
/// * [assessmentVersion]
/// * [kind]
/// * [body]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class AssessmentResponseDto
    implements Built<AssessmentResponseDto, AssessmentResponseDtoBuilder> {
  @BuiltValueField(wireName: r'assessment_version')
  num get assessmentVersion;

  @BuiltValueField(wireName: r'kind')
  AssessmentResponseDtoKindEnum get kind;
  // enum kindEnum {  RESPONSE,  ACCOMMODATION,  };

  @BuiltValueField(wireName: r'body')
  String get body;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AssessmentResponseDto._();

  factory AssessmentResponseDto([
    void updates(AssessmentResponseDtoBuilder b),
  ]) = _$AssessmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentResponseDto> get serializer =>
      _$AssessmentResponseDtoSerializer();
}

class _$AssessmentResponseDtoSerializer
    implements PrimitiveSerializer<AssessmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentResponseDto,
    _$AssessmentResponseDto,
  ];

  @override
  final String wireName = r'AssessmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_version';
    yield serializers.serialize(
      object.assessmentVersion,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AssessmentResponseDtoKindEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentResponseDto object, {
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
    required AssessmentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.assessmentVersion = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentResponseDtoKindEnum),
          ) as AssessmentResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentResponseDtoBuilder();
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

class AssessmentResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESPONSE')
  static const AssessmentResponseDtoKindEnum RESPONSE =
      _$assessmentResponseDtoKindEnum_RESPONSE;
  @BuiltValueEnumConst(wireName: r'ACCOMMODATION')
  static const AssessmentResponseDtoKindEnum ACCOMMODATION =
      _$assessmentResponseDtoKindEnum_ACCOMMODATION;

  static Serializer<AssessmentResponseDtoKindEnum> get serializer =>
      _$assessmentResponseDtoKindEnumSerializer;

  const AssessmentResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<AssessmentResponseDtoKindEnum> get values =>
      _$assessmentResponseDtoKindEnumValues;
  static AssessmentResponseDtoKindEnum valueOf(String name) =>
      _$assessmentResponseDtoKindEnumValueOf(name);
}
