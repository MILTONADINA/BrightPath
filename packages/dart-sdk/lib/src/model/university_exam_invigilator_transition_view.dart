//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_invigilator_transition_view.g.dart';

/// UniversityExamInvigilatorTransitionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [invigilatorId]
/// * [operation]
/// * [fromStatus]
/// * [toStatus]
/// * [baseVersion]
/// * [resultingVersion]
/// * [reason]
/// * [actorUserId]
/// * [intentId]
/// * [localTime]
/// * [clockTimezone]
/// * [transitionedInstant]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamInvigilatorTransitionView
    implements
        Built<
          UniversityExamInvigilatorTransitionView,
          UniversityExamInvigilatorTransitionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'invigilator_id')
  String get invigilatorId;

  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'from_status')
  String get fromStatus;

  @BuiltValueField(wireName: r'to_status')
  String get toStatus;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  @BuiltValueField(wireName: r'resulting_version')
  int get resultingVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'actor_user_id')
  String get actorUserId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'local_time')
  DateTime get localTime;

  @BuiltValueField(wireName: r'clock_timezone')
  String get clockTimezone;

  @BuiltValueField(wireName: r'transitioned_instant')
  DateTime get transitionedInstant;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamInvigilatorTransitionView._();

  factory UniversityExamInvigilatorTransitionView([
    void updates(UniversityExamInvigilatorTransitionViewBuilder b),
  ]) = _$UniversityExamInvigilatorTransitionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamInvigilatorTransitionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamInvigilatorTransitionView> get serializer =>
      _$UniversityExamInvigilatorTransitionViewSerializer();
}

class _$UniversityExamInvigilatorTransitionViewSerializer
    implements PrimitiveSerializer<UniversityExamInvigilatorTransitionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamInvigilatorTransitionView,
    _$UniversityExamInvigilatorTransitionView,
  ];

  @override
  final String wireName = r'UniversityExamInvigilatorTransitionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamInvigilatorTransitionView object, {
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
    yield r'invigilator_id';
    yield serializers.serialize(
      object.invigilatorId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'from_status';
    yield serializers.serialize(
      object.fromStatus,
      specifiedType: const FullType(String),
    );
    yield r'to_status';
    yield serializers.serialize(
      object.toStatus,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
    );
    yield r'resulting_version';
    yield serializers.serialize(
      object.resultingVersion,
      specifiedType: const FullType(int),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'actor_user_id';
    yield serializers.serialize(
      object.actorUserId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'local_time';
    yield serializers.serialize(
      object.localTime,
      specifiedType: const FullType(DateTime),
    );
    yield r'clock_timezone';
    yield serializers.serialize(
      object.clockTimezone,
      specifiedType: const FullType(String),
    );
    yield r'transitioned_instant';
    yield serializers.serialize(
      object.transitionedInstant,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamInvigilatorTransitionView object, {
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
    required UniversityExamInvigilatorTransitionViewBuilder result,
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
        case r'invigilator_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invigilatorId = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'from_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromStatus = valueDes;
          break;
        case r'to_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toStatus = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseVersion = valueDes;
          break;
        case r'resulting_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resultingVersion = valueDes;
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
        case r'actor_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorUserId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'local_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.localTime = valueDes;
          break;
        case r'clock_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clockTimezone = valueDes;
          break;
        case r'transitioned_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.transitionedInstant = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamInvigilatorTransitionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamInvigilatorTransitionViewBuilder();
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
