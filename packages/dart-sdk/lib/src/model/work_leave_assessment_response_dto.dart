//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_assessment_response_dto.g.dart';

/// WorkLeaveAssessmentResponseDto
///
/// Properties:
/// * [intentId]
/// * [version]
/// * [kind]
/// * [body]
@BuiltValue()
abstract class WorkLeaveAssessmentResponseDto
    implements
        Built<
          WorkLeaveAssessmentResponseDto,
          WorkLeaveAssessmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'kind')
  WorkLeaveAssessmentResponseDtoKindEnum get kind;
  // enum kindEnum {  RESPONSE,  ACCOMMODATION_REQUEST,  };

  @BuiltValueField(wireName: r'body')
  String get body;

  WorkLeaveAssessmentResponseDto._();

  factory WorkLeaveAssessmentResponseDto([
    void updates(WorkLeaveAssessmentResponseDtoBuilder b),
  ]) = _$WorkLeaveAssessmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveAssessmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveAssessmentResponseDto> get serializer =>
      _$WorkLeaveAssessmentResponseDtoSerializer();
}

class _$WorkLeaveAssessmentResponseDtoSerializer
    implements PrimitiveSerializer<WorkLeaveAssessmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveAssessmentResponseDto,
    _$WorkLeaveAssessmentResponseDto,
  ];

  @override
  final String wireName = r'WorkLeaveAssessmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveAssessmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(WorkLeaveAssessmentResponseDtoKindEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveAssessmentResponseDto object, {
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
    required WorkLeaveAssessmentResponseDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeaveAssessmentResponseDtoKindEnum,
                    ),
                  )
                  as WorkLeaveAssessmentResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveAssessmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveAssessmentResponseDtoBuilder();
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

class WorkLeaveAssessmentResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESPONSE')
  static const WorkLeaveAssessmentResponseDtoKindEnum RESPONSE =
      _$workLeaveAssessmentResponseDtoKindEnum_RESPONSE;
  @BuiltValueEnumConst(wireName: r'ACCOMMODATION_REQUEST')
  static const WorkLeaveAssessmentResponseDtoKindEnum ACCOMMODATION_REQUEST =
      _$workLeaveAssessmentResponseDtoKindEnum_ACCOMMODATION_REQUEST;

  static Serializer<WorkLeaveAssessmentResponseDtoKindEnum> get serializer =>
      _$workLeaveAssessmentResponseDtoKindEnumSerializer;

  const WorkLeaveAssessmentResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<WorkLeaveAssessmentResponseDtoKindEnum> get values =>
      _$workLeaveAssessmentResponseDtoKindEnumValues;
  static WorkLeaveAssessmentResponseDtoKindEnum valueOf(String name) =>
      _$workLeaveAssessmentResponseDtoKindEnumValueOf(name);
}
