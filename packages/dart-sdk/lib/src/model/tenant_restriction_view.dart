//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_restriction_view.g.dart';

/// TenantRestrictionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [kind]
/// * [state]
/// * [effectiveAt]
/// * [reason]
/// * [restrictedBy]
/// * [liftEffectiveAt]
/// * [liftReason]
/// * [liftedBy]
/// * [version]
/// * [createdAt]
@BuiltValue()
abstract class TenantRestrictionView
    implements Built<TenantRestrictionView, TenantRestrictionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'restricted_by')
  String get restrictedBy;

  @BuiltValueField(wireName: r'lift_effective_at')
  DateTime? get liftEffectiveAt;

  @BuiltValueField(wireName: r'lift_reason')
  String? get liftReason;

  @BuiltValueField(wireName: r'lifted_by')
  String? get liftedBy;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TenantRestrictionView._();

  factory TenantRestrictionView([
    void updates(TenantRestrictionViewBuilder b),
  ]) = _$TenantRestrictionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantRestrictionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantRestrictionView> get serializer =>
      _$TenantRestrictionViewSerializer();
}

class _$TenantRestrictionViewSerializer
    implements PrimitiveSerializer<TenantRestrictionView> {
  @override
  final Iterable<Type> types = const [
    TenantRestrictionView,
    _$TenantRestrictionView,
  ];

  @override
  final String wireName = r'TenantRestrictionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantRestrictionView object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'restricted_by';
    yield serializers.serialize(
      object.restrictedBy,
      specifiedType: const FullType(String),
    );
    yield r'lift_effective_at';
    yield object.liftEffectiveAt == null
        ? null
        : serializers.serialize(
            object.liftEffectiveAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'lift_reason';
    yield object.liftReason == null
        ? null
        : serializers.serialize(
            object.liftReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'lifted_by';
    yield object.liftedBy == null
        ? null
        : serializers.serialize(
            object.liftedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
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
    TenantRestrictionView object, {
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
    required TenantRestrictionViewBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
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
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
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
        case r'restricted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.restrictedBy = valueDes;
          break;
        case r'lift_effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.liftEffectiveAt = valueDes;
          break;
        case r'lift_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.liftReason = valueDes;
          break;
        case r'lifted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.liftedBy = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
  TenantRestrictionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantRestrictionViewBuilder();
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
