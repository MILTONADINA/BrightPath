//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_lease_dto.g.dart';

/// LmsOfflineLeaseDto
///
/// Properties:
/// * [leaseId]
/// * [authorizationId]
/// * [state]
/// * [issuedAt]
/// * [expiresAt]
/// * [revokedAt]
@BuiltValue()
abstract class LmsOfflineLeaseDto
    implements Built<LmsOfflineLeaseDto, LmsOfflineLeaseDtoBuilder> {
  @BuiltValueField(wireName: r'lease_id')
  String get leaseId;

  @BuiltValueField(wireName: r'authorization_id')
  String get authorizationId;

  @BuiltValueField(wireName: r'state')
  LmsOfflineLeaseDtoStateEnum get state;
  // enum stateEnum {  active,  expired,  revoked,  superseded,  };

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  LmsOfflineLeaseDto._();

  factory LmsOfflineLeaseDto([void updates(LmsOfflineLeaseDtoBuilder b)]) =
      _$LmsOfflineLeaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineLeaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineLeaseDto> get serializer =>
      _$LmsOfflineLeaseDtoSerializer();
}

class _$LmsOfflineLeaseDtoSerializer
    implements PrimitiveSerializer<LmsOfflineLeaseDto> {
  @override
  final Iterable<Type> types = const [LmsOfflineLeaseDto, _$LmsOfflineLeaseDto];

  @override
  final String wireName = r'LmsOfflineLeaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineLeaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lease_id';
    yield serializers.serialize(
      object.leaseId,
      specifiedType: const FullType(String),
    );
    yield r'authorization_id';
    yield serializers.serialize(
      object.authorizationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsOfflineLeaseDtoStateEnum),
    );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.revokedAt != null) {
      yield r'revoked_at';
      yield serializers.serialize(
        object.revokedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineLeaseDto object, {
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
    required LmsOfflineLeaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lease_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaseId = valueDes;
          break;
        case r'authorization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorizationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsOfflineLeaseDtoStateEnum),
                  )
                  as LmsOfflineLeaseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineLeaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineLeaseDtoBuilder();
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

class LmsOfflineLeaseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const LmsOfflineLeaseDtoStateEnum active =
      _$lmsOfflineLeaseDtoStateEnum_active;
  @BuiltValueEnumConst(wireName: r'expired')
  static const LmsOfflineLeaseDtoStateEnum expired =
      _$lmsOfflineLeaseDtoStateEnum_expired;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const LmsOfflineLeaseDtoStateEnum revoked =
      _$lmsOfflineLeaseDtoStateEnum_revoked;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsOfflineLeaseDtoStateEnum superseded =
      _$lmsOfflineLeaseDtoStateEnum_superseded;

  static Serializer<LmsOfflineLeaseDtoStateEnum> get serializer =>
      _$lmsOfflineLeaseDtoStateEnumSerializer;

  const LmsOfflineLeaseDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsOfflineLeaseDtoStateEnum> get values =>
      _$lmsOfflineLeaseDtoStateEnumValues;
  static LmsOfflineLeaseDtoStateEnum valueOf(String name) =>
      _$lmsOfflineLeaseDtoStateEnumValueOf(name);
}
