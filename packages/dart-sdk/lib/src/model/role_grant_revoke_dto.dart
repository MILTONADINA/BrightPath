//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'role_grant_revoke_dto.g.dart';

/// RoleGrantRevokeDto
///
/// Properties:
/// * [intentId] - Client intent; a retry returns the first revocation
/// * [tenantId] - Grant tenant; honoured only for the platform operator, otherwise it must equal the session tenant
/// * [reason] - Recorded reason
@BuiltValue()
abstract class RoleGrantRevokeDto
    implements Built<RoleGrantRevokeDto, RoleGrantRevokeDtoBuilder> {
  /// Client intent; a retry returns the first revocation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Grant tenant; honoured only for the platform operator, otherwise it must equal the session tenant
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Recorded reason
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  RoleGrantRevokeDto._();

  factory RoleGrantRevokeDto([void updates(RoleGrantRevokeDtoBuilder b)]) =
      _$RoleGrantRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoleGrantRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoleGrantRevokeDto> get serializer =>
      _$RoleGrantRevokeDtoSerializer();
}

class _$RoleGrantRevokeDtoSerializer
    implements PrimitiveSerializer<RoleGrantRevokeDto> {
  @override
  final Iterable<Type> types = const [RoleGrantRevokeDto, _$RoleGrantRevokeDto];

  @override
  final String wireName = r'RoleGrantRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoleGrantRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RoleGrantRevokeDto object, {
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
    required RoleGrantRevokeDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoleGrantRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoleGrantRevokeDtoBuilder();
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
