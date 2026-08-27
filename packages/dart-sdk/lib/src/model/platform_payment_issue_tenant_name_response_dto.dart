//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_payment_issue_tenant_name_response_dto.g.dart';

/// PlatformPaymentIssueTenantNameResponseDto
///
/// Properties:
/// * [name]
@BuiltValue()
abstract class PlatformPaymentIssueTenantNameResponseDto
    implements
        Built<
          PlatformPaymentIssueTenantNameResponseDto,
          PlatformPaymentIssueTenantNameResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  PlatformPaymentIssueTenantNameResponseDto._();

  factory PlatformPaymentIssueTenantNameResponseDto([
    void updates(PlatformPaymentIssueTenantNameResponseDtoBuilder b),
  ]) = _$PlatformPaymentIssueTenantNameResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformPaymentIssueTenantNameResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformPaymentIssueTenantNameResponseDto> get serializer =>
      _$PlatformPaymentIssueTenantNameResponseDtoSerializer();
}

class _$PlatformPaymentIssueTenantNameResponseDtoSerializer
    implements PrimitiveSerializer<PlatformPaymentIssueTenantNameResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformPaymentIssueTenantNameResponseDto,
    _$PlatformPaymentIssueTenantNameResponseDto,
  ];

  @override
  final String wireName = r'PlatformPaymentIssueTenantNameResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformPaymentIssueTenantNameResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformPaymentIssueTenantNameResponseDto object, {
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
    required PlatformPaymentIssueTenantNameResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformPaymentIssueTenantNameResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformPaymentIssueTenantNameResponseDtoBuilder();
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
