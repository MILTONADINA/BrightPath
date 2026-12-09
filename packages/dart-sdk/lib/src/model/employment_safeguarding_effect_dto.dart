//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_effect_dto.g.dart';

/// EmploymentSafeguardingEffectDto
///
/// Properties:
/// * [externalAuthorityContacted]
/// * [providerCalled]
/// * [complaintCreated]
@BuiltValue()
abstract class EmploymentSafeguardingEffectDto
    implements
        Built<
          EmploymentSafeguardingEffectDto,
          EmploymentSafeguardingEffectDtoBuilder
        > {
  @BuiltValueField(wireName: r'externalAuthorityContacted')
  bool get externalAuthorityContacted;

  @BuiltValueField(wireName: r'providerCalled')
  bool get providerCalled;

  @BuiltValueField(wireName: r'complaintCreated')
  bool get complaintCreated;

  EmploymentSafeguardingEffectDto._();

  factory EmploymentSafeguardingEffectDto([
    void updates(EmploymentSafeguardingEffectDtoBuilder b),
  ]) = _$EmploymentSafeguardingEffectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingEffectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingEffectDto> get serializer =>
      _$EmploymentSafeguardingEffectDtoSerializer();
}

class _$EmploymentSafeguardingEffectDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingEffectDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingEffectDto,
    _$EmploymentSafeguardingEffectDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingEffectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingEffectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'externalAuthorityContacted';
    yield serializers.serialize(
      object.externalAuthorityContacted,
      specifiedType: const FullType(bool),
    );
    yield r'providerCalled';
    yield serializers.serialize(
      object.providerCalled,
      specifiedType: const FullType(bool),
    );
    yield r'complaintCreated';
    yield serializers.serialize(
      object.complaintCreated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingEffectDto object, {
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
    required EmploymentSafeguardingEffectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'externalAuthorityContacted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.externalAuthorityContacted = valueDes;
          break;
        case r'providerCalled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.providerCalled = valueDes;
          break;
        case r'complaintCreated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complaintCreated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingEffectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingEffectDtoBuilder();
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
