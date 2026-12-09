//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_operation_intake_dto.g.dart';

/// TypedOfflineOperationIntakeDto
///
/// Properties:
/// * [intentId] - Stable client intent id; never reused for different content.
/// * [catalogueOperationId] - Immutable catalogue_operation_id.
/// * [idempotencyKey] - Bound idempotency key: `<catalogue_operation_id>:<intent_id>`. Must equal the Idempotency-Key header.
/// * [schoolId] - Leaf school the operation acts in; must be inside the caller scope.
/// * [authoredVersion] - Generated client operation schema version that authored the record.
/// * [baseVersion] - Server version the intent was based on; null for a create.
/// * [dependencyVersions] - Dependency id -> version the intent depends on (max 32 entries, string values).
/// * [payload] - Minimum validated payload: exactly the keys the operation allowlist declares.
/// * [state] - Client lifecycle state of the record when sent.
/// * [recovery]
/// * [reconcileEffectId] - Original effect id when the client resolves an already-initiated effect; must match the server record.
@BuiltValue()
abstract class TypedOfflineOperationIntakeDto
    implements
        Built<
          TypedOfflineOperationIntakeDto,
          TypedOfflineOperationIntakeDtoBuilder
        > {
  /// Stable client intent id; never reused for different content.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Immutable catalogue_operation_id.
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  /// Bound idempotency key: `<catalogue_operation_id>:<intent_id>`. Must equal the Idempotency-Key header.
  @BuiltValueField(wireName: r'idempotency_key')
  String get idempotencyKey;

  /// Leaf school the operation acts in; must be inside the caller scope.
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  /// Generated client operation schema version that authored the record.
  @BuiltValueField(wireName: r'authored_version')
  String get authoredVersion;

  /// Server version the intent was based on; null for a create.
  @BuiltValueField(wireName: r'base_version')
  String? get baseVersion;

  /// Dependency id -> version the intent depends on (max 32 entries, string values).
  @BuiltValueField(wireName: r'dependency_versions')
  BuiltMap<String, String> get dependencyVersions;

  /// Minimum validated payload: exactly the keys the operation allowlist declares.
  @BuiltValueField(wireName: r'payload')
  BuiltMap<String, JsonObject?> get payload;

  /// Client lifecycle state of the record when sent.
  @BuiltValueField(wireName: r'state')
  TypedOfflineOperationIntakeDtoStateEnum get state;
  // enum stateEnum {  pending,  sending,  conflict,  indeterminate,  done,  locked,  };

  @BuiltValueField(wireName: r'recovery')
  TypedOfflineOperationIntakeDtoRecoveryEnum get recovery;
  // enum recoveryEnum {  RETRY_SAME_INTENT,  RECONCILE,  EXPORT_OR_PURGE,  };

  /// Original effect id when the client resolves an already-initiated effect; must match the server record.
  @BuiltValueField(wireName: r'reconcile_effect_id')
  String? get reconcileEffectId;

  TypedOfflineOperationIntakeDto._();

  factory TypedOfflineOperationIntakeDto([
    void updates(TypedOfflineOperationIntakeDtoBuilder b),
  ]) = _$TypedOfflineOperationIntakeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineOperationIntakeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineOperationIntakeDto> get serializer =>
      _$TypedOfflineOperationIntakeDtoSerializer();
}

class _$TypedOfflineOperationIntakeDtoSerializer
    implements PrimitiveSerializer<TypedOfflineOperationIntakeDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineOperationIntakeDto,
    _$TypedOfflineOperationIntakeDto,
  ];

  @override
  final String wireName = r'TypedOfflineOperationIntakeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineOperationIntakeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'idempotency_key';
    yield serializers.serialize(
      object.idempotencyKey,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'authored_version';
    yield serializers.serialize(
      object.authoredVersion,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield object.baseVersion == null
        ? null
        : serializers.serialize(
            object.baseVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'dependency_versions';
    yield serializers.serialize(
      object.dependencyVersions,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(String),
      ]),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TypedOfflineOperationIntakeDtoStateEnum),
    );
    yield r'recovery';
    yield serializers.serialize(
      object.recovery,
      specifiedType: const FullType(TypedOfflineOperationIntakeDtoRecoveryEnum),
    );
    if (object.reconcileEffectId != null) {
      yield r'reconcile_effect_id';
      yield serializers.serialize(
        object.reconcileEffectId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineOperationIntakeDto object, {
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
    required TypedOfflineOperationIntakeDtoBuilder result,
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
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'idempotency_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idempotencyKey = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'authored_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authoredVersion = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'dependency_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.dependencyVersions.replace(valueDes);
          break;
        case r'payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.payload.replace(valueDes);
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineOperationIntakeDtoStateEnum,
                    ),
                  )
                  as TypedOfflineOperationIntakeDtoStateEnum;
          result.state = valueDes;
          break;
        case r'recovery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TypedOfflineOperationIntakeDtoRecoveryEnum,
                    ),
                  )
                  as TypedOfflineOperationIntakeDtoRecoveryEnum;
          result.recovery = valueDes;
          break;
        case r'reconcile_effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reconcileEffectId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineOperationIntakeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineOperationIntakeDtoBuilder();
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

