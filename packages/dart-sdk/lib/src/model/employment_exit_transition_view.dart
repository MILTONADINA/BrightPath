//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_exit_transition_view.g.dart';

/// EmploymentExitTransitionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [employmentId]
/// * [intentId]
/// * [effectiveAt]
/// * [state]
/// * [reason]
/// * [actorId]
/// * [cancelledAt]
/// * [cancelledBy]
/// * [cancelIntentId]
/// * [cancelReason]
/// * [fencingEventRef]
/// * [createdAt]
@BuiltValue()
abstract class EmploymentExitTransitionView
    implements
        Built<
          EmploymentExitTransitionView,
          EmploymentExitTransitionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'employment_id')
  String get employmentId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'cancelled_at')
  DateTime? get cancelledAt;

  @BuiltValueField(wireName: r'cancelled_by')
  String? get cancelledBy;

  @BuiltValueField(wireName: r'cancel_intent_id')
  String? get cancelIntentId;

  @BuiltValueField(wireName: r'cancel_reason')
  String? get cancelReason;

  @BuiltValueField(wireName: r'fencing_event_ref')
  String? get fencingEventRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentExitTransitionView._();

  factory EmploymentExitTransitionView([
    void updates(EmploymentExitTransitionViewBuilder b),
  ]) = _$EmploymentExitTransitionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentExitTransitionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentExitTransitionView> get serializer =>
      _$EmploymentExitTransitionViewSerializer();
}

class _$EmploymentExitTransitionViewSerializer
    implements PrimitiveSerializer<EmploymentExitTransitionView> {
  @override
  final Iterable<Type> types = const [
    EmploymentExitTransitionView,
    _$EmploymentExitTransitionView,
  ];

  @override
  final String wireName = r'EmploymentExitTransitionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentExitTransitionView object, {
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
    yield r'employment_id';
    yield serializers.serialize(
      object.employmentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'cancelled_at';
    yield object.cancelledAt == null
        ? null
        : serializers.serialize(
            object.cancelledAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'cancelled_by';
    yield object.cancelledBy == null
        ? null
        : serializers.serialize(
            object.cancelledBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cancel_intent_id';
    yield object.cancelIntentId == null
        ? null
        : serializers.serialize(
            object.cancelIntentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cancel_reason';
    yield object.cancelReason == null
        ? null
        : serializers.serialize(
            object.cancelReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'fencing_event_ref';
    yield object.fencingEventRef == null
        ? null
        : serializers.serialize(
            object.fencingEventRef,
            specifiedType: const FullType.nullable(String),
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
    EmploymentExitTransitionView object, {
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
    required EmploymentExitTransitionViewBuilder result,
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
        case r'employment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employmentId = valueDes;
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
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'cancelled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.cancelledAt = valueDes;
          break;
        case r'cancelled_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.cancelledBy = valueDes;
          break;
        case r'cancel_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.cancelIntentId = valueDes;
          break;
        case r'cancel_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.cancelReason = valueDes;
          break;
        case r'fencing_event_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fencingEventRef = valueDes;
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
  EmploymentExitTransitionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentExitTransitionViewBuilder();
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
