//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_library_licence_dto.g.dart';

/// RegisterLibraryLicenceDto
///
/// Properties:
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
/// * [organizationId] - Licensing school (organization) ID
/// * [entitlementRef] - Exact entitlement reference from the licence agreement
/// * [concurrencyLimit] - Concurrent seats (must be above zero)
/// * [expiresAt] - Expiry instant (ISO 8601)
@BuiltValue()
abstract class RegisterLibraryLicenceDto
    implements
        Built<RegisterLibraryLicenceDto, RegisterLibraryLicenceDtoBuilder> {
  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Licensing school (organization) ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Exact entitlement reference from the licence agreement
  @BuiltValueField(wireName: r'entitlement_ref')
  String get entitlementRef;

  /// Concurrent seats (must be above zero)
  @BuiltValueField(wireName: r'concurrency_limit')
  num get concurrencyLimit;

  /// Expiry instant (ISO 8601)
  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  RegisterLibraryLicenceDto._();

  factory RegisterLibraryLicenceDto([
    void updates(RegisterLibraryLicenceDtoBuilder b),
  ]) = _$RegisterLibraryLicenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterLibraryLicenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterLibraryLicenceDto> get serializer =>
      _$RegisterLibraryLicenceDtoSerializer();
}

class _$RegisterLibraryLicenceDtoSerializer
    implements PrimitiveSerializer<RegisterLibraryLicenceDto> {
  @override
  final Iterable<Type> types = const [
    RegisterLibraryLicenceDto,
    _$RegisterLibraryLicenceDto,
  ];

  @override
  final String wireName = r'RegisterLibraryLicenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterLibraryLicenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'entitlement_ref';
    yield serializers.serialize(
      object.entitlementRef,
      specifiedType: const FullType(String),
    );
    yield r'concurrency_limit';
    yield serializers.serialize(
      object.concurrencyLimit,
      specifiedType: const FullType(num),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterLibraryLicenceDto object, {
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
    required RegisterLibraryLicenceDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'entitlement_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entitlementRef = valueDes;
          break;
        case r'concurrency_limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.concurrencyLimit = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterLibraryLicenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterLibraryLicenceDtoBuilder();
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