class TypedOfflineOperationIntakeDtoStateEnum extends EnumClass {
  /// Client lifecycle state of the record when sent.
  @BuiltValueEnumConst(wireName: r'pending')
  static const TypedOfflineOperationIntakeDtoStateEnum pending =
      _$typedOfflineOperationIntakeDtoStateEnum_pending;

  /// Client lifecycle state of the record when sent.
  @BuiltValueEnumConst(wireName: r'sending')
  static const TypedOfflineOperationIntakeDtoStateEnum sending =
      _$typedOfflineOperationIntakeDtoStateEnum_sending;

  /// Client lifecycle state of the record when sent.
  @BuiltValueEnumConst(wireName: r'conflict')
  static const TypedOfflineOperationIntakeDtoStateEnum conflict =
      _$typedOfflineOperationIntakeDtoStateEnum_conflict;

  /// Client lifecycle state of the record when sent.
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const TypedOfflineOperationIntakeDtoStateEnum indeterminate =
      _$typedOfflineOperationIntakeDtoStateEnum_indeterminate;

  /// Client lifecycle state of the record when sent.
  @BuiltValueEnumConst(wireName: r'done')
  static const TypedOfflineOperationIntakeDtoStateEnum done =
      _$typedOfflineOperationIntakeDtoStateEnum_done;

  /// Client lifecycle state of the record when sent.
  @BuiltValueEnumConst(wireName: r'locked')
  static const TypedOfflineOperationIntakeDtoStateEnum locked =
      _$typedOfflineOperationIntakeDtoStateEnum_locked;

  static Serializer<TypedOfflineOperationIntakeDtoStateEnum> get serializer =>
      _$typedOfflineOperationIntakeDtoStateEnumSerializer;

  const TypedOfflineOperationIntakeDtoStateEnum._(String name) : super(name);

  static BuiltSet<TypedOfflineOperationIntakeDtoStateEnum> get values =>
      _$typedOfflineOperationIntakeDtoStateEnumValues;
  static TypedOfflineOperationIntakeDtoStateEnum valueOf(String name) =>
      _$typedOfflineOperationIntakeDtoStateEnumValueOf(name);
}

class TypedOfflineOperationIntakeDtoRecoveryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RETRY_SAME_INTENT')
  static const TypedOfflineOperationIntakeDtoRecoveryEnum RETRY_SAME_INTENT =
      _$typedOfflineOperationIntakeDtoRecoveryEnum_RETRY_SAME_INTENT;
  @BuiltValueEnumConst(wireName: r'RECONCILE')
  static const TypedOfflineOperationIntakeDtoRecoveryEnum RECONCILE =
      _$typedOfflineOperationIntakeDtoRecoveryEnum_RECONCILE;
  @BuiltValueEnumConst(wireName: r'EXPORT_OR_PURGE')
  static const TypedOfflineOperationIntakeDtoRecoveryEnum EXPORT_OR_PURGE =
      _$typedOfflineOperationIntakeDtoRecoveryEnum_EXPORT_OR_PURGE;

  static Serializer<TypedOfflineOperationIntakeDtoRecoveryEnum>
  get serializer => _$typedOfflineOperationIntakeDtoRecoveryEnumSerializer;

  const TypedOfflineOperationIntakeDtoRecoveryEnum._(String name) : super(name);

  static BuiltSet<TypedOfflineOperationIntakeDtoRecoveryEnum> get values =>
      _$typedOfflineOperationIntakeDtoRecoveryEnumValues;
  static TypedOfflineOperationIntakeDtoRecoveryEnum valueOf(String name) =>
      _$typedOfflineOperationIntakeDtoRecoveryEnumValueOf(name);
}
