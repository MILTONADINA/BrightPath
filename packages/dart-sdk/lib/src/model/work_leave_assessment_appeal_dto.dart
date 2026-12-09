//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_assessment_appeal_dto.g.dart';

/// WorkLeaveAssessmentAppealDto
///
/// Properties:
/// * [intentId]
/// * [version]
/// * [grounds]
@BuiltValue()
abstract class WorkLeaveAssessmentAppealDto
    implements
        Built<
          WorkLeaveAssessmentAppealDto,
          WorkLeaveAssessmentAppealDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'grounds')
  String get grounds;

  WorkLeaveAssessmentAppealDto._();

  factory WorkLeaveAssessmentAppealDto([
    void updates(WorkLeaveAssessmentAppealDtoBuilder b),
  ]) = _$WorkLeaveAssessmentAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveAssessmentAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveAssessmentAppealDto> get serializer =>
      _$WorkLeaveAssessmentAppealDtoSerializer();
}

class _$WorkLeaveAssessmentAppealDtoSerializer
    implements PrimitiveSerializer<WorkLeaveAssessmentAppealDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveAssessmentAppealDto,
    _$WorkLeaveAssessmentAppealDto,
  ];

  @override
  final String wireName = r'WorkLeaveAssessmentAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveAssessmentAppealDto object, {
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
    yield r'grounds';
    yield serializers.serialize(
      object.grounds,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveAssessmentAppealDto object, {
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
    required WorkLeaveAssessmentAppealDtoBuilder result,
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
        case r'grounds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grounds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveAssessmentAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveAssessmentAppealDtoBuilder();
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
