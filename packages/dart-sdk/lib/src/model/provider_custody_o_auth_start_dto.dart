//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_o_auth_start_dto.g.dart';

/// ProviderCustodyOAuthStartDto
///
/// Properties:
/// * [accountRef] - Provider account reference named in the current provider decision; a callback for any other account is refused.
@BuiltValue()
abstract class ProviderCustodyOAuthStartDto
    implements
        Built<
          ProviderCustodyOAuthStartDto,
          ProviderCustodyOAuthStartDtoBuilder
        > {
  /// Provider account reference named in the current provider decision; a callback for any other account is refused.
  @BuiltValueField(wireName: r'account_ref')
  String get accountRef;

  ProviderCustodyOAuthStartDto._();

  factory ProviderCustodyOAuthStartDto([
    void updates(ProviderCustodyOAuthStartDtoBuilder b),
  ]) = _$ProviderCustodyOAuthStartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyOAuthStartDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyOAuthStartDto> get serializer =>
      _$ProviderCustodyOAuthStartDtoSerializer();
}

class _$ProviderCustodyOAuthStartDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyOAuthStartDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyOAuthStartDto,
    _$ProviderCustodyOAuthStartDto,
  ];

  @override
  final String wireName = r'ProviderCustodyOAuthStartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyOAuthStartDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'account_ref';
    yield serializers.serialize(
      object.accountRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyOAuthStartDto object, {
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
    required ProviderCustodyOAuthStartDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyOAuthStartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyOAuthStartDtoBuilder();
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
