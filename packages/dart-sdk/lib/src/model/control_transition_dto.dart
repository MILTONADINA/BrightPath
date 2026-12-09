//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_transition_dto.g.dart';

/// ControlTransitionDto
///
/// Properties:
/// * [intentId]
/// * [requestId]
/// * [actorRef] - Audit attribution only (review F4). The resolved operator session must name the same principal.
/// * [targetKey]
/// * [manifestDigest] - sha256:<64 lowercase hex>
/// * [from]
/// * [to]
/// * [expectedRowVersion] - Compare-and-set precondition: the activation row_version the caller decided from. A stale value is refused; it is never defaulted or re-read.
/// * [ownerReceipt] - Signed WIDEN owner receipt; required for every widening edge.
/// * [antiRollbackReceipt]
/// * [ownerAct] - D10-6 owner act for this edge. The stop edges accept the owner session or the emergency signature; a terminal REVOKE accepts only the emergency-disable act.
@BuiltValue()
abstract class ControlTransitionDto
    implements Built<ControlTransitionDto, ControlTransitionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  /// Audit attribution only (review F4). The resolved operator session must name the same principal.
  @BuiltValueField(wireName: r'actor_ref')
  String get actorRef;

  @BuiltValueField(wireName: r'target_key')
  String get targetKey;

  /// sha256:<64 lowercase hex>
  @BuiltValueField(wireName: r'manifest_digest')
  String get manifestDigest;

  @BuiltValueField(wireName: r'from')
  ControlTransitionDtoFromEnum get from;
  // enum fromEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'to')
  ControlTransitionDtoToEnum get to;
  // enum toEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  /// Compare-and-set precondition: the activation row_version the caller decided from. A stale value is refused; it is never defaulted or re-read.
  @BuiltValueField(wireName: r'expected_row_version')
  num get expectedRowVersion;

  /// Signed WIDEN owner receipt; required for every widening edge.
  @BuiltValueField(wireName: r'owner_receipt')
  String? get ownerReceipt;

  @BuiltValueField(wireName: r'anti_rollback_receipt')
  String? get antiRollbackReceipt;

  /// D10-6 owner act for this edge. The stop edges accept the owner session or the emergency signature; a terminal REVOKE accepts only the emergency-disable act.
  @BuiltValueField(wireName: r'owner_act')
  ControlTransitionDtoOwnerActEnum get ownerAct;
  // enum ownerActEnum {  OWNER_SESSION,  EMERGENCY_DISABLE,  EMERGENCY_SUSPEND,  };

  ControlTransitionDto._();

  factory ControlTransitionDto([void updates(ControlTransitionDtoBuilder b)]) =
      _$ControlTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlTransitionDto> get serializer =>
      _$ControlTransitionDtoSerializer();
}

class _$ControlTransitionDtoSerializer
    implements PrimitiveSerializer<ControlTransitionDto> {
  @override
  final Iterable<Type> types = const [
    ControlTransitionDto,
    _$ControlTransitionDto,
  ];

  @override
  final String wireName = r'ControlTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'actor_ref';
    yield serializers.serialize(
      object.actorRef,
      specifiedType: const FullType(String),
    );
    yield r'target_key';
    yield serializers.serialize(
      object.targetKey,
      specifiedType: const FullType(String),
    );
    yield r'manifest_digest';
    yield serializers.serialize(
      object.manifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'from';
    yield serializers.serialize(
      object.from,
      specifiedType: const FullType(ControlTransitionDtoFromEnum),
    );
    yield r'to';
    yield serializers.serialize(
      object.to,
      specifiedType: const FullType(ControlTransitionDtoToEnum),
    );
    yield r'expected_row_version';
    yield serializers.serialize(
      object.expectedRowVersion,
      specifiedType: const FullType(num),
    );
    if (object.ownerReceipt != null) {
      yield r'owner_receipt';
      yield serializers.serialize(
        object.ownerReceipt,
        specifiedType: const FullType(String),
      );
    }
    if (object.antiRollbackReceipt != null) {
      yield r'anti_rollback_receipt';
      yield serializers.serialize(
        object.antiRollbackReceipt,
        specifiedType: const FullType(String),
      );
    }
    yield r'owner_act';
    yield serializers.serialize(
      object.ownerAct,
      specifiedType: const FullType(ControlTransitionDtoOwnerActEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ControlTransitionDto object, {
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
    required ControlTransitionDtoBuilder result,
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
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
        case r'actor_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorRef = valueDes;
          break;
        case r'target_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetKey = valueDes;
          break;
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
          break;
        case r'from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ControlTransitionDtoFromEnum),
                  )
                  as ControlTransitionDtoFromEnum;
          result.from = valueDes;
          break;
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ControlTransitionDtoToEnum),
                  )
                  as ControlTransitionDtoToEnum;
          result.to = valueDes;
          break;
        case r'expected_row_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedRowVersion = valueDes;
          break;
        case r'owner_receipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerReceipt = valueDes;
          break;
        case r'anti_rollback_receipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.antiRollbackReceipt = valueDes;
          break;
        case r'owner_act':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ControlTransitionDtoOwnerActEnum,
                    ),
                  )
                  as ControlTransitionDtoOwnerActEnum;
          result.ownerAct = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ControlTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlTransitionDtoBuilder();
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

class ControlTransitionDtoFromEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ControlTransitionDtoFromEnum DISABLED =
      _$controlTransitionDtoFromEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const ControlTransitionDtoFromEnum STAGED =
      _$controlTransitionDtoFromEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ControlTransitionDtoFromEnum ENABLED =
      _$controlTransitionDtoFromEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const ControlTransitionDtoFromEnum SUSPENDED =
      _$controlTransitionDtoFromEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const ControlTransitionDtoFromEnum REVOKED =
      _$controlTransitionDtoFromEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const ControlTransitionDtoFromEnum EXPIRED =
      _$controlTransitionDtoFromEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const ControlTransitionDtoFromEnum SUPERSEDED =
      _$controlTransitionDtoFromEnum_SUPERSEDED;

  static Serializer<ControlTransitionDtoFromEnum> get serializer =>
      _$controlTransitionDtoFromEnumSerializer;

  const ControlTransitionDtoFromEnum._(String name) : super(name);

  static BuiltSet<ControlTransitionDtoFromEnum> get values =>
      _$controlTransitionDtoFromEnumValues;
  static ControlTransitionDtoFromEnum valueOf(String name) =>
      _$controlTransitionDtoFromEnumValueOf(name);
}

class ControlTransitionDtoToEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ControlTransitionDtoToEnum DISABLED =
      _$controlTransitionDtoToEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const ControlTransitionDtoToEnum STAGED =
      _$controlTransitionDtoToEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ControlTransitionDtoToEnum ENABLED =
      _$controlTransitionDtoToEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const ControlTransitionDtoToEnum SUSPENDED =
      _$controlTransitionDtoToEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const ControlTransitionDtoToEnum REVOKED =
      _$controlTransitionDtoToEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const ControlTransitionDtoToEnum EXPIRED =
      _$controlTransitionDtoToEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const ControlTransitionDtoToEnum SUPERSEDED =
      _$controlTransitionDtoToEnum_SUPERSEDED;

  static Serializer<ControlTransitionDtoToEnum> get serializer =>
      _$controlTransitionDtoToEnumSerializer;

  const ControlTransitionDtoToEnum._(String name) : super(name);

  static BuiltSet<ControlTransitionDtoToEnum> get values =>
      _$controlTransitionDtoToEnumValues;
  static ControlTransitionDtoToEnum valueOf(String name) =>
      _$controlTransitionDtoToEnumValueOf(name);
}

class ControlTransitionDtoOwnerActEnum extends EnumClass {
  /// D10-6 owner act for this edge. The stop edges accept the owner session or the emergency signature; a terminal REVOKE accepts only the emergency-disable act.
  @BuiltValueEnumConst(wireName: r'OWNER_SESSION')
  static const ControlTransitionDtoOwnerActEnum OWNER_SESSION =
      _$controlTransitionDtoOwnerActEnum_OWNER_SESSION;

  /// D10-6 owner act for this edge. The stop edges accept the owner session or the emergency signature; a terminal REVOKE accepts only the emergency-disable act.
  @BuiltValueEnumConst(wireName: r'EMERGENCY_DISABLE')
  static const ControlTransitionDtoOwnerActEnum EMERGENCY_DISABLE =
      _$controlTransitionDtoOwnerActEnum_EMERGENCY_DISABLE;

  /// D10-6 owner act for this edge. The stop edges accept the owner session or the emergency signature; a terminal REVOKE accepts only the emergency-disable act.
  @BuiltValueEnumConst(wireName: r'EMERGENCY_SUSPEND')
  static const ControlTransitionDtoOwnerActEnum EMERGENCY_SUSPEND =
      _$controlTransitionDtoOwnerActEnum_EMERGENCY_SUSPEND;

  static Serializer<ControlTransitionDtoOwnerActEnum> get serializer =>
      _$controlTransitionDtoOwnerActEnumSerializer;

  const ControlTransitionDtoOwnerActEnum._(String name) : super(name);

  static BuiltSet<ControlTransitionDtoOwnerActEnum> get values =>
      _$controlTransitionDtoOwnerActEnumValues;
  static ControlTransitionDtoOwnerActEnum valueOf(String name) =>
      _$controlTransitionDtoOwnerActEnumValueOf(name);
}
