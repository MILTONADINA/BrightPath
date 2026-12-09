//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_queue_decision_dto.g.dart';

/// AlumniJobQueueDecisionDto
///
/// Properties:
/// * [decision] - APPROVED, REJECTED or WITHDRAWN
/// * [reason]
/// * [postingVersion] - Posting version the decision was recorded against
/// * [decidedAt]
@BuiltValue()
abstract class AlumniJobQueueDecisionDto
    implements
        Built<AlumniJobQueueDecisionDto, AlumniJobQueueDecisionDtoBuilder> {
  /// APPROVED, REJECTED or WITHDRAWN
  @BuiltValueField(wireName: r'decision')
  String get decision;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Posting version the decision was recorded against
  @BuiltValueField(wireName: r'posting_version')
  num get postingVersion;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  AlumniJobQueueDecisionDto._();

  factory AlumniJobQueueDecisionDto([
    void updates(AlumniJobQueueDecisionDtoBuilder b),
  ]) = _$AlumniJobQueueDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobQueueDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobQueueDecisionDto> get serializer =>
      _$AlumniJobQueueDecisionDtoSerializer();
}

class _$AlumniJobQueueDecisionDtoSerializer
    implements PrimitiveSerializer<AlumniJobQueueDecisionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobQueueDecisionDto,
    _$AlumniJobQueueDecisionDto,
  ];

  @override
  final String wireName = r'AlumniJobQueueDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobQueueDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'posting_version';
    yield serializers.serialize(
      object.postingVersion,
      specifiedType: const FullType(num),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobQueueDecisionDto object, {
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
    required AlumniJobQueueDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'posting_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.postingVersion = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobQueueDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobQueueDecisionDtoBuilder();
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
