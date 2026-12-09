//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_tenant_profile_identity_response_dto.g.dart';

/// ApiDtoErrorsTenantProfileIdentityResponseDto
///
/// Properties:
/// * [id]
/// * [email]
/// * [fullName]
/// * [tenantId] - Always the caller tenant (the query is tenant-scoped)
@BuiltValue()
abstract class ApiDtoErrorsTenantProfileIdentityResponseDto
    implements
        Built<
          ApiDtoErrorsTenantProfileIdentityResponseDto,
          ApiDtoErrorsTenantProfileIdentityResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  /// Always the caller tenant (the query is tenant-scoped)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  ApiDtoErrorsTenantProfileIdentityResponseDto._();

  factory ApiDtoErrorsTenantProfileIdentityResponseDto([
    void updates(ApiDtoErrorsTenantProfileIdentityResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsTenantProfileIdentityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ApiDtoErrorsTenantProfileIdentityResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsTenantProfileIdentityResponseDto>
  get serializer => _$ApiDtoErrorsTenantProfileIdentityResponseDtoSerializer();
}

class _$ApiDtoErrorsTenantProfileIdentityResponseDtoSerializer
    implements
        PrimitiveSerializer<ApiDtoErrorsTenantProfileIdentityResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsTenantProfileIdentityResponseDto,
    _$ApiDtoErrorsTenantProfileIdentityResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsTenantProfileIdentityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsTenantProfileIdentityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield object.email == null
        ? null
        : serializers.serialize(
            object.email,
            specifiedType: const FullType.nullable(String),
          );
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'tenant_id';
    yield object.tenantId == null
        ? null
        : serializers.serialize(
            object.tenantId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsTenantProfileIdentityResponseDto object, {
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
    required ApiDtoErrorsTenantProfileIdentityResponseDtoBuilder result,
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
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.email = valueDes;
          break;
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsTenantProfileIdentityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsTenantProfileIdentityResponseDtoBuilder();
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
