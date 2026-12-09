//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_dataset_lease_summary_dto.g.dart';

/// SyncDatasetLeaseSummaryDto
///
/// Properties:
/// * [leaseId]
/// * [state]
/// * [issuedAt]
/// * [expiresAt] - Server-issued monotonic expiry
/// * [token] - HMAC-signed lease
@BuiltValue()
abstract class SyncDatasetLeaseSummaryDto
    implements
        Built<SyncDatasetLeaseSummaryDto, SyncDatasetLeaseSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'lease_id')
  String? get leaseId;

  @BuiltValueField(wireName: r'state')
  SyncDatasetLeaseSummaryDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  EXPIRED,  REVOKED,  UNAVAILABLE,  };

  @BuiltValueField(wireName: r'issued_at')
  DateTime? get issuedAt;

  /// Server-issued monotonic expiry
  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  /// HMAC-signed lease
  @BuiltValueField(wireName: r'token')
  String? get token;

  SyncDatasetLeaseSummaryDto._();

  factory SyncDatasetLeaseSummaryDto([
    void updates(SyncDatasetLeaseSummaryDtoBuilder b),
  ]) = _$SyncDatasetLeaseSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncDatasetLeaseSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncDatasetLeaseSummaryDto> get serializer =>
      _$SyncDatasetLeaseSummaryDtoSerializer();
}

class _$SyncDatasetLeaseSummaryDtoSerializer
    implements PrimitiveSerializer<SyncDatasetLeaseSummaryDto> {
  @override
  final Iterable<Type> types = const [
    SyncDatasetLeaseSummaryDto,
    _$SyncDatasetLeaseSummaryDto,
  ];

  @override
  final String wireName = r'SyncDatasetLeaseSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncDatasetLeaseSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lease_id';
    yield object.leaseId == null
        ? null
        : serializers.serialize(
            object.leaseId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SyncDatasetLeaseSummaryDtoStateEnum),
    );
    yield r'issued_at';
    yield object.issuedAt == null
        ? null
        : serializers.serialize(
            object.issuedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'token';
    yield object.token == null
        ? null
        : serializers.serialize(
            object.token,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncDatasetLeaseSummaryDto object, {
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
    required SyncDatasetLeaseSummaryDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.leaseId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncDatasetLeaseSummaryDtoStateEnum,
                    ),
                  )
                  as SyncDatasetLeaseSummaryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.issuedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.token = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncDatasetLeaseSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncDatasetLeaseSummaryDtoBuilder();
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

class SyncDatasetLeaseSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const SyncDatasetLeaseSummaryDtoStateEnum ACTIVE =
      _$syncDatasetLeaseSummaryDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const SyncDatasetLeaseSummaryDtoStateEnum EXPIRED =
      _$syncDatasetLeaseSummaryDtoStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const SyncDatasetLeaseSummaryDtoStateEnum REVOKED =
      _$syncDatasetLeaseSummaryDtoStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const SyncDatasetLeaseSummaryDtoStateEnum UNAVAILABLE =
      _$syncDatasetLeaseSummaryDtoStateEnum_UNAVAILABLE;

  static Serializer<SyncDatasetLeaseSummaryDtoStateEnum> get serializer =>
      _$syncDatasetLeaseSummaryDtoStateEnumSerializer;

  const SyncDatasetLeaseSummaryDtoStateEnum._(String name) : super(name);

  static BuiltSet<SyncDatasetLeaseSummaryDtoStateEnum> get values =>
      _$syncDatasetLeaseSummaryDtoStateEnumValues;
  static SyncDatasetLeaseSummaryDtoStateEnum valueOf(String name) =>
      _$syncDatasetLeaseSummaryDtoStateEnumValueOf(name);
}
