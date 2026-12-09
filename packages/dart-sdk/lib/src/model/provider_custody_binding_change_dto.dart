//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_binding_change_dto.g.dart';

/// ProviderCustodyBindingChangeDto
///
/// Properties:
/// * [accountRef] - New provider account reference
/// * [currency] - New ISO 4217 currency; null when the operation has none
/// * [signingKeyRef] - New signing-key reference (never key material)
/// * [productVersion] - New provider API/product version
@BuiltValue()
abstract class ProviderCustodyBindingChangeDto
    implements
        Built<
          ProviderCustodyBindingChangeDto,
          ProviderCustodyBindingChangeDtoBuilder
        > {
  /// New provider account reference
  @BuiltValueField(wireName: r'account_ref')
  String? get accountRef;

  /// New ISO 4217 currency; null when the operation has none
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// New signing-key reference (never key material)
  @BuiltValueField(wireName: r'signing_key_ref')
  String? get signingKeyRef;

  /// New provider API/product version
  @BuiltValueField(wireName: r'product_version')
  String? get productVersion;

  ProviderCustodyBindingChangeDto._();

  factory ProviderCustodyBindingChangeDto([
    void updates(ProviderCustodyBindingChangeDtoBuilder b),
  ]) = _$ProviderCustodyBindingChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyBindingChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyBindingChangeDto> get serializer =>
      _$ProviderCustodyBindingChangeDtoSerializer();
}

class _$ProviderCustodyBindingChangeDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyBindingChangeDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyBindingChangeDto,
    _$ProviderCustodyBindingChangeDto,
  ];

  @override
  final String wireName = r'ProviderCustodyBindingChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyBindingChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.accountRef != null) {
      yield r'account_ref';
      yield serializers.serialize(
        object.accountRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.signingKeyRef != null) {
      yield r'signing_key_ref';
      yield serializers.serialize(
        object.signingKeyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.productVersion != null) {
      yield r'product_version';
      yield serializers.serialize(
        object.productVersion,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyBindingChangeDto object, {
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
    required ProviderCustodyBindingChangeDtoBuilder result,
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'signing_key_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.signingKeyRef = valueDes;
          break;
        case r'product_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.productVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyBindingChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyBindingChangeDtoBuilder();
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
