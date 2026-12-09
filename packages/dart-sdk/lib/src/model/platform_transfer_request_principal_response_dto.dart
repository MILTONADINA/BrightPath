//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_transfer_request_principal_response_dto.g.dart';

/// PlatformTransferRequestPrincipalResponseDto
///
/// Properties:
/// * [fullName]
/// * [email]
@BuiltValue()
abstract class PlatformTransferRequestPrincipalResponseDto
    implements
        Built<
          PlatformTransferRequestPrincipalResponseDto,
          PlatformTransferRequestPrincipalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'full_name')
  String get fullName;

  @BuiltValueField(wireName: r'email')
  String get email;

  PlatformTransferRequestPrincipalResponseDto._();

  factory PlatformTransferRequestPrincipalResponseDto([
    void updates(PlatformTransferRequestPrincipalResponseDtoBuilder b),
  ]) = _$PlatformTransferRequestPrincipalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformTransferRequestPrincipalResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformTransferRequestPrincipalResponseDto>
  get serializer => _$PlatformTransferRequestPrincipalResponseDtoSerializer();
}

class _$PlatformTransferRequestPrincipalResponseDtoSerializer
    implements
        PrimitiveSerializer<PlatformTransferRequestPrincipalResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformTransferRequestPrincipalResponseDto,
    _$PlatformTransferRequestPrincipalResponseDto,
  ];

  @override
  final String wireName = r'PlatformTransferRequestPrincipalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformTransferRequestPrincipalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield serializers.serialize(
      object.fullName,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformTransferRequestPrincipalResponseDto object, {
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
    required PlatformTransferRequestPrincipalResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fullName = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformTransferRequestPrincipalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformTransferRequestPrincipalResponseDtoBuilder();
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
