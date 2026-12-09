//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_custody_binding_change_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_integration_update_dto.g.dart';

/// ProviderCustodyIntegrationUpdateDto
///
/// Properties:
/// * [isActive] - Enable or disable the integration
/// * [purpose] - Messaging purpose being enabled; required to enable SMS and must be admitted by a current decision
/// * [bindingChange]
@BuiltValue()
abstract class ProviderCustodyIntegrationUpdateDto
    implements
        Built<
          ProviderCustodyIntegrationUpdateDto,
          ProviderCustodyIntegrationUpdateDtoBuilder
        > {
  /// Enable or disable the integration
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Messaging purpose being enabled; required to enable SMS and must be admitted by a current decision
  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'binding_change')
  ProviderCustodyBindingChangeDto? get bindingChange;

  ProviderCustodyIntegrationUpdateDto._();

  factory ProviderCustodyIntegrationUpdateDto([
    void updates(ProviderCustodyIntegrationUpdateDtoBuilder b),
  ]) = _$ProviderCustodyIntegrationUpdateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyIntegrationUpdateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyIntegrationUpdateDto> get serializer =>
      _$ProviderCustodyIntegrationUpdateDtoSerializer();
}

class _$ProviderCustodyIntegrationUpdateDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyIntegrationUpdateDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyIntegrationUpdateDto,
    _$ProviderCustodyIntegrationUpdateDto,
  ];

  @override
  final String wireName = r'ProviderCustodyIntegrationUpdateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyIntegrationUpdateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.bindingChange != null) {
      yield r'binding_change';
      yield serializers.serialize(
        object.bindingChange,
        specifiedType: const FullType(ProviderCustodyBindingChangeDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyIntegrationUpdateDto object, {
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
    required ProviderCustodyIntegrationUpdateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'binding_change':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderCustodyBindingChangeDto,
                    ),
                  )
                  as ProviderCustodyBindingChangeDto;
          result.bindingChange.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyIntegrationUpdateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyIntegrationUpdateDtoBuilder();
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
